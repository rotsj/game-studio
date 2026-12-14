import * as T from 'three';
import type { HeroId } from '../game/types';

/** Profiles in the XY plane. The front face is +Z. */
const profiles = {
  plate: [
    -0.5, -0.31, -0.34, -0.5, 0.34, -0.5, 0.5, -0.31, 0.5, 0.31, 0.34, 0.5, -0.34, 0.5, -0.5, 0.31,
  ],
  shield: [-0.45, 0.33, -0.28, -0.3, 0, -0.52, 0.28, -0.3, 0.45, 0.33, 0.32, 0.5, -0.32, 0.5],
  wedge: [-0.5, 0.35, -0.18, -0.43, 0.41, -0.49, 0.5, 0.33, 0.27, 0.5, -0.31, 0.5],
  blade: [-0.22, -0.5, 0.34, -0.4, 0.51, 0.5, -0.42, -0.14],
  wing: [-0.48, -0.38, -0.1, -0.23, 0.54, 0.52, -0.37, 0.14],
  brow: [-0.5, -0.09, 0.29, -0.48, 0.5, 0.49, -0.38, 0.2],
  fang: [-0.48, 0.4, 0.32, 0.5, 0.48, 0.12, 0.19, -0.5],
  delta: [-0.48, -0.5, 0.48, -0.5, 0.1, 0.36, 0, 0.5, -0.1, 0.36],
};
type Profile = keyof typeof profiles | 'rotor' | 'axle';
type Layer = 'metal' | 'frame' | 'light';
const shapes = new Map<Profile, T.BufferGeometry>();

function template(kind: Profile) {
  const shape = shapes.get(kind);
  if (shape) return shape;
  let geometry: T.BufferGeometry;
  if (kind === 'rotor' || kind === 'axle') {
    geometry = new T.CylinderGeometry(0.5, 0.5, 1, kind === 'rotor' ? 16 : 8).toNonIndexed();
  } else {
    const outline = new T.Shape();
    const points = profiles[kind];
    outline.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) outline.lineTo(points[i], points[i + 1]);
    outline.closePath();
    geometry = new T.ExtrudeGeometry(outline, {
      depth: 0.88,
      steps: 1,
      bevelSegments: 1,
      bevelThickness: 0.06,
      bevelSize: 0.038,
    }).translate(0, 0, -0.44);
  }
  shapes.set(kind, geometry);
  return geometry;
}

function buffers() {
  return {
    position: [] as number[],
    normal: [] as number[],
    color: [] as number[],
    bone: [] as number[],
  };
}

/**
 * Each vertex belongs to exactly one bone. Bake plate-local transforms once, then
 * animate the skeleton, drawing all armor, carbon and optics in three batches.
 * The bind pose has all bones at the origin. MechaRig.pose positions the joints.
 */
export class RigGeometry {
  readonly root = new T.Bone();
  private readonly bones = [this.root];
  private readonly data = { metal: buffers(), frame: buffers(), light: buffers() };
  private readonly matrix = new T.Matrix4();
  private readonly normal = new T.Matrix3();
  private readonly vec = new T.Vector3();
  private readonly color = new T.Color();

  joint(name: string, parent: T.Bone = this.root) {
    const bone = new T.Bone();
    bone.name = name;
    parent.add(bone);
    this.bones.push(bone);
    return bone;
  }

  part(
    bone: T.Bone,
    kind: Profile,
    paint: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
    layer: Layer = 'metal',
  ) {
    const { position, normal } = template(kind).attributes;
    const dest = this.data[layer];
    const index = this.bones.indexOf(bone);
    const m = this.matrix.makeRotationFromEuler(new T.Euler(rx, ry, rz));
    m.scale(this.vec.set(w, h, d)).setPosition(x, y, z);
    this.normal.getNormalMatrix(m);
    const c = this.color.setHex(paint);
    const v = this.vec;
    // Keep broad running lights less intense than the compact core and optics.
    if (layer === 'light' && !['EnergonCore', 'VisorOptics'].includes(bone.name)) {
      c.multiplyScalar(0.26);
    }
    const height = Math.abs(m.elements[1]) + Math.abs(m.elements[5]) + Math.abs(m.elements[9]);
    // Negative width mirrors asymmetric profiles, so reverse their winding.
    for (let i = 0; i < position.count; i++) {
      const n = w < 0 ? position.count - 1 - i : i;
      v.fromBufferAttribute(position, n).applyMatrix4(m);
      dest.position.push(v.x, v.y, v.z);
      const shading = layer === 'light' ? 1 : 0.8 + (0.44 * (v.y - y)) / height;
      v.fromBufferAttribute(normal, n).applyNormalMatrix(this.normal);
      dest.normal.push(v.x, v.y, v.z);
      dest.color.push(c.r * shading, c.g * shading, c.b * shading);
      dest.bone.push(index, 0, 0, 0);
    }
  }

  build(id: HeroId) {
    const skeleton = new T.Skeleton(this.bones);
    const metal = new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.78,
      roughness: 0.28,
    });
    const frame = new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.35,
      roughness: 0.65,
    });
    // Roll off the studio's specular highlights below the 0.82 bloom threshold
    // without clipping saturated paint. Optics and the core stay in full HDR.
    for (const paint of [metal, frame])
      paint.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        float excess = max(luminance(outgoingLight) - 0.52, 0.0);
        outgoingLight *= (0.52 + 0.27 * excess / (0.27 + excess)) / (0.52 + excess);
        #include <opaque_fragment>
      `,
        );
      };
    const light = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const meshes = (
      [
        ['metal', metal],
        ['frame', frame],
        ['light', light],
      ] as const
    ).map(([layer, material]) => {
      const data = this.data[layer];
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(data.position, 3));
      geometry.setAttribute('normal', new T.Float32BufferAttribute(data.normal, 3));
      geometry.setAttribute('color', new T.Float32BufferAttribute(data.color, 3));
      geometry.setAttribute('skinIndex', new T.Uint8BufferAttribute(data.bone, 4));
      const weights = new Uint8Array(data.bone.length);
      for (let i = 0; i < weights.length; i += 4) weights[i] = 1;
      geometry.setAttribute('skinWeight', new T.Uint8BufferAttribute(weights, 4));
      const mesh = new T.SkinnedMesh(geometry, material);
      mesh.name = id + '-' + layer;
      mesh.bind(skeleton, new T.Matrix4());
      // The stage always frames all units. Skip per-frame dynamic bounds.
      mesh.frustumCulled = false;
      mesh.castShadow = layer !== 'light';
      return mesh;
    });
    // Release staging buffers retained while the hierarchy exists.
    this.data.metal = buffers();
    this.data.frame = buffers();
    this.data.light = buffers();
    return { meshes, skeleton, light };
  }
}
