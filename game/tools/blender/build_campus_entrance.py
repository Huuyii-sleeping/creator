"""Original metre-based campus entrance from the user-approved campus sketch.

Static PBR art is exported separately from live gate panels and collisions.
No photographs, publicity film, trees, furniture or extra buildings are added.
"""
from pathlib import Path
import argparse
import hashlib
import json
import math
import random
import subprocess
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_campus_scene as shared

ROOT = Path(__file__).resolve().parents[2]
GLB = ROOT / 'assets/resources/models/CampusEntranceVisual.glb'
arguments = argparse.ArgumentParser()
arguments.add_argument('--output-dir', type=Path, default=ROOT.parent / 'output/campus-name-wall-boundary-20261028')
OUT = arguments.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []).output_dir
DATA = json.loads(subprocess.run(['node', '--experimental-strip-types', str(ROOT / 'tools/export_entrance_layout.mts')],
    capture_output=True, text=True, check=True).stdout)
SPEC = DATA['spec']
OBJECTS = []


def color(value, alpha=1):
    rgb = [int(value[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in rgb) + (alpha,)


def make_materials():
    maps = ROOT / '.asset-cache/original/surfaces'
    if not (maps / 'NeutralPaving_NormalGL.png').exists():
        maps = shared.generate_surfaces()
    def painted(key, roughness=.9, metallic=0, texture=True):
        m = shared.make_material('Entrance_' + key, color(SPEC['colors'][key]), metallic=metallic, roughness=roughness,
            color_texture=maps / 'NeutralPaving_Color.png' if texture else None,
            normal_texture=maps / 'NeutralPaving_NormalGL.png' if texture else None,
            normal_strength=.28)
        if texture:
            m['surfaceTileM'] = 4
        return m
    materials = {key: painted(key) for key in ['concrete', 'greenWall', 'guardWall', 'roof', 'soil']}
    materials['metal'] = painted('metal', .3, .6, False)
    materials['blackMetal'] = painted('blackMetal', .42, .18, False)
    materials['terminal'] = painted('terminal', .44, .08, False)
    materials['screen'] = painted('screen', .5, .1, False)
    materials['brownTile'] = painted('brownTile', .3, .02, False)
    materials['schoolLetter'] = painted('schoolLetter', .45, .05, False)
    for key in ['shrub', 'shrubLight']:
        materials[key] = painted(key, .93, 0, False)
    materials['glass'] = shared.make_material('Entrance_WindowGlass', color('#c0d8dc', .30), roughness=.14)
    return materials


def box(root, name, position, size, material, bevel=.018, yaw=0):
    OBJECTS.append({'name': name, 'position': list(position), 'size': list(size), 'yawDeg': yaw})
    return shared.add_box(root, name, position, size, material, bevel=bevel, yaw_degrees=yaw)


def rectangle(root, name, b, top, thickness, mat):
    return box(root, name, ((b['west'] + b['east']) / 2, top - thickness / 2, (b['north'] + b['south']) / 2),
        (b['east'] - b['west'], thickness, b['south'] - b['north']), mat, 0)


def curve(t):
    p = DATA['planter']['curve']; s = 1 - t
    return (s ** 3 * p[0]['x'] + 3 * s * s * t * p[1]['x'] + 3 * s * t * t * p[2]['x'] + t ** 3 * p[3]['x'],
        s ** 3 * p[0]['z'] + 3 * s * s * t * p[1]['z'] + 3 * s * t * t * p[2]['z'] + t ** 3 * p[3]['z'])


def build_planter(root, mats):
    p = DATA['planter']
    points = [curve(i / 96) for i in range(97)] + [(p['east'], p['south']), (p['west'], p['south'])]
    mesh = bpy.data.meshes.new('PlanterSoilMesh')
    mesh.from_pydata([shared.cocos_point(x, .008, z) for x, z in points], [], [tuple(reversed(range(len(points))))])
    uv = mesh.uv_layers.new(name='UVMap')
    for loop in mesh.loops:
        point = mesh.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (point.x / 4, point.y / 4)
    mesh.materials.append(mats['soil'])
    soil = bpy.data.objects.new('EntrancePlanterSoil', mesh); bpy.context.collection.objects.link(soil); soil.parent = root
    for c in DATA['collisions']:
        if c['name'].startswith('PlanterArcWall'):
            box(root, c['name'], c['position'], c['size'], mats['greenWall'], .012, c['rotation'][1])
    # Low clustered shrub crowns and small foliage facets are batched, not trees.
    rng = random.Random(20261027)
    batches = {'shrub': ([], []), 'shrubLight': ([], [])}
    leaf_batches = {'shrub': ([], []), 'shrubLight': ([], [])}
    for shrub in DATA['shrubs']:
        cx, cz = shrub['x'] + rng.uniform(-.08, .08), shrub['z'] + rng.uniform(-.08, .08)
        for lobe in range(3):
            key = 'shrubLight' if lobe == 2 else 'shrub'; vertices, faces = batches[key]
            dx, dz = ((-.22, .08), (.23, .05), (0, -.2))[lobe]
            radius = rng.uniform(.35, .43); height = rng.uniform(.24, .31); center_y = height + .06
            offset = len(vertices); segments = 10; rings = 6
            for j in range(rings + 1):
                phi = math.pi * j / rings
                for i in range(segments):
                    theta = math.tau * i / segments
                    variation = 1 + rng.uniform(-.075, .075)
                    vertices.append(shared.cocos_point(cx + dx + radius * variation * math.sin(phi) * math.cos(theta),
                        center_y + height * variation * math.cos(phi), cz + dz + radius * variation * math.sin(phi) * math.sin(theta)))
            for j in range(rings):
                for i in range(segments):
                    a = offset + j * segments + i; b = offset + j * segments + (i + 1) % segments
                    faces.append((a, b, b + segments, a + segments))
            # Small two-sided leaf diamonds clarify foliage in close views.
            lv, lf = leaf_batches['shrubLight' if lobe % 2 else 'shrub']
            for leaf in range(8):
                phi, theta = rng.uniform(.25, 1.8), rng.uniform(0, math.tau)
                normal = Vector((math.sin(phi) * math.cos(theta), .65 * math.cos(phi), math.sin(phi) * math.sin(theta))).normalized()
                center = Vector((cx + dx + radius * 1.025 * math.sin(phi) * math.cos(theta),
                    center_y + height * 1.025 * math.cos(phi), cz + dz + radius * 1.025 * math.sin(phi) * math.sin(theta)))
                reference = Vector((0, 1, 0)) if abs(normal.y) < .9 else Vector((1, 0, 0))
                u = normal.cross(reference).normalized(); v = normal.cross(u).normalized()
                twist = rng.uniform(0, math.tau); major = u * math.cos(twist) + v * math.sin(twist)
                minor = normal.cross(major); length = rng.uniform(.075, .105); width = length * .48
                corners = [center - major * length / 2, center + minor * width / 2,
                    center + major * length / 2, center - minor * width / 2]
                off = len(lv); lv.extend(shared.cocos_point(*point) for point in corners + corners)
                lf.extend([(off, off + 1, off + 2), (off, off + 2, off + 3),
                    (off + 4, off + 6, off + 5), (off + 4, off + 7, off + 6)])
    for key, (vertices, faces) in batches.items():
        mesh = bpy.data.meshes.new('EntranceLowShrubs_' + key); mesh.from_pydata(vertices, [], faces); mesh.update()
        mesh.materials.append(mats[key])
        for p in mesh.polygons: p.use_smooth = True
        obj = bpy.data.objects.new('EntranceLowShrubs_' + key, mesh); bpy.context.collection.objects.link(obj); obj.parent = root
    for key, (vertices, faces) in leaf_batches.items():
        mesh = bpy.data.meshes.new('EntranceShrubLeaves_' + key); mesh.from_pydata(vertices, [], faces); mesh.update()
        mesh.materials.append(mats[key])
        obj = bpy.data.objects.new('EntranceShrubLeaves_' + key, mesh); bpy.context.collection.objects.link(obj); obj.parent = root


def build_signs(root, mats):
    for sign in DATA['signs']:
        rectangle(root, 'HonorOneStep_' + sign['id'], sign, SPEC['stepHeightM'], SPEC['stepHeightM'], mats['concrete'])
        x = (sign['west'] + sign['east']) / 2; length = sign['south'] - sign['north']; z = (sign['north'] + sign['south']) / 2
        lo = SPEC['signPanelBottomM']; hi = lo + SPEC['signPanelHeightM']
        for y in [lo, hi, SPEC['signFrameTopM']]:
            box(root, 'HonorMetalRail_' + sign['id'], (x, y, z), (.065, .055, length), mats['metal'], .008)
        count = round(length / SPEC['signBayLengthM'])
        for i in range(count + 1):
            pos_z = sign['north'] + length * i / count
            box(root, 'HonorMetalPost_' + sign['id'], (x, (SPEC['stepHeightM'] + SPEC['signFrameTopM']) / 2, pos_z),
                (.075, SPEC['signFrameTopM'] - SPEC['stepHeightM'], .07), mats['metal'], .008)
        # Empty metal holders: clips and rails only, no invented images or text.
        for i in range(count):
            # Recessed metal photo channels and clear empty covers distinguish
            # the display holders from ordinary railings; no photos are added.
            bay = length / count
            center_z = sign['north'] + bay * (i + .5)
            cover_x = x + sign['facingX'] * .044
            box(root, 'HonorEmptyClearCover', (cover_x, (lo + hi) / 2, center_z),
                (.008, hi - lo - .09, bay - .13), mats['glass'], 0)
            for y in [lo + .05, hi - .05]:
                box(root, 'HonorInsetPhotoChannel', (cover_x, y, center_z),
                    (.03, .035, bay - .09), mats['metal'], .006)
            for y in [lo + .025, hi - .025]:
                box(root, 'HonorPhotoClip_' + sign['id'], (x + sign['facingX'] * .045, y, sign['north'] + length * (i + .5) / count),
                    (.025, .04, .055), mats['metal'], .004)


def build_boundaries(root, mats):
    wall = DATA['boundary']['nameWall']; height = wall['heightM']
    for name, b, axis in [('SchoolNameTileWallMain', wall['main'], 'x'), ('SchoolNameTileWallReturn', wall['return'], 'z')]:
        rectangle(root, name, b, height, height, mats['soil'])
        length = b['east'] - b['west'] if axis == 'x' else b['south'] - b['north']
        columns = math.ceil(length / .45); rows = math.ceil((height - .12) / .3)
        step_x, step_y = length / columns, (height - .12) / rows
        for side in [-1, 1]:
            for row in range(rows):
                y = .04 + step_y * (row + .5)
                for column in range(columns):
                    along = step_x * (column + .5)
                    if axis == 'x':
                        position = (b['west'] + along, y, b['south'] + .006 if side > 0 else b['north'] - .006)
                        size = (step_x - .006, step_y - .006, .014)
                    else:
                        position = (b['east'] + .006 if side > 0 else b['west'] - .006, y, b['north'] + along)
                        size = (.014, step_y - .006, step_x - .006)
                    box(root, name + '_BrownCeramicTile', position, size, mats['brownTile'], .002)
        cap = dict(b); cap['west'] -= .012; cap['east'] += .012; cap['north'] -= .012; cap['south'] += .012
        rectangle(root, name + '_CeramicCap', cap, height, .065, mats['brownTile'])
    font_path = ROOT / '.asset-cache/third-party/noto-sans-sc/CampusEntranceLabels-Semibold.ttf'
    if not font_path.exists():
        python = ROOT / '.asset-cache/font-tools-runtime-4.68/bin/python'
        subprocess.run([str(python), str(ROOT / 'tools/prepare_campus_label_font.py')], check=True)
    font = bpy.data.fonts.load(str(font_path))
    data = bpy.data.curves.new('SchoolNameLetters', 'FONT'); data.body = wall['text']; data.font = font
    data.align_x = 'CENTER'; data.align_y = 'CENTER'; data.space_character = 1.65
    data.size = 1; data.extrude = .015; data.bevel_depth = .003; data.bevel_resolution = 1; data.resolution_u = 4
    obj = bpy.data.objects.new('SchoolNameLetters', data); bpy.context.collection.objects.link(obj)
    b = wall['main']; cx = (b['west'] + b['east']) / 2; cy = height * .52; z = b['south'] + .014
    obj.location = shared.cocos_point(cx, cy, z); obj.rotation_euler = (math.pi / 2, 0, 0); obj.parent = root
    data.materials.append(mats['schoolLetter']); bpy.context.view_layer.update()
    # Text dimensions stay in its local font axes until rotation is baked.
    if obj.dimensions.y < .1 or obj.dimensions.x < 1:
        raise ValueError('Chinese school-name outlines failed to load')
    factor = min(SPEC['nameLetterHeightM'] / obj.dimensions.y, (b['east'] - b['west']) * .65 / obj.dimensions.x)
    obj.scale = (factor,) * 3
    bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True); bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target='MESH'); obj = bpy.context.object
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    OBJECTS.append({'name': 'SchoolNameLetters', 'text': wall['text'], 'position': [cx, cy, z],
        'size': [obj.dimensions.x, obj.dimensions.z, obj.dimensions.y], 'faceSouth': True})
    fence = DATA['boundary']['rightFence']; z = fence['z']; length = fence['east'] - fence['west']; h = fence['heightM']
    tubes = []
    def pipe(a, b):
        tubes.append((shared.cocos_point(*a), shared.cocos_point(*b)))
    for x in [fence['west'], fence['east']]:
        shared.add_cylinder(root, 'EntranceIronFenceEndPost', (x, h / 2, z), .035, h, mats['blackMetal'])
    for y in [.28, h - .25]:
        pipe((fence['west'], y, z), (fence['east'], y, z))
    count = max(2, math.ceil(length / .14))
    for i in range(1, count):
        x = fence['west'] + length * i / count
        top = h - .10 if fence['pointed'] else h
        pipe((x, .08, z), (x, top, z))
        if fence['pointed']:
            bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=.021, radius2=0, depth=.1, location=shared.cocos_point(x, h - .05, z))
            tip = bpy.context.object; tip.name = 'EntranceIronFencePoint'; tip.data.materials.append(mats['blackMetal']); tip.parent = root
    shared.add_combined_tubes(root, 'EntranceIronFenceBars', tubes, .013, mats['blackMetal'], sides=8)
    OBJECTS.append({'name': 'RightBoundaryIronFenceVisual', 'west': fence['west'], 'east': fence['east'], 'z': z,
        'heightM': h, 'pointed': fence['pointed']})


def build_guard_room(root, mats):
    g = DATA['guard']; gx = (g['west'] + g['east']) / 2; gz = (g['north'] + g['south']) / 2
    for c in DATA['collisions']:
        if c['name'].startswith('Guard') and c['name'] != 'GuardWallSouth':
            mat = mats['roof'] if c['name'] == 'GuardFlatRoof' else mats['terminal'] if c['name'] == 'GuardOpenNorthDoor' else mats['guardWall']
            box(root, c['name'], c['position'], c['size'], mat, .01)
    t = SPEC['guardWallThicknessM']; h = SPEC['guardRoomHeightM']; z = g['south'] - t / 2
    room_width = SPEC['guardRoomWidthM']
    width, sill, window_h = 3.8, 1.0, 1.15
    box(root, 'GuardSouthSill', (gx, sill / 2, z), (room_width, sill, t), mats['guardWall'])
    top = sill + window_h
    box(root, 'GuardSouthWindowLintel', (gx, (top + h) / 2, z), (room_width, h - top, t), mats['guardWall'])
    for side in [-1, 1]:
        jamb = (room_width - width) / 2
        box(root, 'GuardSouthWindowJamb', (gx + side * (width / 2 + jamb / 2), (sill + top) / 2, z), (jamb, window_h, t), mats['guardWall'])
    box(root, 'EntranceWindowGlass', (gx, sill + window_h / 2, z + .05), (width, window_h, .015), mats['glass'], 0)
    for y in [sill, top]:
        box(root, 'GuardSilverWindowFrame', (gx, y, z + .08), (width + .06, .035, .04), mats['metal'], .005)
    for x in [gx - width / 2, gx, gx + width / 2]:
        box(root, 'GuardSilverWindowFrame', (x, sill + window_h / 2, z + .08), (.035, window_h, .04), mats['metal'], .005)
    box(root, 'GuardWindowProjectingSill', (gx, sill - .035, z + .105), (width + .14, .07, .25), mats['roof'], .01)
    box(root, 'GuardWindowCenterRail', (gx, sill + window_h * .63, z + .09), (width, .026, .045), mats['metal'], .004)
    for side in [-1, 1]:
        box(root, 'GuardRoofEdgeFascia', (gx, h - .12, gz + side * (SPEC['guardRoomDepthM'] / 2 + .035)),
            (SPEC['guardRoomWidthM'] + .12, .11, .045), mats['roof'], .006)
        box(root, 'GuardRoofEdgeFascia', (gx + side * (SPEC['guardRoomWidthM'] / 2 + .035), h - .12, gz),
            (.045, .11, SPEC['guardRoomDepthM'] + .12), mats['roof'], .006)
    # Service door trim and handle remain on the existing open north leaf.
    door_x = gx - SPEC['guardDoorWidthM'] / 2 - .03
    box(root, 'GuardDoorMetalHandle', (door_x + .045, 1.05, g['north'] + .97), (.035, .17, .035), mats['metal'], .006)
    for y in [.32, 1.75]:
        box(root, 'GuardDoorHinge', (door_x, y, g['north'] + .05), (.08, .09, .04), mats['metal'], .006)


def build_hardware(root, mats):
    gate_z = DATA['vehicle']['z']
    for i, x in enumerate(DATA['bodyXs']):
        box(root, 'StudentGateBlackBody_' + str(i), (x, SPEC['gateBodyHeightM'] / 2, gate_z),
            (SPEC['gateBodyWidthM'], SPEC['gateBodyHeightM'], SPEC['gateBodyDepthM']), mats['blackMetal'], .045)
        body_w, body_h, body_d = SPEC['gateBodyWidthM'], SPEC['gateBodyHeightM'], SPEC['gateBodyDepthM']
        box(root, 'GateSeparateTopLid', (x, body_h + .006, gate_z), (body_w - .015, .027, body_d - .025), mats['blackMetal'], .008)
        box(root, 'GateTopSilverInset', (x, body_h + .021, gate_z), (body_w - .095, .009, body_d - .17), mats['metal'], .003)
        box(root, 'GateBasePlinth', (x, .042, gate_z), (body_w - .035, .085, body_d - .045), mats['terminal'], .007)
        for side in [-1, 1]:
            sx = x + side * (body_w / 2 + .002)
            box(root, 'GateRetractingPanelSlot', (sx, SPEC['barrierBottomM'] + SPEC['barrierHeightM'] / 2, gate_z),
                (.005, SPEC['barrierHeightM'] + .025, .105), mats['terminal'], .001)
            for dz in [-.075, .075]:
                box(root, 'GateSlotSilverTrim', (sx, SPEC['barrierBottomM'] + SPEC['barrierHeightM'] / 2, gate_z + dz),
                    (.008, SPEC['barrierHeightM'] + .05, .014), mats['metal'], .002)
        front_z = gate_z + body_d / 2 + .002
        box(root, 'GateServicePanelRecess', (x, .54, front_z), (body_w - .075, .77, .005), mats['terminal'], .001)
        box(root, 'GateServicePanel', (x, .54, front_z + .004), (body_w - .088, .752, .006), mats['blackMetal'], .001)
        for side in [-1, 1]:
            for y in [.22, .86]:
                box(root, 'GatePanelScrew', (x + side * (body_w / 2 - .066), y, front_z + .009),
                    (.015, .015, .005), mats['metal'], .001)
        if i < 2:
            y = SPEC['terminalHeightM']; z = gate_z + .53
            box(root, 'FaceTerminalMetalStem', (x, (1.05 + y - .12) / 2, z), (.045, y - .12 - 1.05, .045), mats['metal'], .008)
            box(root, 'FaceTerminalHousing', (x, y, z), (.18, .25, .065), mats['blackMetal'], .015)
            box(root, 'FaceTerminalBlankScreen', (x, y + .01, z + .039), (.145, .19, .008), mats['terminal'], .004)
            box(root, 'FaceTerminalCameraLens', (x, y + .093, z + .045), (.027, .027, .009), mats['screen'], .004)
            box(root, 'FaceTerminalInsideScreen', (x, y + .01, z - .039), (.145, .19, .008), mats['terminal'], .004)
            box(root, 'FaceTerminalInsideCameraLens', (x, y + .093, z - .045), (.027, .027, .009), mats['screen'], .004)
            box(root, 'FaceTerminalMountingFoot', (x, body_h + .037, z), (.12, .04, .105), mats['metal'], .008)
    for c in DATA['collisions']:
        if c['name'] == 'VehicleGateReceivingPost':
            box(root, c['name'], c['position'], c['size'], mats['metal'], .016)
            box(root, 'VehicleGateLatchPlate', (c['position'][0] - .078, .74, gate_z), (.025, .24, .15), mats['terminal'], .004)
    s = DATA['screen']; angle = math.radians(s['yawDeg']); nx, nz = math.sin(angle), math.cos(angle)
    cy = SPEC['screenBottomM'] + SPEC['screenHeightM'] / 2
    box(root, 'PublicityDisplayFrame', (s['x'], cy, s['z']), (SPEC['screenWidthM'] + .18, SPEC['screenHeightM'] + .18, .22), mats['blackMetal'], .035, s['yawDeg'])
    box(root, 'PublicityDisplayBlankFace', (s['x'] + nx * .118, cy, s['z'] + nz * .118), (SPEC['screenWidthM'], SPEC['screenHeightM'], .015), mats['screen'], .005, s['yawDeg'])
    for c in DATA['collisions']:
        if c['name'].startswith(('PublicityScreenFoot-', 'PublicityScreenPost-')):
            box(root, c['name'], c['position'], c['size'], mats['metal'], .014, c['rotation'][1])
    for y in [SPEC['screenBottomM'] + .45, SPEC['screenBottomM'] + SPEC['screenHeightM'] - .45]:
        box(root, 'PublicityDisplayRearCrossRail', (s['x'] - nx * .19, y, s['z'] - nz * .19),
            (3.45, .12, .13), mats['metal'], .014, s['yawDeg'])


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    shared.reset_scene(); mats = make_materials()
    root = bpy.data.objects.new('CampusEntranceVisual', None); bpy.context.collection.objects.link(root)
    rectangle(root, 'EntranceConcreteGround', DATA['ground'], 0, .18, mats['concrete'])
    build_planter(root, mats); build_signs(root, mats); build_guard_room(root, mats); build_hardware(root, mats); build_boundaries(root, mats)
    root['source'] = 'user-approved campus entrance; brown tiled school-name wall, right iron fence and bidirectional gates, 2026-10-28'
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'CampusEntrance.blend'))
    shared.join_meshes_by_material(root)
    # Preserve a recognizable name for transparency and ground shadow handling.
    for obj in bpy.context.scene.objects:
        if obj.type == 'MESH' and obj.data.materials:
            if obj.data.materials[0] == mats['glass']: obj.name = 'EntranceWindowGlass'
            if obj.data.materials[0] == mats['concrete']: obj.name = 'EntranceConcrete'
            if obj.data.materials[0] in [mats['shrub'], mats['shrubLight']]: obj.name = 'EntranceLowShrubs_' + obj.data.materials[0].name
    shared.OUTPUT_PATH = GLB; shared.export_scene()
    meshes = [{'name': o.name, 'vertices': len(o.data.vertices), 'triangles': len(o.data.polygons)} for o in bpy.context.scene.objects if o.type == 'MESH']
    manifest = {'source': 'user-approved campus entrance, 2026-10-28 tiled school-name wall and right iron fence', 'layout': DATA,
        'glbSha256': hashlib.sha256(GLB.read_bytes()).hexdigest(), 'glbBytes': GLB.stat().st_size,
        'meshBatches': meshes, 'objects': OBJECTS, 'photos': 'left empty at user request', 'video': 'deferred at user request',
        'construction': 'metre-based prototype sizes, not survey measurements; arcade gameplay recognition only'}
    manifest['schoolNameFont'] = json.loads((ROOT / '.asset-cache/third-party/noto-sans-sc/outline-manifest.json').read_text())
    (ROOT / 'tools/campus-entrance-reference-manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    print(json.dumps({'glbBytes': GLB.stat().st_size, 'meshBatches': len(meshes), 'shrubs': len(DATA['shrubs']), 'triangles': sum(m['triangles'] for m in meshes)}))


if __name__ == '__main__':
    main()
