"""Erzeuge das 1×-Referenzraster für Juist. Unabhängig vom Bauplan mit 1.803 Teilen."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil
import tempfile
import urllib.request

import numpy as np
from rasterio.features import shapes, rasterize
from rasterio.transform import from_origin
from rasterio.merge import merge
from rasterio.warp import reproject, Resampling
from shapely import geometry

OUT = Path(__file__).resolve().parents[1] / "docs/1x/karte.json"
CRS, X, Y, STEP, W, H = "EPSG:32632", 357660, 5951400, 180, 98, 24
PIXEL = 10
K = STEP // PIXEL
GRID = from_origin(X, Y, PIXEL, PIXEL)
DEM = [
    "a7b9203e502f31247be8ae35a3c214353e386cafc40d8968f274bfa2a3386d7d",
    "04a299bab28fa5fc3ef251cb5364a0f5da40b29e66151f3fb77c19edf031169b",
]
COVER = "f65110bccf52ceea21e3e1fb55f7b4b6a7386694d6795ef4dce1bd0d258b8d21"


def raster(paths, how):
    # Rasterfenster an den Pixelkanten der jeweiligen Originalkachel einrasten.
    import rasterio
    from rasterio import windows
    with rasterio.open(paths[0]) as src:
        tile = windows.from_bounds(6.75, 53.59, 7.23, 53.74, src.transform)
        bounds = windows.bounds(tile.round_offsets().round_lengths(), src.transform)
    arr, transform = merge(paths, bounds=bounds, indexes=[1])
    tg = np.empty((H*K, W*K), dtype=arr.dtype)
    missing = 0 if arr.dtype == "uint8" else -9999
    reproject(arr[0], tg, src_transform=transform, src_crs="EPSG:4326",
              dst_transform=GRID, dst_crs=CRS, resampling=how, dst_nodata=missing)
    if not np.isfinite(tg).all() or (tg == missing).any():
        raise ValueError("Unvollständige Abdeckung")
    return tg


def karte(cache):
    sources = {}
    def hole(url, sha):
        path = cache / url.rsplit("/", 1)[-1]
        if not path.exists():
            with urllib.request.urlopen(url, timeout=180) as src, path.open("wb") as target:
                shutil.copyfileobj(src, target)
        with path.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != sha:
                raise ValueError(f"Prüfsumme der Kachel prüfen: {path}")
        sources[path.name] = {"url": url, "sha256": sha}
        return path

    dem = []
    for e, sha in enumerate(DEM, 6):
        key = f"Copernicus_DSM_COG_10_N53_00_E00{e}_00_DEM"
        dem.append(hole(f"https://copernicus-dem-30m.s3.amazonaws.com/{key}/{key}.tif", sha))
    h = raster(dem, Resampling.bilinear)
    cls = raster([hole("https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/"
                       "ESA_WorldCover_10m_2021_v200_N51E006_Map.tif", COVER)], Resampling.nearest)
    land = cls != 80
    # Nur die größte zusammenhängende Insel. Binnengewässer bleiben ausgespart.
    shapes_ = (geometry.shape(g) for g, _ in shapes(land.astype("uint8"), mask=land))
    juist = max(shapes_, key=lambda g: g.area)
    if not geometry.box(1, 1, W*K-1, H*K-1).contains(juist):
        raise ValueError("Insel reicht bis an den Kartenrand")
    maske = rasterize([juist], out_shape=land.shape).astype(bool)
    if not (maske <= land).all() or maske.sum() != juist.area:
        raise ValueError("Klassifikation der Insel prüfen")
    counts = maske.reshape(H, K, W, K).sum(axis=(1, 3))
    dry = counts * 2 >= K*K
    dm, farben = np.zeros_like(counts), np.full((H, W), "M")
    palette = {10: "D", 20: "G", 30: "G", 40: "G", 50: "A", 60: "T", 90: "F"}
    for y, x in zip(*np.where(dry)):
        cell = np.s_[y*K:(y+1)*K, x*K:(x+1)*K]
        an_land = maske[cell]
        dm[y, x] = max(0, round(10 * h[cell][an_land].mean(dtype="float64")))
        farben[y, x] = palette[np.bincount(cls[cell][an_land]).argmax()]
    umrandung = juist.simplify(1.5)
    schnitt = int(counts[dry].sum())
    union = int(dry.sum()*K*K + counts[~dry].sum())
    return {
        "meta": {"crs": CRS, "x0": X, "y0": Y, "meter": STEP, "breite": W, "tiefe": H,
                 "pixel_m": PIXEL, "quellen": sources, "land_m2": int(maske.sum()) * PIXEL**2,
                 "landzellen": int(dry.sum()), "schnitt_m2": schnitt * PIXEL**2,
                 "vereinigung_m2": union * PIXEL**2, "max_dm": round(float(h[maske].max()) * 10),
                 "ausdehnung_m": [int((b-a) * PIXEL) for a,b in zip(juist.bounds[:2],juist.bounds[2:])]},
        "dm": dm.tolist(), "farbe": ["".join(row) for row in farben],
        "ufer": [[[int(a),int(b)] for a,b in r.coords]
                 for r in [umrandung.exterior, *umrandung.interiors] if r.length >= 10],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        cache = args.cache or Path(tmp)
        cache.mkdir(parents=True, exist_ok=True)
        data = karte(cache)
    result = (json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n").encode()
    if args.check:
        if OUT.read_bytes() != result:
            raise ValueError("Geodaten abweichend")
    else:
        OUT.write_bytes(result)
    print(f"{OUT.name}  SHA256 {hashlib.sha256(result).hexdigest()}")
