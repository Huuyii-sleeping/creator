"""Original seamless surface maps, generated locally with Blender's NumPy.

No wear, cracks, decals or displacement: shallow isotropic grains describe
fresh sports coating and clean neutral paving. All distances are in metres.
"""

from pathlib import Path
import hashlib
import json

import bpy
import numpy as np


OUTPUT = Path(__file__).resolve().parents[2] / ".asset-cache/original/surfaces"


def smooth_noise(rng, size, sigma):
    frequency = np.fft.fftfreq(size)
    fx, fy = np.meshgrid(frequency, frequency)
    kernel = np.exp(-2 * np.pi**2 * sigma**2 * (fx**2 + fy**2))
    field = np.fft.ifft2(np.fft.fft2(rng.normal(size=(size, size))) * kernel).real
    return field / field.std()


def save_png(name, values, *, color=False):
    # Blender's pixel buffer is scene-linear for sRGB images. Data maps must
    # remain Non-Color so normal and roughness bytes are not gamma transformed.
    size = values.shape[0]
    image = bpy.data.images.new(name, width=size, height=size, alpha=False)
    image.colorspace_settings.name = "sRGB" if color else "Non-Color"
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = values if values.ndim == 3 else values[:, :, None]
    image.pixels.foreach_set(rgba.ravel())
    image.filepath_raw = str(OUTPUT / (name + ".png"))
    image.file_format = "PNG"
    image.save()
    bpy.data.images.remove(image)


def generate_surfaces():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    definitions = (
        ("SportsCoating", 2.0, 20261023, 0.00018, 1.15),
        ("NeutralPaving", 4.0, 20261024, 0.00032, 1.5),
    )
    for name, tile_m, seed, height_m, sigma in definitions:
        size = 1024
        rng = np.random.default_rng(seed)
        fine = smooth_noise(rng, size, sigma)
        broad = smooth_noise(rng, size, 18)
        height = height_m * (fine + 0.18 * broad)
        dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / (2 * tile_m / size)
        dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / (2 * tile_m / size)
        normal = np.stack((-dx, -dy, np.ones_like(dx)), axis=-1)
        normal /= np.linalg.norm(normal, axis=-1)[:, :, None]
        save_png(name + "_NormalGL", normal * 0.5 + 0.5)
        save_png(name + "_Roughness", np.clip(0.94 + fine * 0.016 + broad * 0.01, 0.86, 1))
        # Narrow neutral variation preserves the approved blue/red/gray tints.
        save_png(name + "_Color", np.clip(0.90 + fine * 0.012 + broad * 0.006, 0.84, 0.97), color=True)
    manifest = {"source": "original procedural surface maps", "seeded": True,
                "definitions": [{"name": name, "tileM": tile, "seed": seed,
                                 "heightStandardDeviationM": height}
                                for name, tile, seed, height, _ in definitions],
                "sha256": {path.name: hashlib.sha256(path.read_bytes()).hexdigest()
                           for path in sorted(OUTPUT.glob("*.png"))}}
    (OUTPUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    return OUTPUT


if __name__ == "__main__":
    print(generate_surfaces())
