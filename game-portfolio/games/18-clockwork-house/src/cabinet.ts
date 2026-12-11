import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';

/** The local kit uses the portfolio GLB writer's indexed, uncompressed triangle batches.
 * Keep the shared immutable geometry across room changes and pause/resume.
 */
type Accessor = { bufferView: number; count: number };
type Primitive = { attributes: Record<string, number>; indices: number };
type Kit = Map<string, VertexData>;
const bakedFigures = new Set([
  'courier',
  'patrol',
  'sentry',
  'listener',
  'lantern',
  'hunter',
  'key',
  'memory',
  'lever',
  'gate',
  'crate',
  'door',
  'door-open',
]);
let loading: Promise<Kit> | undefined;
export function loadCabinet() {
  loading ??= fetch('./atelier/cabinet.glb')
    .then(async (response) => {
      if (!response.ok) throw Error('Cabinet missing');
      const buffer = await response.arrayBuffer();
      const length = new DataView(buffer).getUint32(12, true);
      const doc = JSON.parse(
        new TextDecoder().decode(new Uint8Array(buffer, 20, length)),
      ) as {
        meshes: { name: string; primitives: Primitive[] }[];
        accessors: Accessor[];
        bufferViews: { byteOffset: number }[];
      };
      const kit: Kit = new Map();
      const offset = (a: Accessor) =>
        28 + length + doc.bufferViews[a.bufferView].byteOffset;
      const floats = (index: number) => {
        const a = doc.accessors[index];
        return new Float32Array(buffer, offset(a), a.count * 3);
      };
      for (const mesh of doc.meshes) {
        if (bakedFigures.has(mesh.name)) continue;
        const p = mesh.primitives[0];
        const data = new VertexData();
        data.positions = floats(p.attributes.POSITION);
        data.normals = floats(p.attributes.NORMAL);
        const colors = floats(p.attributes.COLOR_0);
        const rgba = new Float32Array((colors.length / 3) * 4);
        for (let i = 0; i < rgba.length / 4; i++) {
          for (let channel = 0; channel < 3; channel++) {
            const linear = colors[i * 3 + channel];
            rgba[i * 4 + channel] =
              linear <= 0.0031308
                ? 12.92 * linear
                : 1.055 * linear ** (1 / 2.4) - 0.055;
          }
          rgba[i * 4 + 3] = 1;
        }
        data.colors = rgba;
        const ix = doc.accessors[p.indices];
        data.indices = new Uint16Array(buffer, offset(ix), ix.count);
        kit.set(mesh.name, data);
      }
      return kit;
    })
    .catch((error: unknown) => {
      loading = undefined;
      throw error;
    });
  return loading;
}
