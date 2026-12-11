# Rebuilding the field collection

From this game's directory, run the recipes in sequence with Python 3, Pillow with AVIF and WebP support, NumPy, SciPy, FFmpeg with libvorbis, and Inkscape. All media generation is local and seeded. Inkscape rasterizes the original launcher SVG.

```sh
python3 scripts/art/paint.py
python3 scripts/art/score.py
python3 scripts/art/insignia.py
python3 scripts/art/inventory.py
```

The two local font subsets are distributed alongside their OFL notices. Their package names and exact versions are in ASSET-LICENSES.md. To reproduce them, extract each package's `files/<family>-latin-<weight>-normal.woff2` and `LICENSE` file.

The normal texture stores local-space relief. Canvas bakes directional highlights into a small material tile once and applies the body's angle when drawing. Collision polygons supply all silhouettes. Dust frames use a bottom-centre contact origin. Three momentum bands divide impacts across two stone materials per band.
