"""Build a Web-ready jacaranda tree from the Poly Haven CC0 source asset.

The source is intentionally kept outside Cocos' assets directory: it contains
millions of triangles and is unsuitable for a browser build.  This script
separates its three material regions, decimates each one independently, and
exports a reusable GLB that the campus scene builder can instance.
"""

from __future__ import annotations

from pathlib import Path

import bpy


PROJECT_ROOT = Path(__file__).resolve().parents[2]
SOURCE_PATH = (
    PROJECT_ROOT
    / ".asset-cache"
    / "cc0"
    / "polyhaven"
    / "jacaranda_tree"
    / "jacaranda_tree_1k.gltf"
)
OUTPUT_PATH = (
    PROJECT_ROOT
    / ".asset-cache"
    / "cc0"
    / "polyhaven"
    / "jacaranda_tree"
    / "JacarandaTreeOptimized.glb"
)

# The source mesh is photogrammetry-dense.  These material-specific ratios
# retain the silhouette and leaf volume while keeping eight visible trees
# practical in a desktop Web build.
DECIMATE_RATIOS = {
    "jacaranda_tree_branches": 0.020,
    "jacaranda_tree_trunk": 0.085,
    # Foliage needs substantially more geometry than bark: lower values leave
    # isolated triangles and destroy the photographed leaf silhouette.
    "jacaranda_tree_leaves": 0.035,
}


def reset_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for collection in (
        bpy.data.meshes,
        bpy.data.curves,
        bpy.data.materials,
        bpy.data.images,
    ):
        for item in list(collection):
            collection.remove(item)


def source_mesh() -> bpy.types.Object:
    if not SOURCE_PATH.is_file():
        raise FileNotFoundError(f"Missing Poly Haven source model: {SOURCE_PATH}")
    bpy.ops.import_scene.gltf(filepath=str(SOURCE_PATH))
    meshes = [object_ for object_ in bpy.context.scene.objects if object_.type == "MESH"]
    if len(meshes) != 1:
        names = ", ".join(object_.name for object_ in meshes)
        raise RuntimeError(f"Expected one source mesh, found: {names}")
    return meshes[0]


def split_by_material(object_: bpy.types.Object) -> list[bpy.types.Object]:
    bpy.ops.object.select_all(action="DESELECT")
    object_.select_set(True)
    bpy.context.view_layer.objects.active = object_
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.separate(type="MATERIAL")
    bpy.ops.object.mode_set(mode="OBJECT")
    return [object_ for object_ in bpy.context.selected_objects if object_.type == "MESH"]


def used_material(object_: bpy.types.Object) -> bpy.types.Material:
    used_indices = {polygon.material_index for polygon in object_.data.polygons}
    if len(used_indices) != 1:
        raise RuntimeError(f"{object_.name} still contains multiple material regions")
    material = object_.data.materials[next(iter(used_indices))]
    if material is None:
        raise RuntimeError(f"{object_.name} has no material")
    return material


def decimate(object_: bpy.types.Object, ratio: float) -> tuple[int, int]:
    before = len(object_.data.polygons)
    modifier = object_.modifiers.new("Web silhouette reduction", "DECIMATE")
    modifier.decimate_type = "COLLAPSE"
    modifier.ratio = ratio
    modifier.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = object_
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    return before, len(object_.data.polygons)


def normalize_tree(objects: list[bpy.types.Object]) -> None:
    minimum_x = min(object_.bound_box[index][0] for object_ in objects for index in range(8))
    maximum_x = max(object_.bound_box[index][0] for object_ in objects for index in range(8))
    minimum_y = min(object_.bound_box[index][1] for object_ in objects for index in range(8))
    maximum_y = max(object_.bound_box[index][1] for object_ in objects for index in range(8))
    minimum_z = min(object_.bound_box[index][2] for object_ in objects for index in range(8))
    offset_x = -(minimum_x + maximum_x) / 2
    offset_y = -(minimum_y + maximum_y) / 2

    for object_ in objects:
        object_.location.x += offset_x
        object_.location.y += offset_y
        object_.location.z -= minimum_z
        object_.data.name = f"{object_.name}Mesh"


def export_tree(objects: list[bpy.types.Object]) -> None:
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for object_ in objects:
        object_.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(
        filepath=str(OUTPUT_PATH),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_cameras=False,
        export_lights=False,
        export_texcoords=True,
        export_normals=True,
        export_tangents=True,
        export_materials="EXPORT",
        export_yup=True,
    )


def main() -> None:
    reset_scene()
    objects = split_by_material(source_mesh())
    total_before = 0
    total_after = 0
    for object_ in objects:
        material = used_material(object_)
        ratio = DECIMATE_RATIOS.get(material.name)
        if ratio is None:
            raise RuntimeError(f"Missing decimation ratio for {material.name}")
        object_.name = material.name.removeprefix("jacaranda_tree_").title()
        before, after = decimate(object_, ratio)
        total_before += before
        total_after += after
        print(f"{material.name}: {before:,} -> {after:,} triangles")

    normalize_tree(objects)
    export_tree(objects)
    print(f"Total: {total_before:,} -> {total_after:,} triangles")
    print(f"Exported {OUTPUT_PATH} ({OUTPUT_PATH.stat().st_size / 1024 / 1024:.2f} MiB)")


if __name__ == "__main__":
    main()
