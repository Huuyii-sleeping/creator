"""Inspect and render the candidate CC0 player asset in Blender.

This script is intentionally read-only with respect to the FBX source. It emits
an inspection JSON and a neutral-lighting preview beside the cached source so a
character is only integrated after its rig, geometry and material quality have
been verified.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import bpy
from mathutils import Vector


PROJECT_ROOT = Path(__file__).resolve().parents[2]
ASSET_ROOT = (
    PROJECT_ROOT / ".asset-cache" / "cc0" / "opengameart" / "character_guy_rigged"
)
SOURCE_PATH = ASSET_ROOT / "EmoPreben Man Model 1.fbx"
REPORT_PATH = ASSET_ROOT / "inspection.json"
PREVIEW_PATH = ASSET_ROOT / "preview.png"


def apply_pbr_material(meshes: list[bpy.types.Object]) -> None:
    """Reconnect the sidecar maps that are not referenced by the FBX."""

    material = bpy.data.materials.get("Default") or bpy.data.materials.new("Default")
    material.use_nodes = True
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    shader = nodes.get("Principled BSDF")
    if shader is None:
        raise RuntimeError("Principled BSDF node is unavailable")
    shader.inputs["Roughness"].default_value = 0.72
    for suffix, colorspace, output_name, input_name in (
        ("diffuse", "sRGB", "Color", "Base Color"),
        ("Metallic", "Non-Color", "Color", "Metallic"),
    ):
        image_path = ASSET_ROOT / f"ManTextured_{suffix}.png"
        image = bpy.data.images.load(str(image_path), check_existing=True)
        image.colorspace_settings.name = colorspace
        texture = nodes.new("ShaderNodeTexImage")
        texture.image = image
        links.new(texture.outputs[output_name], shader.inputs[input_name])
    normal_image = bpy.data.images.load(
        str(ASSET_ROOT / "ManTextured_normal.png"), check_existing=True
    )
    normal_image.colorspace_settings.name = "Non-Color"
    normal_texture = nodes.new("ShaderNodeTexImage")
    normal_texture.image = normal_image
    normal_map = nodes.new("ShaderNodeNormalMap")
    normal_map.inputs["Strength"].default_value = 0.75
    links.new(normal_texture.outputs["Color"], normal_map.inputs["Color"])
    links.new(normal_map.outputs["Normal"], shader.inputs["Normal"])
    for mesh in meshes:
        mesh.data.materials.clear()
        mesh.data.materials.append(material)


def reset_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for collection in (bpy.data.meshes, bpy.data.armatures, bpy.data.materials):
        for item in list(collection):
            collection.remove(item)


def world_bounds(objects: list[bpy.types.Object]) -> tuple[Vector, Vector]:
    corners = [object_.matrix_world @ Vector(corner) for object_ in objects for corner in object_.bound_box]
    return (
        Vector((min(v.x for v in corners), min(v.y for v in corners), min(v.z for v in corners))),
        Vector((max(v.x for v in corners), max(v.y for v in corners), max(v.z for v in corners))),
    )


def point_camera(camera: bpy.types.Object, target: Vector) -> None:
    camera.rotation_euler = (target - camera.location).to_track_quat("-Z", "Y").to_euler()


def render_preview(meshes: list[bpy.types.Object], lower: Vector, upper: Vector) -> None:
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x = 900
    scene.render.resolution_y = 1200
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(PREVIEW_PATH)
    scene.render.film_transparent = False
    scene.world.color = (0.025, 0.035, 0.05)

    center = (lower + upper) * 0.5
    height = max(upper.z - lower.z, 0.1)
    extent = max(upper.x - lower.x, upper.y - lower.y, height)

    bpy.ops.object.camera_add(location=center + Vector((extent * 1.15, -extent * 2.4, height * 0.18)))
    camera = bpy.context.object
    camera.data.lens = 68
    camera.data.sensor_width = 36
    point_camera(camera, center + Vector((0, 0, height * 0.02)))
    scene.camera = camera

    for name, location, energy, size in (
        ("Key", center + Vector((-extent * 1.7, -extent * 1.8, height * 1.2)), 1500, extent * 1.8),
        ("Fill", center + Vector((extent * 1.8, -extent * 0.8, height * 0.55)), 800, extent * 2.0),
        ("Rim", center + Vector((0, extent * 1.4, height * 0.9)), 1100, extent * 1.3),
    ):
        bpy.ops.object.light_add(type="AREA", location=location)
        light = bpy.context.object
        light.name = name
        light.data.energy = energy
        light.data.shape = "DISK"
        light.data.size = size
        point_camera(light, center)

    bpy.ops.mesh.primitive_plane_add(size=max(extent * 5.0, 5.0), location=(center.x, center.y, lower.z))
    ground = bpy.context.object
    ground.name = "PreviewGround"
    material = bpy.data.materials.new("PreviewGroundMaterial")
    material.diffuse_color = (0.09, 0.11, 0.13, 1.0)
    ground.data.materials.append(material)

    scene.view_settings.look = "AgX - Medium High Contrast"
    bpy.ops.render.render(write_still=True)


def main() -> None:
    if not SOURCE_PATH.is_file():
        raise FileNotFoundError(SOURCE_PATH)
    reset_scene()
    bpy.ops.import_scene.fbx(filepath=str(SOURCE_PATH), use_anim=True)

    meshes = [object_ for object_ in bpy.context.scene.objects if object_.type == "MESH"]
    armatures = [object_ for object_ in bpy.context.scene.objects if object_.type == "ARMATURE"]
    if not meshes:
        raise RuntimeError("FBX import did not produce a mesh")

    apply_pbr_material(meshes)

    triangles = 0
    for object_ in meshes:
        object_.data.calc_loop_triangles()
        triangles += len(object_.data.loop_triangles)
    lower, upper = world_bounds(meshes)
    actions = [
        {
            "name": action.name,
            "frame_range": [float(action.frame_range[0]), float(action.frame_range[1])],
            "slots": len(getattr(action, "slots", ())),
            "fcurves": len(getattr(action, "fcurves", ())),
        }
        for action in bpy.data.actions
    ]
    report = {
        "source": str(SOURCE_PATH.relative_to(PROJECT_ROOT)),
        "mesh_objects": [object_.name for object_ in meshes],
        "vertices": sum(len(object_.data.vertices) for object_ in meshes),
        "triangles": triangles,
        "materials": [material.name for material in bpy.data.materials],
        "textures": sorted({Path(image.filepath).name for image in bpy.data.images if image.filepath}),
        "dimensions_m": [round(value, 4) for value in (upper - lower)],
        "bounds_m": {
            "minimum": [round(value, 4) for value in lower],
            "maximum": [round(value, 4) for value in upper],
        },
        "armatures": [
            {
                "name": armature.name,
                "bones": [bone.name for bone in armature.data.bones],
            }
            for armature in armatures
        ],
        "actions": actions,
    }
    REPORT_PATH.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2))
    render_preview(meshes, lower, upper)


if __name__ == "__main__":
    main()
