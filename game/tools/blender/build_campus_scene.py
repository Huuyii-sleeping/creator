"""Build the campus court from the technical document v4 layout with Blender.

The exported GLB is visual-only. Cocos keeps a separate, simplified collision
world so the higher-detail art never becomes part of the physics simulation.
Coordinates in helpers use Cocos' X/Y/Z convention (Y up).
"""

from __future__ import annotations

import json
import hashlib
import math
import os
import subprocess
import struct
import sys
from pathlib import Path
from typing import Iterable, Sequence

import bpy
from mathutils import Matrix, Vector
sys.path.insert(0, str(Path(__file__).resolve().parent))
from generate_surface_maps import generate_surfaces


PROJECT_ROOT = Path(__file__).resolve().parents[2]
TEXTURE_ROOT = PROJECT_ROOT / ".asset-cache" / "cc0" / "textures"
OUTPUT_PATH = (
    PROJECT_ROOT / "assets" / "resources" / "models" / "CampusCourtVisual.glb"
)
OPEN_GAME_ART_BASKETBALL_ROOT = (
    PROJECT_ROOT / ".asset-cache" / "cc-by" / "opengameart" / "basketball_pack"
)
OPEN_GAME_ART_BASKETBALL_BLEND = OPEN_GAME_ART_BASKETBALL_ROOT / "basketball.blend"
OPEN_GAME_ART_BASKETBALL_TEXTURE = OPEN_GAME_ART_BASKETBALL_ROOT / "t.basketball.png"

# Read the exact JSON literal used by Cocos, so build and runtime cannot drift.
_dimensions_source = (PROJECT_ROOT / "assets/scripts/world/PhysicalDimensions.ts").read_text()
DIMENSIONS = json.loads(_dimensions_source.split("export const PHYSICAL_DIMENSIONS = ", 1)[1].rsplit(" as const;", 1)[0])

TEXTURED_MATERIAL_TINTS: dict[str, tuple[float, float, float, float]] = {}
TEXTURED_ROUGHNESS_FACTORS: dict[str, float] = {}

# Cocos is the source of court/entrance placements. Export them before each
# visual build instead of maintaining a separate set of Blender coordinates.
_layout_export = subprocess.run(
    [os.environ.get("COURT_NODE_BINARY", "node"), "--experimental-strip-types", str(PROJECT_ROOT / "tools/export_court_layout.mts")],
    capture_output=True, text=True, check=True,
)
LAYOUT = json.loads(_layout_export.stdout)
PLAYING_WEST = LAYOUT["playingBounds"]["west"]
PLAYING_EAST = LAYOUT["playingBounds"]["east"]
PLAYING_NORTH = LAYOUT["playingBounds"]["north"]
PLAYING_SOUTH = LAYOUT["playingBounds"]["south"]
OUTER_WEST = LAYOUT["outerBounds"]["west"]
OUTER_EAST = LAYOUT["outerBounds"]["east"]
OUTER_NORTH = LAYOUT["outerBounds"]["north"]
OUTER_SOUTH = LAYOUT["outerBounds"]["south"]


def cocos_point(x: float, y: float, z: float) -> Vector:
    """Convert Cocos coordinates to Blender coordinates before glTF export."""

    return Vector((x, -z, y))


def require_file(name: str) -> Path:
    path = TEXTURE_ROOT / name
    if not path.is_file():
        raise FileNotFoundError(f"Missing source texture: {path}")
    return path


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


def set_input(shader: bpy.types.ShaderNodeBsdfPrincipled, name: str, value) -> None:
    socket = shader.inputs.get(name)
    if socket is not None:
        socket.default_value = value


def add_image_node(
    nodes: bpy.types.Nodes,
    path: Path,
    *,
    non_color: bool,
) -> bpy.types.ShaderNodeTexImage:
    image = bpy.data.images.get(path.name) or bpy.data.images.load(str(path))
    if non_color:
        image.colorspace_settings.name = "Non-Color"
    node = nodes.new("ShaderNodeTexImage")
    node.image = image
    node.extension = "REPEAT"
    return node


def make_material(
    name: str,
    color: tuple[float, float, float, float],
    *,
    metallic: float = 0.0,
    roughness: float = 0.75,
    color_texture: Path | None = None,
    normal_texture: Path | None = None,
    roughness_texture: Path | None = None,
    normal_strength: float = 0.6,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    material.diffuse_color = color
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    shader = nodes.get("Principled BSDF")
    if shader is None:
        raise RuntimeError("Blender Principled BSDF node is unavailable")

    set_input(shader, "Base Color", color)
    set_input(shader, "Metallic", metallic)
    set_input(shader, "Roughness", roughness)
    set_input(shader, "Alpha", color[3])

    if color_texture:
        color_node = add_image_node(nodes, color_texture, non_color=False)
        links.new(color_node.outputs["Color"], shader.inputs["Base Color"])
        TEXTURED_MATERIAL_TINTS[name] = color

    if roughness_texture:
        roughness_node = add_image_node(nodes, roughness_texture, non_color=True)
        links.new(roughness_node.outputs["Color"], shader.inputs["Roughness"])
        TEXTURED_ROUGHNESS_FACTORS[name] = roughness

    if normal_texture:
        normal_node = add_image_node(nodes, normal_texture, non_color=True)
        normal_map = nodes.new("ShaderNodeNormalMap")
        normal_map.inputs["Strength"].default_value = normal_strength
        links.new(normal_node.outputs["Color"], normal_map.inputs["Color"])
        links.new(normal_map.outputs["Normal"], shader.inputs["Normal"])

    if emission_strength > 0:
        if shader.inputs.get("Emission Color") is not None:
            set_input(shader, "Emission Color", color)
        else:
            set_input(shader, "Emission", color)
        set_input(shader, "Emission Strength", emission_strength)

    if color[3] < 0.999:
        if hasattr(material, "surface_render_method"):
            material.surface_render_method = "DITHERED"
        elif hasattr(material, "blend_method"):
            material.blend_method = "BLEND"
        material.use_transparency_overlap = False

    return material


def scale_uv(object_: bpy.types.Object, scale_u: float, scale_v: float) -> None:
    if object_.type != "MESH" or not object_.data.uv_layers:
        return
    for loop in object_.data.uv_layers.active.data:
        loop.uv.x *= scale_u
        loop.uv.y *= scale_v


def parent_to_root(object_: bpy.types.Object, root: bpy.types.Object) -> None:
    object_.parent = root


def remove_imported_sources(imported: Sequence[bpy.types.Object]) -> None:
    for object_ in imported:
        if object_.name in bpy.data.objects:
            bpy.data.objects.remove(object_, do_unlink=True)


def load_basketball_source(material: bpy.types.Material) -> bpy.types.Object:
    if not OPEN_GAME_ART_BASKETBALL_BLEND.is_file():
        raise FileNotFoundError(
            f"Missing CC-BY basketball source: {OPEN_GAME_ART_BASKETBALL_BLEND}"
        )
    with bpy.data.libraries.load(str(OPEN_GAME_ART_BASKETBALL_BLEND)) as (
        data_from,
        data_to,
    ):
        if "Sphere" not in data_from.meshes:
            raise RuntimeError("OpenGameArt basketball source no longer contains Sphere")
        data_to.meshes = ["Sphere"]
    mesh = data_to.meshes[0]
    source = bpy.data.objects.new("OpenGameArtBasketball", mesh)
    bpy.context.collection.objects.link(source)
    # Upstream mesh units are not metres. Normalize its measured diameter.
    extent = max(max(vertex.co[i] for vertex in mesh.vertices) - min(vertex.co[i] for vertex in mesh.vertices) for i in range(3))
    factor = (DIMENSIONS["ballCircumferenceM"] / math.pi) / extent
    source.scale = (factor, factor, factor)
    source.data.materials.clear()
    source.data.materials.append(material)
    bpy.context.view_layer.update()
    return source


def source_ground_anchor(sources: Sequence[bpy.types.Object]) -> Vector:
    points = [
        source.matrix_world @ Vector(corner)
        for source in sources
        for corner in source.bound_box
    ]
    minimum = Vector(tuple(min(point[index] for point in points) for index in range(3)))
    maximum = Vector(tuple(max(point[index] for point in points) for index in range(3)))
    return Vector(
        (
            (minimum.x + maximum.x) / 2,
            (minimum.y + maximum.y) / 2,
            minimum.z,
        )
    )


def instantiate_asset_group(
    root: bpy.types.Object,
    name: str,
    sources: Sequence[bpy.types.Object],
    position: tuple[float, float, float],
    *,
    yaw_degrees: float = 0.0,
    scale: tuple[float, float, float] = (1.0, 1.0, 1.0),
    shared_data: bool = True,
) -> list[bpy.types.Object]:
    anchor = source_ground_anchor(sources)
    target = Matrix.Translation(cocos_point(*position))
    rotation = Matrix.Rotation(math.radians(yaw_degrees), 4, "Z")
    scaling = Matrix.Diagonal((*scale, 1.0))
    transform = target @ rotation @ scaling @ Matrix.Translation(-anchor)
    instances: list[bpy.types.Object] = []
    for index, source in enumerate(sources, start=1):
        instance = source.copy()
        instance.data = source.data if shared_data else source.data.copy()
        instance.name = name if len(sources) == 1 else f"{name}_{index}_{source.name}"
        if shared_data:
            instance["preserve_instance"] = True
        bpy.context.collection.objects.link(instance)
        instance.parent = root
        instance.matrix_world = transform @ source.matrix_world
        instances.append(instance)
    return instances


def add_box(
    root: bpy.types.Object,
    name: str,
    position: tuple[float, float, float],
    dimensions: tuple[float, float, float],
    material: bpy.types.Material,
    *,
    bevel: float = 0.03,
    uv_scale: tuple[float, float] = (1.0, 1.0),
    yaw_degrees: float = 0.0,
) -> bpy.types.Object:
    x, y, z = position
    width, height, depth = dimensions
    bpy.ops.mesh.primitive_cube_add(location=cocos_point(x, y, z))
    object_ = bpy.context.object
    object_.name = name
    object_.dimensions = (width, depth, height)
    object_.rotation_euler.z = math.radians(yaw_degrees)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    scale_uv(object_, uv_scale[0], uv_scale[1])
    object_.data.materials.append(material)
    if bevel > 0:
        modifier = object_.modifiers.new("Edge highlights", "BEVEL")
        modifier.width = min(bevel, min(dimensions) * 0.2)
        modifier.segments = 2
        bpy.context.view_layer.objects.active = object_
        bpy.ops.object.modifier_apply(modifier=modifier.name)
    tile_m = material.get("surfaceTileM")
    if tile_m:
        # Use world-space metres rather than each primitive's default UV box.
        # Blue coating, red paint and white paint therefore have equal grains.
        for polygon in object_.data.polygons:
            axis = max(range(3), key=lambda i: abs(polygon.normal[i]))
            axes = (0, 1) if axis == 2 else (0, 2) if axis == 1 else (1, 2)
            for loop_index in polygon.loop_indices:
                point = object_.matrix_world @ object_.data.vertices[object_.data.loops[loop_index].vertex_index].co
                object_.data.uv_layers.active.data[loop_index].uv = (point[axes[0]] / tile_m, point[axes[1]] / tile_m)
    parent_to_root(object_, root)
    return object_


def add_cylinder(
    root: bpy.types.Object,
    name: str,
    position: tuple[float, float, float],
    radius: float,
    height: float,
    material: bpy.types.Material,
    *,
    vertices: int = 16,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=vertices,
        radius=radius,
        depth=height,
        location=cocos_point(*position),
    )
    object_ = bpy.context.object
    object_.name = name
    object_.data.materials.append(material)
    bevel = object_.modifiers.new("Soft metal edges", "BEVEL")
    bevel.width = min(radius * 0.12, 0.025)
    bevel.segments = 2
    bpy.context.view_layer.objects.active = object_
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    parent_to_root(object_, root)
    return object_


def add_torus(
    root: bpy.types.Object,
    name: str,
    position: tuple[float, float, float],
    major_radius: float,
    minor_radius: float,
    material: bpy.types.Material,
    *,
    rotate_x_degrees: float = 0.0,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_radius,
        minor_radius=minor_radius,
        major_segments=32,
        minor_segments=8,
        location=cocos_point(*position),
        rotation=(math.radians(rotate_x_degrees), 0.0, 0.0),
    )
    object_ = bpy.context.object
    object_.name = name
    object_.data.materials.append(material)
    parent_to_root(object_, root)
    return object_


def add_ring_segment(
    root: bpy.types.Object,
    name: str,
    center_x: float,
    center_z: float,
    y: float,
    radius: float,
    width: float,
    material: bpy.types.Material,
    *,
    start_degrees: float = 0.0,
    end_degrees: float = 360.0,
    segments: int = 48,
) -> bpy.types.Object:
    start = math.radians(start_degrees)
    end = math.radians(end_degrees)
    closed = abs((end_degrees - start_degrees) - 360.0) < 0.001
    step_count = segments if closed else segments + 1
    vertices: list[Vector] = []
    faces: list[tuple[int, int, int, int]] = []
    for index in range(step_count):
        denominator = segments if segments > 0 else 1
        angle = start + (end - start) * index / denominator
        cos_angle = math.cos(angle)
        sin_angle = math.sin(angle)
        for ring_radius in (radius - width / 2, radius + width / 2):
            vertices.append(
                cocos_point(
                    center_x + cos_angle * ring_radius,
                    y,
                    center_z + sin_angle * ring_radius,
                )
            )
    face_count = segments if closed else segments
    for index in range(face_count):
        next_index = (index + 1) % step_count
        faces.append((index * 2, next_index * 2, next_index * 2 + 1, index * 2 + 1))
    mesh = bpy.data.meshes.new(f"{name}Mesh")
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(material)
    tile_m = material.get("surfaceTileM")
    if tile_m:
        uv = mesh.uv_layers.new(name="UVMap")
        for loop in mesh.loops:
            point = mesh.vertices[loop.vertex_index].co
            uv.data[loop.index].uv = (point.x / tile_m, point.y / tile_m)
    object_ = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(object_)
    parent_to_root(object_, root)
    return object_


def add_combined_tubes(
    root: bpy.types.Object,
    name: str,
    segments: Iterable[tuple[Vector, Vector]],
    radius: float,
    material: bpy.types.Material,
    *,
    sides: int = 6,
) -> bpy.types.Object:
    vertices: list[Vector] = []
    faces: list[tuple[int, int, int, int]] = []
    for start, end in segments:
        direction = end - start
        if direction.length < 1e-5:
            continue
        direction.normalize()
        reference = Vector((0.0, 0.0, 1.0))
        if abs(direction.dot(reference)) > 0.92:
            reference = Vector((1.0, 0.0, 0.0))
        axis_a = direction.cross(reference).normalized()
        axis_b = direction.cross(axis_a).normalized()
        base_index = len(vertices)
        for point in (start, end):
            for side in range(sides):
                angle = math.tau * side / sides
                offset = axis_a * math.cos(angle) * radius + axis_b * math.sin(angle) * radius
                vertices.append(point + offset)
        for side in range(sides):
            next_side = (side + 1) % sides
            faces.append(
                (
                    base_index + side,
                    base_index + next_side,
                    base_index + sides + next_side,
                    base_index + sides + side,
                )
            )
    mesh = bpy.data.meshes.new(f"{name}Mesh")
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(material)
    object_ = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(object_)
    parent_to_root(object_, root)
    return object_


def line_segment(
    start: tuple[float, float, float], end: tuple[float, float, float]
) -> tuple[Vector, Vector]:
    return cocos_point(*start), cocos_point(*end)


def build_ground(root: bpy.types.Object, materials: dict[str, bpy.types.Material]) -> None:
    exterior = LAYOUT["traversableBounds"]
    add_box(root, "NeutralExterior", ((exterior["west"] + exterior["east"]) / 2, -0.24, (exterior["north"] + exterior["south"]) / 2), (exterior["east"] - exterior["west"], 0.16, exterior["south"] - exterior["north"]), materials["paving"], bevel=0)
    add_box(root, "OuterPaving", ((OUTER_WEST + OUTER_EAST) / 2, -0.08, (OUTER_NORTH + OUTER_SOUTH) / 2), (OUTER_EAST - OUTER_WEST, 0.16, OUTER_SOUTH - OUTER_NORTH), materials["paving"], bevel=0)
    floor = DIMENSIONS["courtSurfaceYM"]
    # Every full court remains complete, with approximately 2 m gaps in X/Z.
    for court in LAYOUT["fullCourts"]:
        width = court["eastX"] - court["westX"]
        depth = court["southZ"] - court["northZ"]
        add_box(root, f"CourtSurface_{court['id']}", (court["centerX"], floor / 2, court["centerZ"]), (width, floor, depth), materials["court_blue"], bevel=0, uv_scale=(width / 4, depth / 4))
        for x in (court["westX"], court["centerX"], court["eastX"]):
            add_box(root, f"CourtLine_GridX_{court['id']}_{x}", (x, 0.084, court["centerZ"]), (0.075, 0.012, depth), materials["line"], bevel=0)
        for z in (court["northZ"], court["southZ"]):
            add_box(root, f"CourtLine_GridZ_{court['id']}_{z}", (court["centerX"], 0.084, z), (width, 0.012, 0.075), materials["line"], bevel=0)
        build_court_markings(root, court["centerX"], court["centerZ"], materials)
    for index, gap in enumerate(LAYOUT["courtGaps"], start=1):
        add_box(root, f"CourtGapGround_{index}", ((gap["west"] + gap["east"]) / 2, floor / 2, (gap["north"] + gap["south"]) / 2), (gap["east"] - gap["west"], floor, gap["south"] - gap["north"]), materials["paving"], bevel=0)


def build_court_markings(
    root: bpy.types.Object,
    center_x: float,
    center_z: float,
    materials: dict[str, bpy.types.Material],
) -> None:
    half_length = LAYOUT["config"]["fullCourtLengthM"]["value"] / 2
    west = center_x - half_length
    east = center_x + half_length
    line_y = 0.084
    line_height = 0.012
    line_width = 0.075
    white = materials["line"]

    add_ring_segment(
        root,
        f"CenterCircle_{center_x}_{center_z}",
        center_x,
        center_z,
        line_y + 0.008,
        1.8,
        line_width,
        white,
        segments=48,
    )

    for direction, baseline in ((1.0, west), (-1.0, east)):
        key_center_x = baseline + direction * 3.5
        free_throw_x = baseline + direction * 5.8
        add_box(
            root,
            f"PaintedKey_{center_x}_{center_z}_{direction}",
            (key_center_x, 0.074, center_z),
            (4.6, 0.018, 4.9),
            materials["key"],
            bevel=0.008,
            uv_scale=(1.5, 1.5),
        )
        add_box(root, f"KeySide_{center_x}_{center_z}_{direction}_Baseline", (baseline + direction * 1.2, line_y + 0.012, center_z), (line_width, line_height, 4.9), white, bevel=0)
        for side_z in (center_z - 2.45, center_z + 2.45):
            add_box(
                root,
                f"KeySide_{center_x}_{center_z}_{direction}_{side_z}",
                (key_center_x, line_y + 0.012, side_z),
                (4.6, line_height, line_width),
                white,
                bevel=0.004,
            )
        add_box(
            root,
            f"FreeThrowLine_{center_x}_{center_z}_{direction}",
            (free_throw_x, line_y + 0.012, center_z),
            (line_width, line_height, 4.9),
            white,
            bevel=0.004,
        )
        add_ring_segment(
            root,
            f"FreeThrowCircle_{center_x}_{center_z}_{direction}",
            free_throw_x,
            center_z,
            line_y + 0.018,
            1.8,
            line_width,
            white,
            segments=40,
        )

        rim_x = baseline + direction * 1.88
        corner_x = rim_x + direction * 6.75 * math.cos(math.radians(78))
        for side in (-1.0, 1.0):
            corner_z = center_z + side * 6.75 * math.sin(math.radians(78))
            add_box(root, f"ThreePointCorner_{center_x}_{center_z}_{direction}_{side}", ((baseline + corner_x) / 2, line_y + 0.016, corner_z), (abs(corner_x - baseline), line_height, line_width), white, bevel=0)
        if direction > 0:
            arc_start, arc_end = -78.0, 78.0
        else:
            arc_start, arc_end = 102.0, 258.0
        add_ring_segment(
            root,
            f"ThreePointArc_{center_x}_{center_z}_{direction}",
            rim_x,
            center_z,
            line_y + 0.016,
            6.75,
            line_width,
            white,
            start_degrees=arc_start,
            end_degrees=arc_end,
            segments=40,
        )


def build_hoop(
    root: bpy.types.Object,
    name: str,
    hoop_x: float,
    hoop_z: float,
    inward: float,
    support: dict,
    materials: dict[str, bpy.types.Material],
) -> None:
    d = DIMENSIONS
    floor = d["courtSurfaceYM"]
    spec = LAYOUT["hoopSupportSpec"]
    base_x = support["baseX"]
    post_x = support["postX"]
    base_floor = floor if support["groundPlane"] == "court-gap" else 0.0
    board_x = hoop_x
    board_bottom = floor + d["backboardBottomHeightM"]
    board_center = board_bottom + d["backboardHeightM"] / 2
    board_top = board_bottom + d["backboardHeightM"]
    board_face = board_x + inward * d["backboardThicknessM"] / 2
    ring_top = floor + d["ringTopHeightM"]
    tube_radius = d["ringTubeDiameterM"] / 2
    ring_radius = d["ringInsideDiameterM"] / 2 + tube_radius
    rim_x = board_face + inward * (d["ringInsideToBoardM"] + d["ringInsideDiameterM"] / 2)
    ring_center_y = ring_top - tube_radius
    add_box(root, f"{name}_Base", (base_x, base_floor + spec["baseHeightM"] / 2, hoop_z), (spec["baseLengthM"], spec["baseHeightM"], spec["baseWidthM"]), materials["metal_green"], bevel=0.025)
    add_box(root, f"{name}_BaseCover", (base_x, base_floor + spec["baseHeightM"] - 0.00125, hoop_z), (spec["baseLengthM"] - 0.05, 0.0025, spec["baseWidthM"] - 0.05), materials["metal_green"], bevel=0)
    post_bottom = base_floor + spec["baseHeightM"]
    frame = spec["frameWidthM"]
    add_box(root, f"{name}_Post", (post_x, (post_bottom + board_center) / 2, hoop_z), (frame, board_center - post_bottom, frame), materials["metal_green"], bevel=0.012)
    add_box(root, f"{name}_Arm", ((post_x + board_x) / 2, board_center, hoop_z), (abs(board_x - post_x), frame, frame), materials["metal_green"], bevel=0.01)
    for side in (-1, 1):
        start = (support["rearX"] + inward * 0.1, post_bottom, hoop_z + side * 0.35)
        end = (post_x, board_center - frame, hoop_z + side * frame / 2)
        direction = cocos_point(*end) - cocos_point(*start)
        brace = add_box(root, f"{name}_RearBrace_{side}", tuple((a + b) / 2 for a, b in zip(start, end)), (spec["braceWidthM"], direction.length, spec["braceDepthM"]), materials["metal_green"], bevel=0.003)
        brace.rotation_mode = "QUATERNION"
        brace.rotation_quaternion = direction.to_track_quat("Z", "Y")
    add_box(root, f"{name}_Board", (board_x, board_center, hoop_z), (d["backboardThicknessM"], d["backboardHeightM"], d["backboardWidthM"]), materials["glass"], bevel=0)
    half_w = d["backboardWidthM"] / 2
    line = d["boardLineWidthM"]
    for suffix, position, dimensions in (
        ("Top", (board_face, board_top - line / 2, hoop_z), (0.008, line, d["backboardWidthM"])),
        ("Bottom", (board_face, board_bottom + line / 2, hoop_z), (0.008, line, d["backboardWidthM"])),
        ("Left", (board_face, board_center, hoop_z - half_w + line / 2), (0.008, d["backboardHeightM"], line)),
        ("Right", (board_face, board_center, hoop_z + half_w - line / 2), (0.008, d["backboardHeightM"], line)),
    ):
        add_box(root, f"{name}_BoardFrame{suffix}", position, dimensions, materials["line"], bevel=0)
    target_bottom = ring_top - line
    target_top = target_bottom + d["boardTargetHeightM"]
    target_center = (target_bottom + target_top) / 2
    target_half = d["boardTargetWidthM"] / 2
    for suffix, position, dimensions in (
        ("Top", (board_face + inward * 0.002, target_top - line / 2, hoop_z), (0.008, line, d["boardTargetWidthM"])),
        ("Bottom", (board_face + inward * 0.002, ring_top - line / 2, hoop_z), (0.008, line, d["boardTargetWidthM"])),
        ("Left", (board_face + inward * 0.002, target_center, hoop_z - target_half + line / 2), (0.008, d["boardTargetHeightM"], line)),
        ("Right", (board_face + inward * 0.002, target_center, hoop_z + target_half - line / 2), (0.008, d["boardTargetHeightM"], line)),
    ):
        add_box(root, f"{name}_Target{suffix}", position, dimensions, materials["line"], bevel=0)
    add_box(root, f"{name}_RimMount", ((board_face + rim_x - inward * ring_radius) / 2, ring_center_y, hoop_z), (d["ringInsideToBoardM"] - tube_radius, 0.035, 0.08), materials["orange"], bevel=0.004)
    add_torus(root, f"{name}_Rim", (rim_x, ring_center_y, hoop_z), ring_radius, tube_radius, materials["orange"])
    net_segments = []
    net_top = ring_top - d["ringTubeDiameterM"]
    for index in range(12):
        angle = math.tau * index / 12
        next_angle = math.tau * ((index + 1) % 12) / 12
        top = (rim_x + math.cos(angle) * d["ringInsideDiameterM"] / 2, net_top, hoop_z + math.sin(angle) * d["ringInsideDiameterM"] / 2)
        middle = (rim_x + math.cos(next_angle) * 0.17, net_top - d["netLengthM"] / 2, hoop_z + math.sin(next_angle) * 0.17)
        bottom = (rim_x + math.cos(angle) * 0.125, net_top - d["netLengthM"], hoop_z + math.sin(angle) * 0.125)
        net_segments.extend((line_segment(top, middle), line_segment(middle, bottom)))
    add_combined_tubes(root, f"{name}_Net", net_segments, 0.003, materials["net"], sides=4)


def build_hoops(root: bpy.types.Object, materials: dict[str, bpy.types.Material]) -> None:
    for hoop in LAYOUT["hoops"]:
        _, row, column = hoop["courtId"].split("-")
        side = "West" if hoop["inwardX"] > 0 else "East"
        support = next(s for s in LAYOUT["hoopSupports"] if s["hoopId"] == hoop["id"])
        build_hoop(root, f"Hoop_{row}_{column}_{side}", hoop["x"], hoop["z"], hoop["inwardX"], support, materials)


def clipped_diagonal_segments(
    axis: str,
    center_x: float,
    center_z: float,
    length: float,
    height: float,
    spacing: float,
) -> list[tuple[Vector, Vector]]:
    result: list[tuple[Vector, Vector]] = []
    half = length / 2
    start_offset = -half - height
    end_offset = half + height
    offset = start_offset
    while offset <= end_offset + 1e-6:
        for slope in (1.0, -1.0):
            if slope > 0:
                y0 = max(0.18, -half - offset)
                y1 = min(height - 0.18, half - offset)
                u0 = offset + y0
                u1 = offset + y1
            else:
                y0 = max(0.18, offset - half)
                y1 = min(height - 0.18, offset + half)
                u0 = offset - y0
                u1 = offset - y1
            if y1 - y0 > 0.08:
                if axis == "x":
                    start = cocos_point(center_x + u0, y0, center_z)
                    end = cocos_point(center_x + u1, y1, center_z)
                else:
                    start = cocos_point(center_x, y0, center_z + u0)
                    end = cocos_point(center_x, y1, center_z + u1)
                result.append((start, end))
        offset += spacing
    return result


def build_fence_panel(
    root: bpy.types.Object,
    name: str,
    axis: str,
    center_x: float,
    center_z: float,
    length: float,
    height: float,
    materials: dict[str, bpy.types.Material],
) -> None:
    post_count = max(2, math.ceil(length / 3.0) + 1)
    for index in range(post_count):
        offset = -length / 2 + length * index / max(post_count - 1, 1)
        x = center_x + offset if axis == "x" else center_x
        z = center_z if axis == "x" else center_z + offset
        add_cylinder(root, f"{name}_Post_{index + 1}", (x, height / 2, z), 0.065, height, materials["metal_green"], vertices=12)
    for index, y in enumerate((0.22, height / 2, height - 0.14), start=1):
        dimensions = (length, 0.075, 0.075) if axis == "x" else (0.075, 0.075, length)
        add_box(root, f"{name}_Rail_{index}", (center_x, y, center_z), dimensions, materials["metal_green"], bevel=0.025)
    wire_segments = clipped_diagonal_segments(axis, center_x, center_z, length, height, 0.28)
    add_combined_tubes(root, f"{name}_ChainLink", wire_segments, 0.006, materials["fence_wire"], sides=4)


def build_gate_leaf(root: bpy.types.Object, name: str, hinge_z: float, materials: dict[str, bpy.types.Material]) -> None:
    # A rectangular swing leaf, fixed at its outer post and open 90 degrees east.
    length, height = LAYOUT["config"]["eastGateWidthM"]["value"] / 2, 2.9
    center_x = OUTER_EAST + length / 2
    bottom, top = 0.32, height
    for suffix, x in (("HingeEdge", OUTER_EAST), ("FreeEdge", OUTER_EAST + length)):
        add_box(root, f"{name}_{suffix}", (x, (bottom + top) / 2, hinge_z), (0.08, top - bottom, 0.08), materials["metal_green"], bevel=0.015)
    for suffix, y in (("Top", top), ("Bottom", bottom)):
        add_box(root, f"{name}_{suffix}", (center_x, y, hinge_z), (length, 0.08, 0.08), materials["metal_green"], bevel=0.015)
    wires = []
    for i in range(1, 25):
        x = OUTER_EAST + length * i / 25
        wires.append(line_segment((x, bottom, hinge_z), (x, top, hinge_z)))
    for i in range(1, 22):
        y = bottom + (top - bottom) * i / 22
        wires.append(line_segment((OUTER_EAST, y, hinge_z), (OUTER_EAST + length, y, hinge_z)))
    add_combined_tubes(root, f"{name}_RectangularMesh", wires, 0.006, materials["fence_wire"], sides=4)
    for y in (0.65, 2.5):
        add_cylinder(root, f"{name}_Hinge_{y}", (OUTER_EAST, y, hinge_z), 0.10, 0.18, materials["metal_dark"], vertices=12)
    wheel_x = OUTER_EAST + length - 0.1
    add_box(root, f"{name}_CasterFork", (wheel_x, 0.29, hinge_z), (0.12, 0.15, 0.08), materials["metal_dark"], bevel=0.012)
    wheel = add_cylinder(root, f"{name}_CasterWheel", (wheel_x, 0.16, hinge_z), 0.16, 0.10, materials["metal_dark"], vertices=20)
    wheel.rotation_euler.x = math.pi / 2


def build_fences(root: bpy.types.Object, materials: dict[str, bpy.types.Material]) -> None:
    for segment in LAYOUT["fences"]:
        side = segment["side"]
        name = "NorthFence" if side == "north" else "SouthFence" if side == "south" else "EastFence" if side == "east" else "WestFenceLong" if segment["length"] > 1 else "WestFenceCorner"
        build_fence_panel(root, name, segment["axis"], segment["centerX"], segment["centerZ"], segment["length"], segment["height"], materials)
    west_entrance = next(entry for entry in LAYOUT["entrances"] if entry["side"] == "west")
    for index, z in enumerate((west_entrance["min"], west_entrance["max"]), start=1):
        add_cylinder(root, f"SouthwestFramePost_{index}", (OUTER_WEST, 1.675, z), 0.08, 3.35, materials["metal_green"], vertices=16)
    for index, leaf in enumerate(LAYOUT["gateLeaves"]):
        name = "EastGateNorthLeaf" if index == 0 else "EastGateSouthLeaf"
        z = leaf["hingeZ"]
        add_cylinder(root, f"{name}_FixedPost", (OUTER_EAST, 1.6, z), 0.10, 3.2, materials["metal_green"], vertices=16)
        build_gate_leaf(root, name, z, materials)


def build_cabinet(root: bpy.types.Object, materials: dict[str, bpy.types.Material]) -> None:
    # North strip near the east, long side east-west; shape and size provisional.
    cabinet_x, cabinet_z = LAYOUT["cabinet"]["x"], LAYOUT["cabinet"]["z"]
    add_box(root, "BallCabinet_Back", (cabinet_x, 0.85, cabinet_z), (6.0, 1.7, 0.9), materials["cabinet"], bevel=0.04)
    for index, y in enumerate((0.35, 0.9, 1.45), start=1):
        add_box(root, f"BallCabinet_Shelf_{index}", (cabinet_x, y, cabinet_z + 0.5), (5.8, 0.08, 0.16), materials["metal_dark"], bevel=0.015)
    source = load_basketball_source(materials["basketball"])
    for index in range(8):
        instantiate_asset_group(root, f"DisplayBall_{index + 1}", [source], (cabinet_x - 2.45 + index * 0.7, 0.95, cabinet_z + 0.63), yaw_degrees=index * 47.0)
    remove_imported_sources((source,))


def build_materials() -> dict[str, bpy.types.Material]:
    surfaces = generate_surfaces()
    def maps(name, strength):
        return dict(color_texture=surfaces / (name + "_Color.png"),
                    normal_texture=surfaces / (name + "_NormalGL.png"),
                    roughness_texture=surfaces / (name + "_Roughness.png"),
                    normal_strength=strength)
    paint = maps("SportsCoating", 0.65)
    materials = {
        "paving": make_material("M_NeutralPaving", (0.40, 0.42, 0.42, 1.0), roughness=0.92, **maps("NeutralPaving", 0.5)),
        "court_blue": make_material("M_CourtBlue_PBR", (0.008, 0.17, 0.50, 1.0), roughness=0.82, **paint),
        "key": make_material("M_CourtKey_PBR", (0.68, 0.028, 0.035, 1.0), roughness=0.82, **paint),
        "line": make_material("M_Line_PBR", (0.94, 0.95, 0.95, 1.0), roughness=0.80, **paint),
        "metal_green": make_material("M_PowderCoatedGreen", (0.012, 0.18, 0.09, 1.0), metallic=0.0, roughness=0.36),
        "metal_dark": make_material("M_DarkMetal", (0.075, 0.09, 0.09, 1.0), metallic=0.65, roughness=0.4),
        "fence_wire": make_material("M_GreenFenceWire", (0.025, 0.22, 0.13, 1.0), metallic=0.0, roughness=0.46),
        "glass": make_material("M_BackboardGlass", (0.86, 0.95, 0.96, 0.18), roughness=0.08),
        "orange": make_material("M_Rim", (0.92, 0.16, 0.025, 1.0), metallic=0.0, roughness=0.36),
        "basketball": make_material("M_Basketball_CC_BY", (1.0, 1.0, 1.0, 1.0), roughness=0.62, color_texture=OPEN_GAME_ART_BASKETBALL_TEXTURE),
        "net": make_material("M_GreyNet", (0.48, 0.50, 0.50, 1.0), roughness=0.8),
        "cabinet": make_material("M_Cabinet", (0.18, 0.22, 0.24, 1.0), metallic=0.0, roughness=0.42),
    }
    for name in ("court_blue", "key", "line"):
        materials[name]["surfaceTileM"] = 2.0
    materials["paving"]["surfaceTileM"] = 4.0
    return materials


def join_meshes_by_material(root: bpy.types.Object) -> None:
    """Collapse static meshes into one batch per material for the Web build."""

    for material in list(bpy.data.materials):
        objects = [
            object_
            for object_ in bpy.context.scene.objects
            if object_.type == "MESH"
            and len(object_.data.materials) == 1
            and object_.data.materials[0] == material
            and not object_.get("preserve_instance")
        ]
        if not objects:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for object_ in objects:
            object_.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        if len(objects) > 1:
            bpy.ops.object.join()
        combined = bpy.context.object
        combined.name = f"Combined_{material.name}"
        combined.parent = root


def export_scene() -> None:
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    # Bevels can leave n-gons. Explicit triangulation lets the exporter calculate
    # tangent frames before writing the normal-mapped materials.
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH" and obj.data.uv_layers and not obj.get("preserve_instance"):
            bpy.context.view_layer.objects.active = obj
            modifier = obj.modifiers.new("Export triangles", "TRIANGULATE")
            bpy.ops.object.modifier_apply(modifier=modifier.name)
    bpy.ops.export_scene.gltf(
        filepath=str(OUTPUT_PATH),
        export_format="GLB",
        export_apply=True,
        export_cameras=False,
        export_lights=False,
        export_texcoords=True,
        export_normals=True,
        export_tangents=True,
        export_materials="EXPORT",
        export_yup=True,
        export_extras=True,
    )
    apply_textured_material_tints(OUTPUT_PATH)


def apply_textured_material_tints(path: Path) -> None:
    """Patch exported glTF for intended tints and Cocos 3.8 compatibility."""

    data = path.read_bytes()
    magic, version, _ = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF" or version != 2:
        raise RuntimeError(f"Unexpected GLB header in {path}")

    offset = 12
    chunks: list[tuple[int, bytes]] = []
    changed: set[str] = set()
    while offset < len(data):
        length, chunk_type = struct.unpack_from("<II", data, offset)
        payload = data[offset + 8 : offset + 8 + length]
        offset += 8 + length
        if chunk_type == 0x4E4F534A:
            document = json.loads(payload.rstrip(b" \t\r\n\0").decode("utf-8"))
            for material in document.get("materials", []):
                name = material.get("name")
                tint = TEXTURED_MATERIAL_TINTS.get(name)
                pbr = material.get("pbrMetallicRoughness", {})
                if tint and "baseColorTexture" in pbr:
                    pbr["baseColorFactor"] = tint
                    changed.add(name)
                if name in TEXTURED_ROUGHNESS_FACTORS:
                    pbr["roughnessFactor"] = TEXTURED_ROUGHNESS_FACTORS[name]
                extensions = material.get("extensions", {})
                extensions.pop("KHR_materials_specular", None)
                extensions.pop("KHR_materials_ior", None)
                if not extensions:
                    material.pop("extensions", None)
            for key in ("extensionsUsed", "extensionsRequired"):
                if key in document:
                    document[key] = [
                        extension
                        for extension in document[key]
                        if extension
                        not in {"KHR_materials_specular", "KHR_materials_ior"}
                    ]
                    if not document[key]:
                        document.pop(key)
            payload = json.dumps(
                document,
                ensure_ascii=False,
                separators=(",", ":"),
            ).encode("utf-8")
            payload += b" " * ((4 - len(payload) % 4) % 4)
        chunks.append((chunk_type, payload))

    missing = set(TEXTURED_MATERIAL_TINTS) - changed
    if missing:
        raise RuntimeError(f"Missing textured materials in GLB: {sorted(missing)}")

    body = b"".join(
        struct.pack("<II", len(payload), chunk_type) + payload
        for chunk_type, payload in chunks
    )
    path.write_bytes(struct.pack("<4sII", magic, version, 12 + len(body)) + body)
    print(f"Exported {OUTPUT_PATH} ({OUTPUT_PATH.stat().st_size / 1024 / 1024:.2f} MiB)")


def write_reference_manifest(root: bpy.types.Object) -> None:
    bpy.context.view_layer.update()
    objects = []
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        corners = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
        points = [(point.x, point.z, -point.y) for point in corners]
        objects.append({"name": obj.name, "min": [min(p[i] for p in points) for i in range(3)], "max": [max(p[i] for p in points) for i in range(3)]})
    reference = PROJECT_ROOT.parent / "docs" / "reference" / "basketball-court-layout-v4.png"
    manifest = {
        "reference": "docs/reference/basketball-court-layout-v4.png",
        "referenceSha256": hashlib.sha256(reference.read_bytes()).hexdigest(),
        "dimensionsSource": "standard equipment and user height; other site sizes provisional",
        "physicalDimensions": DIMENSIONS,
        "hoopSupportReference": LAYOUT["hoopSupportSpec"],
        "surfaceMaterials": json.loads((PROJECT_ROOT / ".asset-cache/original/surfaces/manifest.json").read_text()),
        "layout": LAYOUT,
        "confirmedFenceSides": ["east", "west", "north", "south"],
        "unknownFenceSides": [],
        "userConfirmations": [{
            "date": "2026-10-22",
            "content": "四周应该都有围栏；补齐南北围网，保留两个既有入口。",
        }, {
            "date": "2026-10-23",
            "content": "用户确认两个全场之间和三排相邻场地之间都有约2米空隙；保持每个全场完整。",
        }, {
            "date": "2026-10-23",
            "content": "用户确认采用大型配重箱式底座，授权搜索公开规格近似实现，并让全场间隙适配大底座；两列间距调整为6.6米，中央保留2米净通道。",
        }, {
            "date": "2026-10-29",
            "content": "篮球场南侧向外扩为空地，校门外侧地面向北收齐，两者对齐操场南端。球场和器材保留原位置；用户确认新增空地纳入围栏，南围栏与西南入口移至新边界。",
        }, {
            "date": "2026-10-29",
            "content": "用户要求西南入口右侧相邻围网也让作开口；保持南侧门框位置，暂向北扩3米，将开口从4米加宽至7米。",
        }, {
            "date": "2026-10-29",
            "content": "用户要求重新分配篮球场南北留白及三排场地间距，让整体更均匀；现有南北围栏、入口不动，将三排15米场地之外的长度均分为四段，每段约4.28米。",
        }],
        "objects": sorted(objects, key=lambda obj: obj["name"]),
    }
    root["referenceLayout"] = json.dumps({key: value for key, value in manifest.items() if key != "objects"})
    (PROJECT_ROOT / "tools" / "court-reference-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")


def main() -> None:
    reset_scene()
    root = bpy.data.objects.new("CampusCourtVisual", None)
    bpy.context.collection.objects.link(root)
    materials = build_materials()
    build_ground(root, materials)
    build_hoops(root, materials)
    build_fences(root, materials)
    build_cabinet(root, materials)
    write_reference_manifest(root)
    join_meshes_by_material(root)
    export_scene()
    manifest_path = PROJECT_ROOT / "tools" / "court-reference-manifest.json"
    manifest = json.loads(manifest_path.read_text())
    manifest["glbSha256"] = hashlib.sha256(OUTPUT_PATH.read_bytes()).hexdigest()
    manifest["glbBytes"] = OUTPUT_PATH.stat().st_size
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    main()
