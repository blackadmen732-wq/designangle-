# Halden: an original render of an invented floor lamp, for sites/halden.
# blender -b -P lamp.py -- <shot> <out.png> [width height samples]
import bpy, sys, math
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
shot, out = argv[0], argv[1]
W = int(argv[2]) if len(argv) > 2 else 960
H = int(argv[3]) if len(argv) > 3 else 600
SAMPLES = int(argv[4]) if len(argv) > 4 else 64

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False
sc.cycles.use_adaptive_sampling = False
sc.cycles.max_bounces = 5
sc.cycles.diffuse_bounces = 2
sc.cycles.glossy_bounces = 3
sc.cycles.sample_clamp_indirect = 1.0
sc.cycles.sample_clamp_direct = 0
sc.cycles.caustics_reflective = False
sc.cycles.caustics_refractive = False
sc.cycles.seed = 7
sc.cycles.use_light_tree = False
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.resolution_percentage = 100
sc.render.filepath = out
sc.render.image_settings.file_format = 'PNG'
sc.view_settings.view_transform = 'Filmic'
sc.view_settings.look = 'Medium High Contrast'
sc.render.threads_mode = 'AUTO'

# time of day: lamp kelvin, lamp power, window colour and strength, world
TIMES = {
    'five':   dict(k=4000, lamp=38, win=(0.86, 0.92, 1.0), wins=520, world=(0.30, 0.34, 0.40), expo=0.0),
    'seven':  dict(k=3200, lamp=44, win=(0.42, 0.52, 0.85), wins=95,  world=(0.045, 0.06, 0.10), expo=0.9),
    'nine':   dict(k=2700, lamp=40, win=(0.10, 0.14, 0.32), wins=22,  world=(0.008, 0.011, 0.02), expo=1.3),
    'eleven': dict(k=1900, lamp=17, win=(0.05, 0.07, 0.18), wins=10,  world=(0.004, 0.005, 0.01), expo=1.45),
}
SHOTS = {
    'hero':   dict(t='nine', cam=((0.85, -2.95, 1.02), (0.5, 0.55, 0.87)), lens=30),
    'phone':  dict(t='nine', cam=((1.35, -4.3, 1.15), (0.92, 0.0, 0.98)), lens=30),
    'five':   dict(t='five', cam=((1.2, -3.9, 1.12), (0.72, 0.0, 0.90)), lens=34),
    'seven':  dict(t='seven', cam=((1.2, -3.9, 1.12), (0.72, 0.0, 0.90)), lens=34),
    'nine':   dict(t='nine', cam=((1.2, -3.9, 1.12), (0.72, 0.0, 0.90)), lens=34),
    'eleven': dict(t='eleven', cam=((1.2, -3.9, 1.12), (0.72, 0.0, 0.90)), lens=34),
    'detail': dict(t='nine', cam=((1.62, -1.75, 1.22), (1.0, -0.02, 1.2)), lens=58, expo=-0.5),
    'finishes': dict(t='seven', cam=((0.0, -5.6, 1.0), (0.0, 0.0, 0.86)), lens=40, trio=True, expo=0.1),
}
S = SHOTS[shot]
T = TIMES[S['t']]
sc.view_settings.exposure = S.get('expo', T['expo'])

def mat(name, base, rough=0.6, metal=0.0, bump=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if bump:
        nt = m.node_tree
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bump[0]; n.inputs['Detail'].default_value = 6
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump[1]; bp.inputs['Distance'].default_value = 0.01
        nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def add(obj, m, smooth=False, bevel=0):
    obj.data.materials.append(m)
    if smooth:
        for p in obj.data.polygons: p.use_smooth = True
    if bevel:
        md = obj.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 4
        for p in obj.data.polygons: p.use_smooth = True
    return obj

def box(name, size, loc, m, bevel=0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    return add(o, m, bevel=bevel)

def cyl(name, r, h, loc, m, r2=None, verts=64, rot=(0, 0, 0), caps=True):
    if r2 is None: r2 = r
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=h, location=loc, rotation=rot, end_fill_type='NGON' if caps else 'NOTHING')
    o = bpy.context.object; o.name = name
    return add(o, m, smooth=True)

# materials
def wood(name, c1, c2, scale=(1, 14, 1), rough=0.42):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 5; n.inputs['Detail'].default_value = 8; n.inputs['Roughness'].default_value = 0.65
    r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*c1, 1); r.color_ramp.elements[1].color = (*c2, 1)
    r.color_ramp.elements[0].position = 0.3; r.color_ramp.elements[1].position = 0.72
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
    nt.links.new(n.outputs['Fac'], r.inputs['Fac']); nt.links.new(r.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    return m

floor_m = wood('floor', (0.20, 0.12, 0.065), (0.36, 0.23, 0.13), scale=(1.2, 16, 1), rough=0.38)
wall_m = mat('wall', (0.72, 0.68, 0.61), 0.9, bump=(180, 0.04))
skirt_m = mat('skirt', (0.78, 0.75, 0.70), 0.5)
brass_m = mat('brass', (0.78, 0.57, 0.26), 0.3, 1.0, bump=(420, 0.015))
steel_m = mat('steel', (0.035, 0.035, 0.038), 0.48, 1.0)
oak_m = wood('oak', (0.52, 0.38, 0.22), (0.68, 0.53, 0.34), scale=(18, 18, 1.5), rough=0.5)
chair_m = mat('chair', (0.16, 0.20, 0.17), 0.95, bump=(900, 0.05))
leg_m = wood('leg', (0.10, 0.06, 0.035), (0.17, 0.10, 0.055), scale=(20, 20, 2))
rug_m = mat('rug', (0.50, 0.44, 0.36), 1.0, bump=(600, 0.12))
table_m = wood('table', (0.11, 0.07, 0.045), (0.2, 0.13, 0.08), scale=(8, 8, 1))
book_m = mat('book', (0.42, 0.14, 0.09), 0.7)
page_m = mat('page', (0.85, 0.82, 0.74), 0.9)
cer_m = mat('ceramic', (0.80, 0.77, 0.70), 0.35)
frame_m = wood('frame', (0.10, 0.07, 0.05), (0.16, 0.11, 0.07), scale=(4, 30, 4))
print_m = mat('print', (0.80, 0.76, 0.68), 0.95)
ink_m = mat('ink', (0.20, 0.17, 0.14), 0.95)

# room: back wall along x at y = 1.2, floor, a left wall with the window light
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0)); add(bpy.context.object, floor_m)
box('back', (30, 0.2, 6), (0, 1.3, 3), wall_m)
box('skirt', (30, 0.03, 0.11), (0, 1.185, 0.055), skirt_m, bevel=0.004)
box('ceil', (30, 30, 0.2), (0, 0, 3.0), wall_m)
box('left', (0.2, 30, 6), (-5.2, 0, 3), wall_m)
box('right', (0.2, 30, 6), (6.5, 0, 3), wall_m)
box('behind', (30, 0.2, 6), (0, -8.5, 3), wall_m)

def shade_mat(kelvin, strength, dark=False):
    m = bpy.data.materials.new('shade'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    e = nt.nodes.new('ShaderNodeEmission'); bb = nt.nodes.new('ShaderNodeBlackbody'); bb.inputs[0].default_value = kelvin
    d = nt.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs['Color'].default_value = (0.08, 0.075, 0.07, 1) if dark else (0.80, 0.74, 0.62, 1)
    # linen: a fine weave modulates the glow, brighter low where the bulb sits
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (160, 160, 420)
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3; n.inputs['Detail'].default_value = 3
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeMapRange'); ramp.inputs[1].default_value = -0.13; ramp.inputs[2].default_value = 0.13; ramp.inputs[3].default_value = 1.25; ramp.inputs[4].default_value = 0.55
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'
    mul2 = nt.nodes.new('ShaderNodeMath'); mul2.operation = 'MULTIPLY'; mul2.inputs[1].default_value = strength * (0.07 if dark else 1)
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = 0.3; mr.inputs[2].default_value = 0.7; mr.inputs[3].default_value = 0.8; mr.inputs[4].default_value = 1.1
    add_s = nt.nodes.new('ShaderNodeAddShader')
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
    nt.links.new(n.outputs['Fac'], mr.inputs[0]); nt.links.new(tc.outputs['Object'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], mul.inputs[0]); nt.links.new(mr.outputs[0], mul.inputs[1]); nt.links.new(mul.outputs[0], mul2.inputs[0])
    nt.links.new(bb.outputs[0], e.inputs['Color']); nt.links.new(mul2.outputs[0], e.inputs['Strength'])
    nt.links.new(e.outputs[0], add_s.inputs[0]); nt.links.new(d.outputs[0], add_s.inputs[1]); nt.links.new(add_s.outputs[0], o.inputs['Surface'])
    m.cycles.emission_sampling = 'NONE'
    return m

def blackbody_light(name, kind, loc, power, kelvin, **kw):
    ld = bpy.data.lights.new(name, kind); ld.energy = power; ld.use_nodes = True
    nt = ld.node_tree; e = nt.nodes['Emission']; bb = nt.nodes.new('ShaderNodeBlackbody'); bb.inputs[0].default_value = kelvin
    nt.links.new(bb.outputs[0], e.inputs['Color'])
    for k, v in kw.items(): setattr(ld, k, v)
    o = bpy.data.objects.new(name, ld); o.location = loc; sc.collection.objects.link(o)
    return o

def lamp(x, y, stem_m, base_m, dial_m, kelvin, power, dark_shade=False):
    """152 cm: a weighted disc, a slim stem, one dial, a linen drum."""
    cyl('base', 0.165, 0.022, (x, y, 0.011), base_m)
    cyl('base-lip', 0.03, 0.03, (x, y, 0.035), base_m, r2=0.014)
    cyl('stem', 0.0105, 1.30, (x, y, 0.67), stem_m, verts=32)
    cyl('dial', 0.026, 0.034, (x, y - 0.012, 1.02), dial_m, rot=(math.radians(90), 0, 0), verts=48)
    cyl('dial-face', 0.019, 0.004, (x, y - 0.031, 1.02), dial_m, rot=(math.radians(90), 0, 0), verts=48)
    cyl('collar', 0.02, 0.05, (x, y, 1.30), base_m, verts=32)
    sh = cyl('shade', 0.20, 0.26, (x, y, 1.39), shade_mat(kelvin, 1.7 * power / 40, dark_shade), r2=0.165, caps=False)
    sh.visible_shadow = False; sh.visible_diffuse = False; sh.visible_glossy = True
    for z, r in ((1.262, 0.2005), (1.518, 0.1655)):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.003, location=(x, y, z), major_segments=96, minor_segments=8)
        add(bpy.context.object, base_m, smooth=True).visible_shadow = False
    # the diffuser you see from below: a glowing disc, never the source
    dm = bpy.data.materials.new('diffuser'); dm.use_nodes = True
    nt = dm.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission')
    bb = nt.nodes.new('ShaderNodeBlackbody'); bb.inputs[0].default_value = kelvin; e.inputs['Strength'].default_value = 7 * power / 40
    nt.links.new(bb.outputs[0], e.inputs['Color']); nt.links.new(e.outputs[0], o.inputs['Surface'])
    dm.cycles.emission_sampling = 'NONE'
    d = cyl('diffuser', 0.19, 0.004, (x, y, 1.30), dm); d.visible_shadow = False; d.visible_diffuse = False
    # light: a pool down, a wash up the wall, a soft glow sideways through the linen
    side = 0.08 if dark_shade else 1
    dn = blackbody_light('down', 'SPOT', (x, y, 1.34), power * 1.5, kelvin, spot_size=math.radians(128), spot_blend=0.55, shadow_soft_size=0.11)
    up = blackbody_light('up', 'SPOT', (x, y, 1.44), power * (0.35 if dark_shade else 0.8), kelvin, spot_size=math.radians(112), spot_blend=0.6, shadow_soft_size=0.10)
    up.rotation_euler = (math.radians(180), 0, 0)
    blackbody_light('glow', 'POINT', (x, y, 1.39), power * 0.32 * side, kelvin, shadow_soft_size=0.16)

if S.get('trio'):
    lamp(-0.95, 0.55, brass_m, brass_m, brass_m, T['k'], T['lamp'])
    lamp(0.0, 0.55, steel_m, steel_m, brass_m, T['k'], T['lamp'])
    lamp(0.95, 0.55, oak_m, brass_m, brass_m, T['k'], T['lamp'], dark_shade=True)
else:
    lamp(1.0, 0.55, brass_m, brass_m, brass_m, T['k'], T['lamp'])
    # an armchair to read in, a low table, a book, a rug
    cx, cy = -0.05, 0.42
    rz = math.radians(-14)
    def cb(name, size, off, m, bevel=0.04):
        ox, oy, oz = off
        X = cx + ox * math.cos(rz) - oy * math.sin(rz); Y = cy + ox * math.sin(rz) + oy * math.cos(rz)
        return box(name, size, (X, Y, oz), m, bevel=bevel, rot=(0, 0, rz))
    cb('seat', (0.74, 0.70, 0.17), (0, 0, 0.36), chair_m, 0.06)
    cb('cushion', (0.62, 0.60, 0.11), (0, -0.03, 0.47), chair_m, 0.05)
    b = cb('backrest', (0.74, 0.16, 0.62), (0, 0.33, 0.62), chair_m, 0.06); b.rotation_euler[0] = math.radians(-9)
    cb('arm-l', (0.13, 0.70, 0.36), (-0.37, 0, 0.47), chair_m, 0.05)
    cb('arm-r', (0.13, 0.70, 0.36), (0.37, 0, 0.47), chair_m, 0.05)
    for sx in (-0.32, 0.32):
        for sy in (-0.29, 0.29):
            ox, oy = sx, sy
            X = cx + ox * math.cos(rz) - oy * math.sin(rz); Y = cy + ox * math.sin(rz) + oy * math.cos(rz)
            cyl('leg', 0.022, 0.27, (X, Y, 0.135), leg_m, r2=0.014, verts=24)
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=1.25, depth=0.012, location=(0.35, 0.0, 0.006)); add(bpy.context.object, rug_m, smooth=False)
    cyl('table-top', 0.24, 0.025, (1.52, 0.30, 0.47), table_m, verts=96)
    cyl('table-stem', 0.02, 0.46, (1.52, 0.30, 0.23), table_m, verts=24)
    cyl('table-foot', 0.15, 0.018, (1.52, 0.30, 0.009), table_m, verts=64)
    box('book', (0.17, 0.235, 0.028), (1.50, 0.27, 0.498), book_m, bevel=0.003, rot=(0, 0, 0.35))
    box('pages', (0.16, 0.225, 0.022), (1.503, 0.272, 0.498), page_m, rot=(0, 0, 0.35))
    cyl('cup', 0.04, 0.075, (1.62, 0.40, 0.52), cer_m, r2=0.034, verts=48)
    # one framed print, quiet, left of the lamp
    box('frame', (0.62, 0.025, 0.82), (-0.35, 1.19, 1.62), frame_m, bevel=0.004)
    box('print', (0.56, 0.01, 0.76), (-0.35, 1.176, 1.62), print_m)
    cyl('sun', 0.12, 0.004, (-0.30, 1.170, 1.70), ink_m, rot=(math.radians(90), 0, 0), verts=64)
    box('horizon', (0.40, 0.004, 0.006), (-0.35, 1.170, 1.50), ink_m)

# the window: light from the left, its colour and strength follow the hour
wd = bpy.data.lights.new('window', 'AREA'); wd.energy = T['wins']; wd.color = T['win']; wd.shape = 'RECTANGLE'; wd.size = 1.6; wd.size_y = 2.2
wo = bpy.data.objects.new('window', wd); wo.location = (-4.6, -1.6, 1.7); sc.collection.objects.link(wo)
wo.rotation_euler = (Vector((0.4, 0.5, 0.7)) - Vector(wo.location)).to_track_quat('-Z', 'Y').to_euler()
world = bpy.data.worlds.new('w'); world.use_nodes = True; sc.world = world
world.node_tree.nodes['Background'].inputs[0].default_value = (*T['world'], 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 1.0

cd = bpy.data.cameras.new('cam'); cd.lens = S['lens']; cd.sensor_width = 36
if shot == 'detail':
    cd.dof.use_dof = True; cd.dof.focus_distance = (Vector(S['cam'][0]) - Vector((1.0, 0.52, 1.02))).length; cd.dof.aperture_fstop = 2.8
co = bpy.data.objects.new('cam', cd); sc.collection.objects.link(co); sc.camera = co
co.location = S['cam'][0]
co.rotation_euler = (Vector(S['cam'][1]) - Vector(S['cam'][0])).to_track_quat('-Z', 'Y').to_euler()

bpy.ops.render.render(write_still=True)
