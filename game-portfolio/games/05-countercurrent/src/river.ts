import * as THREE from 'three';
import { courses, gateX, hazardX, type Race } from './rules';
export class River {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(54, 1, 0.1, 150);
  private foil = new THREE.Group();
  private wake: THREE.Mesh[] = [];
  private hazards: { mesh: THREE.Mesh; data: (typeof courses)[number]['hazards'][number] }[] = [];
  private materials: THREE.Material[] = [];
  constructor(
    private host: HTMLElement,
    r: Race,
    low: boolean,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: !low });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1 : 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.host.append(this.renderer.domElement);
    const course = courses[r.course];
    this.scene.background = new THREE.Color('#071827');
    this.scene.fog = new THREE.Fog('#123e5e', 32, 110);
    this.scene.add(new THREE.HemisphereLight(0xdff8ff, 0x08263b, 2.8));
    const sun = new THREE.DirectionalLight(0xe8fbff, 2);
    sun.position.set(-10, 14, 6);
    this.scene.add(sun);
    const mat = (color: string) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.88, flatShading: true });
      this.materials.push(m);
      return m;
    };
    const water = mat('#0879b7'),
      foam = mat('#e9fbff'),
      cliff = mat(course.palette[0]),
      cap = mat(course.palette[1]),
      orange = mat('#d8582d'),
      ivory = mat('#fff0c2'),
      dark = mat('#294641');
    const mesh = (
      geo: THREE.BufferGeometry,
      m: THREE.Material,
      x: number,
      y: number,
      z: number,
    ) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      this.scene.add(o);
      return o;
    };
    mesh(new THREE.BoxGeometry(4.7, 0.2, 1000), water, 0, -0.2, -450);
    for (let j = 0; j < 60; j++) {
      const z = -j * 15;
      for (const sign of [-1, 1]) {
        const h = 3.2 + (Math.sin(j * 7.7) * 0.5 + 0.5) * 6;
        const m = mesh(
          new THREE.CylinderGeometry(2.6, 3.1, h, 5),
          j % 3 ? cliff : cap,
          sign * 4.2,
          h / 2 - 1,
          z,
        );
        m.rotation.y = j * 0.74;
      }
      const x = Math.sin(-z * 0.035 + r.course * 0.7) * 0.65;
      mesh(new THREE.BoxGeometry(0.09, 0.01, 6), foam, x, -0.08, z);
    }
    for (const [i, g] of course.gates.entries()) {
      const x = gateX(r, g);
      const lanes = g.route
        ? [
            { x, width: g.width, color: orange },
            { x: g.safeX!, width: g.safeWidth!, color: foam },
          ]
        : [{ x, width: g.width, color: i % 2 ? orange : ivory }];
      for (const lane of lanes) {
        for (const sign of [-1, 1]) {
          mesh(
            new THREE.CylinderGeometry(0.045, 0.08, 2.4, 6),
            lane.color,
            lane.x + sign * lane.width,
            1.15,
            -g.z,
          );
          mesh(
            new THREE.ConeGeometry(0.12, 0.25, 6),
            lane.color,
            lane.x + sign * lane.width,
            2.45,
            -g.z,
          );
        }
        mesh(new THREE.BoxGeometry(lane.width * 2, 0.12, 0.1), lane.color, lane.x, 2.3, -g.z);
      }
    }
    for (const rock of course.rocks) {
      const m = mesh(new THREE.IcosahedronGeometry(0.36, 0), dark, rock.x, 0.02, -rock.z);
      m.scale.set(1, 0.8, 1.5);
    }
    for (const h of course.hazards) {
      const obstacle = mesh(
        h.kind === 'barge'
          ? new THREE.BoxGeometry(0.72, 0.35, 1.65)
          : new THREE.CylinderGeometry(
              h.kind === 'breaker' ? 0.52 : 0.2,
              h.kind === 'breaker' ? 0.52 : 0.2,
              h.kind === 'breaker' ? 0.12 : 0.7,
              8,
            ),
        h.kind === 'barge' ? orange : ivory,
        h.x,
        h.kind === 'barge' ? 0.2 : 0.32,
        -h.z,
      );
      this.hazards.push({ mesh: obstacle, data: h });
    }
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.15, 5), orange);
    body.rotation.x = -Math.PI / 2;
    body.position.y = 0.12;
    this.foil.add(body);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.14), ivory);
    wing.position.set(0, 0.04, 0.26);
    this.foil.add(wing);
    const rider = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.22, 3, 5), dark);
    rider.position.set(0, 0.31, 0.13);
    this.foil.add(rider);
    this.scene.add(this.foil);
    for (let j = 0; j < 5; j++) {
      const w = mesh(new THREE.PlaneGeometry(0.6 + j * 0.12, 0.08), foam, 0, -0.06, 0);
      w.rotation.x = -Math.PI / 2;
      this.wake.push(w);
    }
    this.resize();
    this.draw(r);
  }
  resize() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  draw(r: Race) {
    this.foil.position.set(r.x, 0.05, -r.z);
    this.foil.rotation.z = -r.velocity * 0.08;
    this.foil.rotation.y = -r.velocity * 0.06;
    this.camera.position.set(r.x * 0.4, 3.6, 7.5 - r.z);
    this.camera.lookAt(r.x * 0.15, 0.3, -r.z - 15);
    for (const [i, w] of this.wake.entries()) {
      w.position.set(r.x, -0.06, -r.z + 1 + i * 0.6);
      w.visible = r.cooldown === 0 || Math.floor(r.time * 12) % 2 === 0;
    }
    for (const hazard of this.hazards) hazard.mesh.position.x = hazardX(r, hazard.data);
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    this.materials.forEach((m) => m.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
