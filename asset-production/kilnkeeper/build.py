"""Reproduce the Kilnkeeper pack or inventory the checked-in runtime delivery."""

from pathlib import Path
import argparse
import hashlib
import json
import subprocess
import sys
import tarfile
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[1] / "game-portfolio/games/02-kilnkeeper/public"
FAMILIES = ["bricolage-grotesque", "atkinson-hyperlegible-next"]


def install_fonts(packages):
    for family in FAMILIES:
        tarball = packages / f"fontsource-variable-{family}-5.3.1.tgz"
        with tarfile.open(tarball) as archive:
            for src, dest in [
                (f"files/{family}-latin-wght-normal.woff2", family + ".woff2"),
                ("LICENSE", family + "-OFL.txt"),
            ]:
                (PUBLIC / "type" / dest).write_bytes(
                    archive.extractfile("package/" + src).read()
                )


def inventory():
    files = {}
    from PIL import Image

    for file in sorted(PUBLIC.rglob("*")):
        if not file.is_file() or file.suffix not in [
            ".png",
            ".webp",
            ".avif",
            ".ogg",
            ".svg",
            ".woff2",
            ".txt",
        ]:
            continue
        data = file.read_bytes()
        record = dict(bytes=len(data), sha256=hashlib.sha256(data).hexdigest())
        if file.suffix in [".webp", ".png", ".avif"]:
            with Image.open(file) as img:
                record.update(size=list(img.size))
        files[file.relative_to(PUBLIC).as_posix()] = record
    (HERE / "delivery.json").write_text(json.dumps(files, indent=2) + "\n")


def measure_audio():
    metadata = json.loads((HERE / "audio.json").read_text())
    for name, cue in metadata.items():
        result = subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-nostats",
                "-i",
                str(PUBLIC / "audio" / (name + ".ogg")),
                "-af",
                "loudnorm=print_format=json",
                "-f",
                "null",
                "-",
            ],
            capture_output=True,
            check=True,
            text=True,
        )
        measured = json.JSONDecoder().raw_decode(
            result.stderr[result.stderr.rfind("{") :]
        )[0]
        cue["encodedIntegratedLufs"] = float(measured["input_i"])
        cue["encodedTruePeakDbtp"] = float(measured["input_tp"])
    (HERE / "audio.json").write_text(json.dumps(metadata, indent=2) + "\n")


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--inventory-only", action="store_true")
    args.add_argument(
        "--masters",
        type=Path,
        help="also keep all transparent 512px source-state WebPs",
    )
    args.add_argument(
        "--fonts",
        type=Path,
        help="directory containing the original Fontsource 5.3.1 packages",
    )
    options = args.parse_args()
    if options.fonts:
        install_fonts(options.fonts)
    if not options.inventory_only:
        for recipe in ["workshop.py", "vessels.py", "hardware.py", "sound.py"]:
            extra = (
                ["--masters", str(options.masters)]
                if options.masters and recipe == "vessels.py"
                else []
            )
            subprocess.run([sys.executable, str(HERE / recipe), *extra], check=True)
    if options.masters and not options.inventory_only:
        with ZipFile(HERE / "vessel-masters.zip", "w") as archive:
            for file in sorted(options.masters.glob("*.webp")):
                entry = ZipInfo(file.name, date_time=(2026, 1, 1, 0, 0, 0))
                entry.compress_type = ZIP_DEFLATED
                archive.writestr(entry, file.read_bytes())
    measure_audio()
    inventory()
