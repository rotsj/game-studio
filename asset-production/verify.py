#!/usr/bin/env python3
"""Validate Small Worlds representative asset packs and write a deterministic manifest.

The verifier intentionally inspects only checked-in production exports, audio and
metadata. It has no browser/runtime integration responsibility.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import struct
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MANIFEST = ROOT / "manifest.json"
Kebab = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
PACKS = {
    "tideglass": {
        "game": "01-tideglass",
        "preview_prefix": "",
        "budgets": {"firstMiB": 3, "installedMiB": 7, "residentMiB": 24, "files": 110},
        "notice": "Original project material. No separate redistribution license has been assigned.",
    },
    "bramble-atlas": {
        "game": "04-bramble-atlas",
        "preview_prefix": "bramble-atlas-",
        "budgets": {"firstMiB": 9, "installedMiB": 25, "residentMiB": 80, "files": 180},
        "notice": "Original project material. No separate redistribution license has been assigned.",
    },
    "countercurrent": {
        "game": "05-countercurrent",
        "preview_prefix": "harbor-wake-",
        "budgets": {
            "firstMiB": 12,
            "installedMiB": 32,
            "residentMiB": 96,
            "files": 170,
        },
        "notice": "Original project material. No separate redistribution license has been assigned.",
    },
    "dreadkeep": {
        "game": "20-dreadkeep",
        "preview_prefix": "",
        "budgets": {
            "firstMiB": 20,
            "installedMiB": 34,
            "residentMiB": 72,
            "files": 240,
        },
        "notice": "Original Dreadkeep stages, writing, vector-style art and synthesized sound.",
    },
}
PREVIEW_SIZES = ((320, 568), (390, 844), (440, 956))
MIB = 1024 * 1024
# audio_recipe.py keeps the full game's cue ledger beside the sample cues.
RUNTIME_AUDIO_METADATA = {"tideglass": {"runtime-cues.json"}}


class VerificationError(Exception):
    pass


def fail(message: str) -> None:
    raise VerificationError(message)


def run(command: list[str], *, data: bytes | None = None) -> bytes:
    try:
        return subprocess.run(
            command,
            input=data,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            check=True,
        ).stdout
    except FileNotFoundError:
        fail(f"missing required executable: {command[0]}")
    except subprocess.CalledProcessError as error:
        fail(
            f"command failed ({' '.join(command)}): {error.stderr.decode(errors='replace').strip()}"
        )


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def image_dimensions(path: Path) -> tuple[int, int]:
    """Decode with ImageMagick rather than trusting headers."""
    if path.suffix == ".svg":
        try:
            root = ET.fromstring(path.read_bytes())
        except ET.ParseError as error:
            fail(f"{path}: invalid SVG: {error}")
        for element in root.iter():
            if element.tag.rsplit("}", 1)[-1].lower() == "script":
                fail(f"{path}: SVG scripts are prohibited")
            for value in element.attrib.values():
                value = value.strip().lower()
                if (
                    value.startswith(("http:", "https:", "//"))
                    or "url(http:" in value
                    or "url(https:" in value
                    or "url(//" in value
                ):
                    fail(f"{path}: remote SVG reference is prohibited")
    output = (
        run(["magick", str(path), "-format", "%w %h", "info:"]).decode().strip().split()
    )
    if len(output) != 2:
        fail(f"{path}: ImageMagick did not return one decoded image size")
    return int(output[0]), int(output[1])


def glb_details(path: Path) -> dict:
    data = path.read_bytes()
    if (
        len(data) < 20
        or data[:4] != b"glTF"
        or struct.unpack_from("<I", data, 4)[0] != 2
    ):
        fail(f"{path}: invalid GLB header")
    declared = struct.unpack_from("<I", data, 8)[0]
    if declared != len(data):
        fail(f"{path}: GLB declared {declared} bytes, actual {len(data)}")
    json_length, marker = struct.unpack_from("<I4s", data, 12)
    if marker != b"JSON":
        fail(f"{path}: GLB lacks JSON chunk")
    try:
        doc = json.loads(data[20 : 20 + json_length])
    except json.JSONDecodeError as error:
        fail(f"{path}: invalid GLB JSON: {error}")
    for buffer in doc.get("buffers", []):
        if "uri" in buffer:
            fail(f"{path}: external buffer URI is prohibited")
    for image in doc.get("images", []):
        if "uri" in image:
            fail(f"{path}: external image URI is prohibited")
    bin_header = 20 + json_length
    if bin_header + 8 > len(data):
        fail(f"{path}: truncated GLB BIN chunk")
    binary_length, binary_marker = struct.unpack_from("<I4s", data, bin_header)
    if binary_marker != b"BIN\0" or bin_header + 8 + binary_length != len(data):
        fail(f"{path}: invalid GLB BIN chunk marker or length")
    if (
        len(doc.get("buffers", [])) != 1
        or doc["buffers"][0].get("byteLength") != binary_length
    ):
        fail(f"{path}: embedded buffer byteLength does not match BIN chunk")
    views = doc.get("bufferViews", [])
    for index, view in enumerate(views):
        if (
            view.get("buffer", 0) != 0
            or view.get("byteOffset", 0) < 0
            or view.get("byteLength", 0) <= 0
            or view.get("byteOffset", 0) + view.get("byteLength", 0) > binary_length
        ):
            fail(f"{path}: invalid bufferView {index}")
    accessors = doc.get("accessors", [])
    component_bytes = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
    component_count = {
        "SCALAR": 1,
        "VEC2": 2,
        "VEC3": 3,
        "VEC4": 4,
        "MAT2": 4,
        "MAT3": 9,
        "MAT4": 16,
    }
    for index, accessor in enumerate(accessors):
        view_index = accessor.get("bufferView")
        kind = accessor.get("type")
        size = component_bytes.get(
            accessor.get("componentType"), 0
        ) * component_count.get(kind, 0)
        if (
            view_index is None
            or not 0 <= view_index < len(views)
            or accessor.get("count", 0) <= 0
            or size == 0
        ):
            fail(f"{path}: invalid accessor {index}")
        view = views[view_index]
        offset = accessor.get("byteOffset", 0)
        stride = view.get("byteStride", size)
        required = offset + (accessor["count"] - 1) * stride + size
        if offset < 0 or stride < size or required > view["byteLength"]:
            fail(f"{path}: accessor {index} exceeds bufferView")
    nodes = doc.get("nodes", [])
    meshes = doc.get("meshes", [])
    if not nodes or not meshes:
        fail(f"{path}: GLB requires scene nodes and meshes")
    triangle_count = 0
    for node in nodes:
        if "mesh" in node and not 0 <= node["mesh"] < len(meshes):
            fail(f"{path}: node references a missing mesh")
    for mesh in meshes:
        for primitive in mesh.get("primitives", []):
            position = primitive.get("attributes", {}).get("POSITION")
            if position is None or not 0 <= position < len(accessors):
                fail(f"{path}: primitive has no POSITION")
            if "indices" in primitive:
                if not 0 <= primitive["indices"] < len(accessors):
                    fail(f"{path}: primitive indexes a missing accessor")
                accessor = accessors[primitive["indices"]]
                triangle_count += accessor.get("count", 0) // 3
    if triangle_count <= 0:
        fail(f"{path}: no indexed triangles")
    return {
        "format": "glb",
        "nodes": len(nodes),
        "meshes": len(meshes),
        "triangles": triangle_count,
        "externalUris": False,
    }


def audio_details(path: Path, cue: dict) -> dict:
    probe = json.loads(
        run(["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(path)])
    )
    streams = [
        stream
        for stream in probe.get("streams", [])
        if stream.get("codec_type") == "audio"
    ]
    if len(streams) != 1 or streams[0].get("codec_name") not in {"vorbis", "opus"}:
        fail(f"{path}: expected exactly one Ogg Vorbis or Opus stream")
    stream = streams[0]
    rate, channels = int(stream["sample_rate"]), int(stream["channels"])
    pcm = run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(path),
            "-map",
            "0:a:0",
            "-f",
            "f32le",
            "-acodec",
            "pcm_f32le",
            "pipe:1",
        ]
    )
    if len(pcm) % (4 * channels):
        fail(f"{path}: invalid decoded PCM alignment")
    values = struct.unpack("<%sf" % (len(pcm) // 4), pcm)
    samples = len(values) // channels
    if (
        samples <= 0
        or not all(math.isfinite(value) for value in values)
        or not any(value != 0 for value in values)
    ):
        fail(f"{path}: decoded audio must contain finite nonzero samples")
    rms = math.sqrt(sum(value * value for value in values) / len(values))
    peak = max(abs(value) for value in values)
    if peak > 1.00001:
        fail(f"{path}: decoded peak exceeds full scale")
    declared_samples = cue.get("samples")
    if declared_samples is not None and declared_samples != samples:
        fail(f"{path}: cue declares {declared_samples} samples, decoded {samples}")
    if cue.get("rate") not in (None, rate) or cue.get("channels") not in (
        None,
        channels,
    ):
        fail(f"{path}: cue rate/channels differ from decoded stream")
    declared_duration = cue.get("durationSeconds")
    declared_ms = cue.get("durationMs")
    if declared_duration is None and declared_ms is None:
        fail(f"{path}: cue requires durationSeconds or durationMs")
    duration = samples / rate
    if declared_duration is not None and (
        not isinstance(declared_duration, (int, float))
        or abs(declared_duration - duration) > 1 / rate
    ):
        fail(f"{path}: durationSeconds differs from decoded duration")
    if declared_ms is not None and (
        not isinstance(declared_ms, (int, float))
        or abs(declared_ms / 1000 - duration) > 1 / rate
    ):
        fail(f"{path}: durationMs differs from decoded duration")
    loop = cue.get("loopSamples")
    endpoint_jump = None
    window_rms = None
    if loop is not None:
        if not (
            isinstance(loop, list)
            and len(loop) == 2
            and 0 <= loop[0] < loop[1] <= samples
            and cue.get("loopEndExclusive") is True
        ):
            fail(f"{path}: invalid exclusive loop sample range")
        count = min(1024, loop[1] - loop[0])
        endpoint_jump = max(
            abs(
                values[loop[0] * channels + channel]
                - values[(loop[1] - 1) * channels + channel]
            )
            for channel in range(channels)
        )
        if endpoint_jump > 0.015:
            fail(
                f"{path}: loop endpoint jump {endpoint_jump:.6f} exceeds 0.015 full scale"
            )
        difference = []
        for index in range(count):
            for channel in range(channels):
                difference.append(
                    values[(loop[0] + index) * channels + channel]
                    - values[(loop[1] - count + index) * channels + channel]
                )
        window_rms = math.sqrt(
            sum(value * value for value in difference) / len(difference)
        )
    return {
        "format": f"ogg-{stream['codec_name']}",
        "sampleRate": rate,
        "channels": channels,
        "samples": samples,
        "durationSeconds": round(samples / rate, 6),
        "rms": round(rms, 8),
        "peak": round(peak, 8),
        "loopEndpointJump": None if endpoint_jump is None else round(endpoint_jump, 8),
        "loopWindowComparisonRms": None if window_rms is None else round(window_rms, 8),
    }


def atlas_details(path: Path, dimensions: tuple[int, int]) -> dict | None:
    if path.name != "keep-frames.json":
        return None
    atlas = json.loads(path.read_text())
    image = path.parent / atlas["image"]
    if not image.is_file() or image.parent != path.parent:
        fail(f"{path}: declared atlas image is missing or outside exports")
    image_dimensions_value = image_dimensions(image)
    padding = atlas.get("padding", 0)
    frames = atlas.get("frames", {})
    boxes = []
    for frame_id, frame in frames.items():
        if not Kebab.fullmatch(frame_id):
            fail(f"{path}: atlas frame ID {frame_id!r} is not stable kebab-case")
        x, y, width, height = frame["rect"]
        if (
            width <= 0
            or height <= 0
            or x < padding
            or y < padding
            or x + width + padding > image_dimensions_value[0]
            or y + height + padding > image_dimensions_value[1]
        ):
            fail(f"{path}: frame {frame_id} exceeds atlas/gutter")
        pivot = frame.get("pivot", [])
        if (
            len(pivot) != 2
            or not 0 <= pivot[0] <= width
            or not 0 <= pivot[1] <= height
            or frame.get("ms", -1) < 0
        ):
            fail(f"{path}: frame {frame_id} has invalid pivot/timing")
        boxes.append((x, y, x + width, y + height, frame_id))
    for index, box in enumerate(boxes):
        for other in boxes[index + 1 :]:
            if (
                box[0] < other[2]
                and box[2] > other[0]
                and box[1] < other[3]
                and box[3] > other[1]
            ):
                fail(f"{path}: atlas rectangles overlap: {box[4]}, {other[4]}")
            horizontal_overlap = box[0] < other[2] and box[2] > other[0]
            vertical_overlap = box[1] < other[3] and box[3] > other[1]
            if horizontal_overlap:
                gap = max(other[1] - box[3], box[1] - other[3])
                if gap < padding * 2:
                    fail(
                        f"{path}: vertical gutter between {box[4]} and {other[4]} is {gap}, needs {padding * 2}"
                    )
            if vertical_overlap:
                gap = max(other[0] - box[2], box[0] - other[2])
                if gap < padding * 2:
                    fail(
                        f"{path}: horizontal gutter between {box[4]} and {other[4]} is {gap}, needs {padding * 2}"
                    )
    return {
        "image": atlas["image"],
        "imageDimensions": list(image_dimensions_value),
        "padding": padding,
        "frames": len(frames),
        "frameIds": sorted(frames),
    }


def provenance(pack: str, spec: dict, source: str | None) -> dict:
    return {
        "kind": "original-project-material",
        "notice": spec["notice"],
        "noticePath": f"game-portfolio/games/{spec['game']}/ASSET-LICENSES.md",
        "productionSource": f"asset-production/{pack}/build.py",
        "authoredSource": source or f"asset-production/{pack}/build.py",
    }


def exported_file(path: Path, metadata: dict, pack: str, spec: dict) -> dict:
    suffix = path.suffix.lower()
    entry = {
        "id": f"{pack}/{path.stem}",
        "path": f"exports/{path.name}",
        "bytes": path.stat().st_size,
        "sha256": sha256(path),
        "referent": metadata["referent"].strip(),
        "role": metadata["role"].strip(),
        "provenance": provenance(pack, spec, metadata.get("source")),
    }
    if suffix in {".webp", ".png", ".jpg", ".jpeg", ".avif", ".svg"}:
        width, height = image_dimensions(path)
        entry.update(
            {
                "format": suffix[1:],
                "dimensions": [width, height],
                "decodedBytes": width * height * 4,
            }
        )
        frames, cell = metadata.get("frames"), metadata.get("cell")
        if frames is not None:
            if not (
                isinstance(frames, int)
                and frames > 0
                and isinstance(cell, list)
                and len(cell) == 2
                and all(isinstance(value, int) and value > 0 for value in cell)
            ):
                fail(f"{path}: invalid frame/cell metadata")
            if width != frames * cell[0] or height != cell[1]:
                fail(
                    f"{path}: sprite sheet {width}x{height} does not match {frames} × {cell}"
                )
            duration = metadata.get("durationMs", metadata.get("frameMs"))
            if not isinstance(duration, int) or duration <= 0:
                fail(f"{path}: animated sheet requires positive duration/frameMs")
            entry["atlas"] = {
                "frames": frames,
                "cell": cell,
                "frameMs": duration
                if "frameMs" in metadata
                else round(duration / frames, 6),
                "gutter": 0,
            }
    elif suffix == ".glb":
        entry.update(glb_details(path))
        entry["decodedBytes"] = entry["bytes"]
    elif suffix == ".json":
        entry.update({"format": "json", "decodedBytes": entry["bytes"]})
        details = atlas_details(path, (0, 0))
        if details:
            entry["atlas"] = details
            entry["id"] = f"{pack}/{path.stem}"
            entry["atlasFrameIds"] = [
                f"{pack}/{path.stem}#{frame_id}" for frame_id in details["frameIds"]
            ]
    else:
        fail(f"{path}: unsupported export type")
    return entry


def pack_manifest(pack: str, spec: dict) -> dict:
    directory = ROOT / pack
    sample_path = directory / "sample.json"
    sample = json.loads(sample_path.read_text())
    assets = sample.get("assets")
    if not isinstance(assets, dict) or not assets:
        fail(f"{sample_path}: assets must be a nonempty object")
    export_directory = directory / "exports"
    present = {path.name for path in export_directory.iterdir() if path.is_file()}
    declared = set(assets)
    if present != declared:
        fail(
            f"{pack}: exports must exactly match sample assets. undeclared={sorted(present - declared)}, missing={sorted(declared - present)}"
        )
    records = []
    ids = set()
    for name in sorted(declared):
        if not Kebab.fullmatch(Path(name).stem):
            fail(f"{pack}: export filename {name!r} is not kebab-case")
        metadata = assets[name]
        if (
            not isinstance(metadata, dict)
            or not isinstance(metadata.get("referent"), str)
            or not metadata["referent"].strip()
            or not isinstance(metadata.get("role"), str)
            or not metadata["role"].strip()
        ):
            fail(f"{pack}: {name} requires nonempty referent and role")
        record = exported_file(export_directory / name, metadata, pack, spec)
        if record["id"] in ids:
            fail(f"{pack}: duplicate stable asset ID {record['id']}")
        ids.add(record["id"])
        records.append(record)
    audio_records = []
    audio_directory = directory / "audio"
    cues_path = audio_directory / "cues.json"
    if audio_directory.exists():
        metadata_names = {"cues.json", *RUNTIME_AUDIO_METADATA.get(pack, ())}
        unexpected = [
            entry.name
            for entry in audio_directory.iterdir()
            if not entry.is_file()
            or (entry.name not in metadata_names and entry.suffix != ".ogg")
        ]
        if unexpected:
            fail(
                f"{pack}: audio directory contains unexpected entries {sorted(unexpected)}"
            )
    if cues_path.exists():
        cues = json.loads(cues_path.read_text())
        actual_audio = {path.name for path in audio_directory.glob("*.ogg")}
        if set(cues) != actual_audio:
            fail(f"{pack}: cues.json must exactly map audio files")
        for name in sorted(cues):
            cue = cues[name]
            if (
                not isinstance(cue.get("referent"), str)
                or not cue["referent"].strip()
                or not isinstance(cue.get("role"), str)
                or not cue["role"].strip()
            ):
                fail(f"{pack}: audio {name} requires nonempty referent and role")
            if not Kebab.fullmatch(Path(name).stem):
                fail(f"{pack}: audio filename {name!r} is not kebab-case")
            info = audio_details(audio_directory / name, cue)
            audio_records.append(
                {
                    "id": f"{pack}/{Path(name).stem}",
                    "path": f"audio/{name}",
                    "bytes": (audio_directory / name).stat().st_size,
                    "sha256": sha256(audio_directory / name),
                    "referent": cue["referent"].strip(),
                    "role": cue["role"].strip(),
                    "provenance": provenance(
                        pack,
                        spec,
                        cue.get("source", f"asset-production/{pack}/build.py"),
                    ),
                    **info,
                }
            )
    all_ids = [record["id"] for record in records + audio_records]
    if len(all_ids) != len(set(all_ids)):
        fail(f"{pack}: visual and audio records share an asset ID")
    previews = []
    native_names = set()
    for width, height in PREVIEW_SIZES:
        preview = (
            directory / "previews" / f"{spec['preview_prefix']}{width}x{height}.png"
        )
        if not preview.exists() or image_dimensions(preview) != (width, height):
            fail(f"{pack}: missing or incorrectly sized native preview {preview.name}")
        previews.append(
            {
                "path": f"previews/{preview.name}",
                "dimensions": [width, height],
                "sha256": sha256(preview),
            }
        )
        native_names.add(preview.name)
    preview_directory = directory / "previews"
    for preview in sorted(preview_directory.glob("*.png")):
        if preview.name not in native_names:
            width, height = image_dimensions(preview)
            previews.append(
                {
                    "path": f"previews/{preview.name}",
                    "dimensions": [width, height],
                    "sha256": sha256(preview),
                    "supplementary": True,
                }
            )
    metadata_files = [sample_path] + ([cues_path] if cues_path.exists() else [])
    first_bytes = sum(record["bytes"] for record in records + audio_records) + sum(
        path.stat().st_size for path in metadata_files
    )
    file_count = len(records) + len(audio_records) + len(metadata_files)
    resident = sum(record["decodedBytes"] for record in records) + sum(
        record["samples"] * record["channels"] * 4 for record in audio_records
    )
    if any(record["bytes"] > 8 * MIB for record in records + audio_records):
        fail(f"{pack}: individual export exceeds 8 MiB ceiling")
    budgets = spec["budgets"]
    measured = {
        "firstBytes": first_bytes,
        "installedBytes": first_bytes,
        "residentBytes": resident,
        "fileCount": file_count,
    }
    limits = {
        "firstBytes": budgets["firstMiB"] * MIB,
        "installedBytes": budgets["installedMiB"] * MIB,
        "residentBytes": budgets["residentMiB"] * MIB,
        "fileCount": budgets["files"],
    }
    for key in measured:
        if measured[key] > limits[key]:
            fail(f"{pack}: {key} {measured[key]} exceeds {limits[key]}")
    return {
        "id": pack,
        "budgets": budgets,
        "measured": measured,
        "limits": limits,
        "exports": records,
        "audio": audio_records,
        "metadata": [
            {
                "path": str(path.relative_to(directory)),
                "bytes": path.stat().st_size,
                "sha256": sha256(path),
            }
            for path in metadata_files
        ],
        "previews": previews,
    }


def make_manifest() -> dict:
    return {
        "format": "small-worlds-asset-manifest/v1",
        "packs": [pack_manifest(name, spec) for name, spec in PACKS.items()],
    }


def retain_equivalent_peaks(result: dict, previous_text: str) -> None:
    # FFmpeg decodes to float32. SIMD implementations can round the same
    # encoded sample one float32 step apart on different CPUs.
    try:
        previous_peaks = {
            (entry["id"], entry["sha256"]): entry["peak"]
            for pack in json.loads(previous_text)["packs"]
            for entry in pack["audio"]
        }
    except (ValueError, KeyError, TypeError):
        return
    for pack in result["packs"]:
        for entry in pack["audio"]:
            previous = previous_peaks.get((entry["id"], entry["sha256"]))
            if not isinstance(previous, float) or not 0 < previous <= 1.00001:
                continue
            # Positive IEEE 754 bit patterns increase by one per representable value.
            previous_bits = struct.unpack("<I", struct.pack("<f", previous))[0]
            measured_bits = struct.unpack("<I", struct.pack("<f", entry["peak"]))[0]
            if abs(previous_bits - measured_bits) <= 1:
                entry["peak"] = previous


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--write",
        action="store_true",
        help="write the checked-in manifest after validation",
    )
    args = parser.parse_args()
    result = make_manifest()
    previous_text = MANIFEST.read_text() if MANIFEST.exists() else None
    if previous_text is not None:
        retain_equivalent_peaks(result, previous_text)
    encoded = json.dumps(result, indent=2, sort_keys=True) + "\n"
    if args.write:
        MANIFEST.write_text(encoded)
        print(f"wrote {MANIFEST.relative_to(ROOT)}")
    else:
        if previous_text is None:
            fail("manifest.json is missing; run with --write")
        if previous_text != encoded:
            fail(
                "manifest.json is stale; run python3 asset-production/verify.py --write"
            )
        print("verified manifest.json")


if __name__ == "__main__":
    try:
        main()
    except VerificationError as error:
        print(f"asset verification failed: {error}", file=sys.stderr)
        raise SystemExit(1)
