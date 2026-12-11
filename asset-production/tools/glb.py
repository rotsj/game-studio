"""Write/read indexed, flat-lit glTF triangle batches with per-vertex linear colors."""

import json
import struct
import numpy as np


def write_glb(file, meshes):
    binary = bytearray()
    views = []
    accessors = []
    nodes = []
    geometry = []

    def accessor(data, kind, component, shape):
        while len(binary) % 4:
            binary.append(0)
        data = np.asarray(data, dtype="<u2" if component == 5123 else "<f4")
        offset = len(binary)
        binary.extend(data.tobytes())
        views.append(
            dict(
                buffer=0,
                byteOffset=offset,
                byteLength=data.nbytes,
                target=34963 if component == 5123 else 34962,
            )
        )
        entry = dict(
            bufferView=len(views) - 1,
            componentType=component,
            count=len(data),
            type=shape,
        )
        if kind == "POSITION":
            entry.update(min=data.min(axis=0).tolist(), max=data.max(axis=0).tolist())
        accessors.append(entry)
        return len(accessors) - 1

    for name, triangles in meshes.items():
        vertices = []
        normals = []
        colors = []
        for points, srgb in triangles:
            p = np.asarray(points)
            norm = np.cross(p[1] - p[0], p[2] - p[0])
            length = np.linalg.norm(norm)
            if length < 1.0e-9:
                continue
            vertices.extend(p)
            normals.extend([norm / length] * 3)
            c = np.clip(np.asarray(srgb) / 255, 0, 1)
            linear = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
            colors.extend([linear] * 3 if linear.ndim == 1 else linear)
        if len(vertices) > 65535:
            raise ValueError(f"{name} needs a split or 32-bit indices")
        attr = {
            key: accessor(data, key, 5126, "VEC3")
            for key, data in [
                ("POSITION", vertices),
                ("NORMAL", normals),
                ("COLOR_0", colors),
            ]
        }
        indices = accessor(range(len(vertices)), "indices", 5123, "SCALAR")
        nodes.append(dict(name=name, mesh=len(geometry)))
        geometry.append(
            dict(
                name=name,
                primitives=[dict(attributes=attr, indices=indices, material=0)],
            )
        )
    doc = dict(
        asset=dict(version="2.0", generator="Small Worlds Arcade offline art kit"),
        scene=0,
        scenes=[dict(nodes=list(range(len(nodes))))],
        nodes=nodes,
        meshes=geometry,
        extensionsUsed=["KHR_materials_unlit"],
        materials=[
            dict(
                name="Baked pigment",
                doubleSided=True,
                extensions={"KHR_materials_unlit": {}},
                pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=1),
            )
        ],
        accessors=accessors,
        bufferViews=views,
        buffers=[dict(byteLength=len(binary))],
    )
    data = json.dumps(doc, separators=(",", ":")).encode()
    data += b" " * (-len(data) % 4)
    binary.extend(b"\0" * (-len(binary) % 4))
    file.write_bytes(
        struct.pack("<4sII", b"glTF", 2, 28 + len(data) + len(binary))
        + struct.pack("<I4s", len(data), b"JSON")
        + data
        + struct.pack("<I4s", len(binary), b"BIN\0")
        + binary
    )


def read_glb(file):
    raw = file.read_bytes()
    length = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20 : 20 + length])
    binary = raw[28 + length :]

    def read(index, width):
        a = doc["accessors"][index]
        v = doc["bufferViews"][a["bufferView"]]
        return np.frombuffer(
            binary,
            dtype="<f4" if a["componentType"] == 5126 else "<u2",
            count=a["count"] * width,
            offset=v.get("byteOffset", 0),
        ).reshape(-1, width)

    scene = {}
    for node in doc["nodes"]:
        p = doc["meshes"][node["mesh"]]["primitives"][0]
        attrs = p["attributes"]
        ids = read(p["indices"], 1).reshape(-1, 3)
        verts = read(attrs["POSITION"], 3)[ids]
        c = read(attrs["COLOR_0"], 3)[ids]
        rgb = (
            np.rint(
                255
                * np.where(
                    c <= 0.0031308, 12.92 * c, 1.055 * np.power(c, 1 / 2.4) - 0.055
                )
            )
            .clip(0, 255)
            .astype("uint8")
        )
        scene[node["name"]] = (verts, rgb)
    return scene
