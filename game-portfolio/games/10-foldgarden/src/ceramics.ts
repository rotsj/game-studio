import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { Material } from '@babylonjs/core/Materials/material';

type Kit = {
  nodes: { name: string; mesh: number }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  accessors: { bufferView: number; count: number }[];
  bufferViews: { byteOffset: number }[];
};
let download: Promise<ArrayBuffer> | undefined;
export async function makeKit(scene: Scene, material: Material, baked: boolean) {
  download ??= fetch('./studio/terraces.glb')
    .then((response) => {
      if (!response.ok) throw Error('Terrace collection unavailable');
      return response.arrayBuffer();
    })
    .catch((error) => {
      download = undefined;
      throw error;
    });
  const buffer = await download;
  if (scene.isDisposed) return new Map<string, Mesh>();
  // The local sculpt recipe emits one uncompressed triangle primitive per named module.
  const length = new DataView(buffer).getUint32(12, true);
  const kit: Kit = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length)));
  const binary = 28 + length;
  function floats(id: number) {
    const a = kit.accessors[id];
    return new Float32Array(buffer, binary + kit.bufferViews[a.bufferView].byteOffset, a.count * 3);
  }
  const modules = new Map<string, Mesh>();
  for (const node of kit.nodes) {
    const primitive = kit.meshes[node.mesh].primitives[0],
      attr = primitive.attributes;
    const mesh = new Mesh(node.name, scene),
      data = new VertexData();
    data.positions = floats(attr.POSITION);
    data.normals = floats(attr.NORMAL);
    const linear = floats(attr.COLOR_0),
      colors = [],
      uv = [];
    for (let i = 0; i < linear.length; i += 3) {
      // glTF COLOR_0 is linear. Babylon applies display gamma after the lighting pass.
      for (let j = 0; j < 3; j++)
        colors.push(baked ? Math.pow(linear[i + j], 1 / 2.2) * 0.86 : linear[i + j]);
      colors.push(1);
      const side = Math.abs(data.normals[i + 1]) < 0.6;
      uv.push(
        data.positions[i] + (side ? data.positions[i + 2] : 0) + 0.5,
        (side ? data.positions[i + 1] : data.positions[i + 2]) + 0.5,
      );
    }
    const a = kit.accessors[primitive.indices];
    data.indices = new Uint16Array(
      buffer,
      binary + kit.bufferViews[a.bufferView].byteOffset,
      a.count,
    );
    data.colors = colors;
    data.uvs = uv;
    data.applyToMesh(mesh);
    mesh.material = material;
    mesh.isVisible = false;
    mesh.isPickable = false;
    modules.set(node.name, mesh);
  }
  return modules;
}
