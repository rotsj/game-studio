"""Rebuild one sample or the entire offline asset collection from the repository root."""

import argparse
import filecmp
import tempfile
import importlib.metadata
import shutil
import subprocess
import sys
from pathlib import Path

from verify import RUNTIME_AUDIO_METADATA

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
GAMES = ("tideglass", "bramble-atlas", "countercurrent", "dreadkeep")


def run(args):
    subprocess.run(args, cwd=REPO, check=True)


def doctor():
    print(sys.version.splitlines()[0], flush=True)
    print("NumPy", importlib.metadata.version("numpy"), flush=True)
    for tool, flag in [
        ("node", "--version"),
        ("magick", "-version"),
        ("ffmpeg", "-version"),
        ("ffprobe", "-version"),
    ]:
        if not shutil.which(tool):
            raise SystemExit(f"Missing development tool: {tool}")
        raw = subprocess.check_output([tool, flag], text=True)
        print(tool, raw.splitlines()[0], flush=True)
    run(
        [
            "node",
            "-e",
            """for(const p of [
      './game-portfolio/arcade/node_modules/sharp',
      './game-portfolio/arcade/node_modules/playwright',
      './game-portfolio/games/17-sunward-city/node_modules/three',
      './game-portfolio/games/20-dreadkeep/node_modules/esbuild',
      ...['01-tideglass','04-bramble-atlas','05-countercurrent','20-dreadkeep'].map(
        s=>'./game-portfolio/games/'+s+'/node_modules/@nullbound/core')
    ])console.log(require(p+'/package.json').name,require(p+'/package.json').version);
    const v=require('./game-portfolio/arcade/node_modules/sharp').versions;
    console.log('libvips',v.vips,'librsvg',v.rsvg,'libwebp',v.webp);
    """,
        ]
    )
    print("Optional Blender CLI:", shutil.which("blender") or "not found", flush=True)


def reproduce():
    """Build with empty output directories and compare all products, including proof images."""
    with tempfile.TemporaryDirectory() as temp:
        target = Path(temp) / HERE.name
        (target.parent / "game-portfolio").symlink_to(
            REPO / "game-portfolio", target_is_directory=True
        )
        ignored = shutil.ignore_patterns(
            "exports",
            "previews",
            "audio",
            "sample.json",
            "samples-320.png",
            "*.svg",
            "__pycache__",
        )
        shutil.copytree(HERE, target, ignore=ignored)
        run([sys.executable, target / "produce.py", "build"])
        if not filecmp.cmp(
            HERE / "samples-320.png", target / "samples-320.png", shallow=False
        ):
            raise SystemExit("Compact preview sheet differs after clean rebuild")
        files = 1
        for game in GAMES:
            for part in ("exports", "audio", "previews", "source", "sample.json"):
                base = HERE / game / part
                if not base.exists():
                    continue
                actual = target / game / part
                paths = (
                    sorted(
                        p.relative_to(base)
                        for p in base.rglob("*")
                        if p.is_file() and "__pycache__" not in p.parts
                    )
                    if base.is_dir()
                    else [Path(".")]
                )
                if base.is_dir():
                    if part == "audio":
                        paths = [
                            p for p in paths
                            if p.as_posix() not in RUNTIME_AUDIO_METADATA.get(game, ())
                        ]
                    other = sorted(
                        p.relative_to(actual)
                        for p in actual.rglob("*")
                        if p.is_file() and "__pycache__" not in p.parts
                    )
                    if paths != other:
                        raise SystemExit(f"File set changed: {game}/{part}")
                for rel in paths:
                    if not filecmp.cmp(base / rel, actual / rel, shallow=False):
                        raise SystemExit(
                            f"File differs after clean rebuild: {game}/{part}/{rel}"
                        )
                    files += 1
        print(
            f"Clean rebuild matched {files} source, export, metadata and proof files."
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    sub.add_parser("doctor")
    sub.add_parser("reproduce")
    build = sub.add_parser("build")
    build.add_argument("game", nargs="?", choices=[*GAMES, "all"], default="all")
    args = parser.parse_args()
    if args.action == "doctor":
        doctor()
    elif args.action == "reproduce":
        reproduce()
    else:
        for game in GAMES if args.game == "all" else [args.game]:
            print("Building", game, flush=True)
            run([sys.executable, HERE / game / "build.py"])
            if game == "countercurrent":
                run(["node", HERE / game / "validate.mjs"])
            else:
                run([sys.executable, HERE / "tools/audio.py", game])

        if args.game == "all":
            previews = [
                next((HERE / game / "previews").glob("*320x568.png")) for game in GAMES
            ]
            run(["magick", *previews, "+append", "-strip", HERE / "samples-320.png"])
