import * as T from 'three';
import { courseFile, WORLD_WIDTH, TILE, DEPTH, LIFT, poseAngles, type Actor } from './projection';
import type { Race } from './rules';

type Node = { mesh: number; translation: number[]; scale: number[]; rotation: number[] };
type GLTF = {
  nodes: Node[];
  meshes: {
    name: string;
    primitives: { attributes: { POSITION: number; COLOR_0: number }; indices: number }[];
  }[];
  buffers: { uri: string }[];
  bufferViews: { byteOffset: number }[];
  accessors: { bufferView: number; count: number }[];
};

// The local export uses plain embedded glTF buffers. Decode them in memory so
// strict connect-src never has to fetch a data: or blob: URL.
async function model(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error('Relief unavailable');
  const doc: GLTF = await response.json();
  const raw = atob(doc.buffers[0].uri.split(',')[1]);
  const buffer = Uint8Array.from(raw, (c) => c.charCodeAt(0)).buffer;
  const geometries = doc.meshes.map((m) => {
    const p = m.primitives[0],
      pos = doc.accessors[p.attributes.POSITION],
      col = doc.accessors[p.attributes.COLOR_0],
      id = doc.accessors[p.indices];
    const offset = (v: { bufferView: number }) => doc.bufferViews[v.bufferView].byteOffset;
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      'position',
      new T.BufferAttribute(new Float32Array(buffer, offset(pos), pos.count * 3), 3),
    );
    geo.setAttribute(
      'color',
      new T.BufferAttribute(new Uint8Array(buffer, offset(col), col.count * 4), 4, true),
    );
    geo.setIndex(new T.BufferAttribute(new Uint16Array(buffer, offset(id), id.count), 1));
    return geo;
  });
  return { doc, geometries };
}

export class Relief {
  private renderer: T.WebGLRenderer;
  private camera = new T.OrthographicCamera();
  private scene = new T.Scene();
  private terrain = new T.Group();
  private solid = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  private fleet = new Map<string, T.InstancedMesh>();
  private textures: T.Texture[] = [];
  private geometries: T.BufferGeometry[] = [];
  private materials: T.Material[] = [this.solid];
  private objects: T.InstancedMesh[] = [];
  private matrix = new T.Object3D();
  private foilShadow?: T.Mesh;
  private active = false;
  private fence: WebGLSync | null = null;
  private framesSinceFence = 0;
  private probeCounter = 0;
  private controller = new AbortController();
  private water?: T.ShaderMaterial;
  private previousWidth = 0;
  private previousHeight = 0;
  readonly canvas = document.createElement('canvas');

  constructor(
    private host: HTMLElement,
    private course: number,
    lost: () => void,
  ) {
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'low-power',
    });
    if (!gl) throw Error('Canvas course selected');
    // Software rasterizers spend the race's input budget on pixels. The offline
    // bake gives them the same gate positions, steering forecast and art.
    const diag = gl.getExtension('WEBGL_debug_renderer_info');
    if (
      diag &&
      /swiftshader|llvmpipe|software rasterizer/i.test(
        gl.getParameter(diag.UNMASKED_RENDERER_WEBGL),
      ) &&
      new URLSearchParams(location.search).get('graphics') !== 'three'
    ) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      throw Error('Software renderer');
    }
    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, context: gl, antialias: true });
    this.canvas.className = 'relief';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.addEventListener(
      'webglcontextlost',
      (event) => {
        event.preventDefault();
        lost();
      },
      { once: true },
    );
    this.renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
    this.renderer.setClearColor(0x255e83);
    this.scene.add(this.terrain);
    this.camera.matrixAutoUpdate = false;
  }
  async load() {
    const base = courseFile(this.course),
      signal = this.controller.signal;
    const texture = async (name: string) => {
      const response = await fetch(base + '-' + name + '.png', { signal });
      if (!response.ok) throw Error('Missing pigment');
      const blob = await response.blob();
      const img = new Image(),
        url = URL.createObjectURL(blob);
      try {
        img.src = url;
        await img.decode();
        signal.throwIfAborted();
        let image: HTMLImageElement | HTMLCanvasElement = img;
        if (matchMedia('(max-width: 600px)').matches) {
          const reduced = document.createElement('canvas');
          reduced.width = img.width / 2;
          reduced.height = img.height / 2;
          reduced
            .getContext('2d', { alpha: false })!
            .drawImage(img, 0, 0, reduced.width, reduced.height);
          image = reduced;
        }
        const t = new T.Texture(image);
        t.needsUpdate = true;
        t.generateMipmaps = false;
        t.minFilter = T.LinearFilter;
        t.wrapS = t.wrapT = T.RepeatWrapping;
        this.textures.push(t);
        return t;
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    const [ground, craft, pigment, normal, rough] = await Promise.all([
      model(base + '.gltf', signal),
      model('./river/regatta.gltf', signal),
      texture('pigment'),
      texture('normal'),
      texture('rough'),
    ]);
    signal.throwIfAborted();
    this.geometries.push(...ground.geometries, ...craft.geometries);
    const shadows = new T.MeshBasicMaterial({ color: 0x465b63, side: T.DoubleSide });
    this.materials.push(shadows);
    for (const [idx, geometry] of ground.geometries.entries()) {
      if (ground.doc.meshes[idx].name === 'river') continue;
      const nodes = ground.doc.nodes.filter((n) => n.mesh === idx);
      const instances = new T.InstancedMesh(geometry, this.solid, nodes.length * 3);
      instances.frustumCulled = false;
      this.objects.push(instances);
      const casts = idx > 0 && ground.doc.meshes[idx].name !== 'sedge';
      const shadow = casts ? new T.InstancedMesh(geometry, shadows, nodes.length * 3) : null;
      if (shadow) {
        shadow.frustumCulled = false;
        this.objects.push(shadow);
        this.terrain.add(shadow);
      }
      for (let tile = 0; tile < 3; tile++)
        nodes.forEach((n, j) => {
          this.matrix.position.fromArray(n.translation);
          this.matrix.position.z += (tile - 1) * TILE;
          this.matrix.scale.fromArray(n.scale);
          this.matrix.quaternion.fromArray(n.rotation);
          this.matrix.updateMatrix();
          const slot = tile * nodes.length + j;
          instances.setMatrixAt(slot, this.matrix.matrix);
          if (shadow) {
            const shear = new T.Matrix4().set(
              1,
              0.32,
              0,
              0,
              0,
              0,
              0,
              0.005,
              0,
              -0.52,
              1,
              0,
              0,
              0,
              0,
              1,
            );
            shadow.setMatrixAt(slot, shear.multiply(this.matrix.matrix));
          }
        });
      this.terrain.add(instances);
    }
    const bed = new T.PlaneGeometry(WORLD_WIDTH, TILE * 3);
    bed.rotateX(Math.PI / 2);
    this.geometries.push(bed);
    this.water = new T.ShaderMaterial({
      uniforms: {
        pigment: { value: pigment },
        normalInk: { value: normal },
        tooth: { value: rough },
        phase: { value: 0 },
      },
      vertexShader: `varying vec2 tileUV;
      void main(){tileUV=vec2(position.x/${WORLD_WIDTH.toFixed(2)}+.5,position.z/${TILE.toFixed(1)}+.5);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D pigment,normalInk,tooth;uniform float phase;varying vec2 tileUV;
      void main(){vec2 uv=tileUV;vec3 p=texture2D(pigment,uv).rgb;vec2 n=texture2D(normalInk,uv).rg-.5;
      float r=texture2D(tooth,uv).r;float sun=(.5+.5*sin(phase*.9+uv.y*34.+uv.x*9.));
      gl_FragColor=vec4(p+sun*(1.-r)*(.016+n.x*.15),1.);}`,
      side: T.DoubleSide,
    });
    this.materials.push(this.water);
    const water = new T.Mesh(bed, this.water);
    water.position.z = TILE / 2;
    water.position.y = -0.06;
    water.frustumCulled = false;
    this.terrain.add(water);
    const shadowShape = new T.CircleGeometry(1, 20);
    shadowShape.rotateX(Math.PI / 2);
    const shadowInk = new T.MeshBasicMaterial({
      color: 0x173e52,
      transparent: true,
      opacity: 0.38,
      side: T.DoubleSide,
      depthWrite: false,
    });
    this.foilShadow = new T.Mesh(shadowShape, shadowInk);
    this.foilShadow.frustumCulled = false;
    this.foilShadow.scale.set(0.042 * WORLD_WIDTH, 1, 0.032 * DEPTH);
    this.geometries.push(shadowShape);
    this.materials.push(shadowInk);
    this.scene.add(this.foilShadow);
    craft.doc.meshes.forEach((m, index) => {
      const mesh = new T.InstancedMesh(craft.geometries[index], this.solid, 64);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.fleet.set(m.name, mesh);
      this.objects.push(mesh);
      this.scene.add(mesh);
    });
    this.host.before(this.canvas);
    this.active = true;
  }
  draw(r: Race, actors: Actor[], width: number, height: number, phase: number) {
    if (!this.active) return;
    if (width !== this.previousWidth || height !== this.previousHeight) {
      this.previousWidth = width;
      this.previousHeight = height;
      this.renderer.setSize(width, height, false);
    }
    const z = r.z / 11;
    // Rigid sheared orthographic camera. Elevation inclines toward the bow.
    setRaceProjection(this.camera.projectionMatrix, z);
    this.terrain.position.z = Math.floor(z / TILE) * TILE;
    this.water!.uniforms.phase.value = phase;
    this.fleet.forEach((m) => {
      m.count = 0;
    });
    for (const a of actors) {
      const mesh = this.fleet.get(a.name)!;
      this.matrix.position.set(a.x, 0.015, a.z / 11);
      this.matrix.scale.setScalar(a.scale);
      this.matrix.rotation.set(
        0,
        ((a.name === r.hullType ? poseAngles[a.pose] : 0) * Math.PI) / 180,
        0,
      );
      this.matrix.updateMatrix();
      mesh.setMatrixAt(mesh.count++, this.matrix.matrix);
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.foilShadow!.position.set(r.x + 0.013 * WORLD_WIDTH, 0.01, z - 0.012 * DEPTH);
    this.renderer.render(this.scene, this.camera);
  }
  gpuBackedUp() {
    // A nonblocking fence also catches software or privacy-masked GPU drivers
    // whose command queue is falling behind the input presentation clock.
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!this.fence) {
      if (++this.probeCounter % 12 === 0) {
        this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        this.framesSinceFence = 0;
      }
      return false;
    }
    const state = gl.clientWaitSync(this.fence, 0, 0);
    if (state === gl.TIMEOUT_EXPIRED) return ++this.framesSinceFence >= 6;
    gl.deleteSync(this.fence);
    this.fence = null;
    return false;
  }
  dispose() {
    if (this.fence) {
      (this.renderer.getContext() as WebGL2RenderingContext).deleteSync(this.fence);
      this.fence = null;
    }
    this.controller.abort();
    this.active = false;
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.objects.forEach((o) => o.dispose());
    this.textures.forEach((t) => t.dispose());
    this.renderer.dispose();
    this.canvas.remove();
    this.renderer.forceContextLoss();
  }
}

export function setRaceProjection(matrix: T.Matrix4, z: number) {
  return matrix.set(
    2 / WORLD_WIDTH,
    0,
    0,
    0,
    0,
    (2 * LIFT) / DEPTH,
    2 / DEPTH,
    -0.58 - (2 * z) / DEPTH,
    0,
    -0.075,
    0.075 * LIFT,
    -0.075 * LIFT * z,
    0,
    0,
    0,
    1,
  );
}
