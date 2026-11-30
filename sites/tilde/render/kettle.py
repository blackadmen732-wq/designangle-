# Tilde: an original render of an invented pour-over kettle, for sites/tilde.
#
#   blender -b -P kettle.py -- <shot> <out.png> [width height samples]
#   python3 ../../halden/render/denoise.py out.png out-dn.png     # then WebP into ../img/
#
# Shots: slate, oat, clay (the three finishes, three-quarter view), side,
# top, spout, handle. Blender 4.0.2, Cycles on the CPU, a fixed seed, no
# built-in denoiser (use_denoising False; this build has none), so the
# halden site's denoise.py does a small edge-preserving pass afterwards.
#
# Nothing here is a photograph or anyone else's model: the kettle is a lathe
# of the profile below, a tube for the spout and one for the handle. The
# same profile numbers draw the dimension drawing on the page
# (sites/tilde/content.js, `drawing`), so the drawing and the render agree.
import bpy, bmesh, sys, math
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
shot, out = argv[0], argv[1]
W = int(argv[2]) if len(argv) > 2 else 1200
H = int(argv[3]) if len(argv) > 3 else 1200
SAMPLES = int(argv[4]) if len(argv) > 4 else 96

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False
sc.cycles.use_adaptive_sampling = False
sc.cycles.max_bounces = 6
sc.cycles.diffuse_bounces = 3
sc.cycles.glossy_bounces = 4
sc.cycles.transmission_bounces = 2
sc.cycles.sample_clamp_indirect = 1.5
sc.cycles.sample_clamp_direct = 0
sc.cycles.caustics_reflective = False
sc.cycles.caustics_refractive = False
sc.cycles.seed = 11
sc.cycles.use_light_tree = False
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.resolution_percentage = 100
sc.render.filepath = out
sc.render.image_settings.file_format = 'PNG'
# Standard, not Filmic: Filmic washed the slate out to a pale blue-grey. The
# enamel's highlights clip to white, as they do in a product photograph.
sc.view_settings.view_transform = 'Standard'
sc.render.threads_mode = 'AUTO'


def srgb(h):
    """'#rrggbb' to linear RGB, so the colours below read as the page's."""
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


FINISH = {'slate': '#38424d', 'oat': '#e2d7c3', 'clay': '#a9533a'}
finish = shot if shot in FINISH else 'slate'
BACKDROP = '#e9e6e0'

# ---- materials -----------------------------------------------------------
def principled(name, color, rough, metal=0.0, coat=0.0, coat_rough=0.06):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = coat_rough
    return m


def walnut(name):
    """Oiled walnut: dark, with a fine streaked grain at low contrast, so it
    reads as wood from any side of a bent handle rather than as stripes."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (60, 260, 60)
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.6; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = 0.62
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*srgb('#3b2418'), 1); ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[1].color = (*srgb('#6a4630'), 1); ramp.color_ramp.elements[1].position = 0.7
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
    nt.links.new(n.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.5
    b.inputs['Coat Weight'].default_value = 0.2
    b.inputs['Coat Roughness'].default_value = 0.35
    return m


enamel = principled('enamel', srgb(FINISH[finish]), 0.5, coat=0.32, coat_rough=0.09)
steel = principled('steel', srgb('#c9ccd0'), 0.22, metal=1.0)
dark = principled('dark', (0.01, 0.01, 0.01), 0.6)
wood = walnut('walnut')
back_m = principled('backdrop', srgb(BACKDROP), 0.95)

# ---- geometry ------------------------------------------------------------
def smooth_profile(pts, per=10):
    """Catmull-Rom through the control points, so the lathe has no kinks."""
    out = []
    P = [pts[0]] + pts + [pts[-1]]
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for s in range(per):
            t = s / per
            out.append(tuple(0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
                                     + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t ** 3) for k in (0, 1)))
    out.append(pts[-1])
    return out


def lathe(name, prof, mat, segs=160):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); rings = []
    for r, z in prof:
        if r < 1e-6:
            v = bm.verts.new((0, 0, z)); rings.append([v] * segs)
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / segs), r * math.sin(2 * math.pi * i / segs), z)) for i in range(segs)])
    for A, B in zip(rings, rings[1:]):
        for i in range(segs):
            j = (i + 1) % segs
            quad = []
            for v in (A[i], A[j], B[j], B[i]):
                if v not in quad: quad.append(v)
            if len(quad) >= 3:
                try: bm.faces.new(quad)
                except ValueError: pass
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    me.materials.append(mat)
    return ob


def tube(name, pts, radii, depth, mat, scale=(1, 1, 1)):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = depth; cu.bevel_resolution = 10; cu.use_fill_caps = True; cu.resolution_u = 28
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for bp, p, r in zip(sp.bezier_points, pts, radii):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'; bp.radius = r
    ob = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(ob)
    cu.materials.append(mat); ob.scale = scale
    return ob


# The kettle, in metres. Body: a pebble, widest a third of the way up.
BODY = [(0.0, 0.006), (0.064, 0.006), (0.0705, 0.008), (0.0745, 0.015), (0.0768, 0.030), (0.0775, 0.046),
        (0.0758, 0.068), (0.0712, 0.086), (0.0635, 0.0995), (0.0548, 0.1085), (0.0480, 0.1132), (0.0470, 0.1140)]
BASE = [(0.0, 0.0005), (0.060, 0.0005), (0.0690, 0.0010), (0.0733, 0.0035), (0.0744, 0.0075), (0.0738, 0.0098)]
LID = [(0.0472, 0.1136), (0.0460, 0.1170), (0.0420, 0.1205), (0.0340, 0.1245), (0.0220, 0.1275), (0.0100, 0.1285), (0.0, 0.1288)]
KNOB = [(0.0, 0.1280), (0.0090, 0.1282), (0.0125, 0.1320), (0.0135, 0.1380), (0.0125, 0.1445), (0.0090, 0.1480), (0.0040, 0.1495), (0.0, 0.1500)]
# The spout: a thin S from the foot of the body to a tip that points down, the tilde.
SPOUT = [(0.060, 0, 0.024), (0.090, 0, 0.026), (0.117, 0, 0.044), (0.127, 0, 0.084), (0.135, 0, 0.121),
         (0.155, 0, 0.141), (0.177, 0, 0.140), (0.191, 0, 0.130)]
SPOUT_R = [1.0, 1.0, 0.92, 0.82, 0.74, 0.66, 0.60, 0.58]
HANDLE = [(-0.058, 0, 0.101), (-0.093, 0, 0.123), (-0.126, 0, 0.114), (-0.139, 0, 0.081), (-0.128, 0, 0.049),
          (-0.097, 0, 0.034), (-0.072, 0, 0.033)]


def kettle(dx=0.0, mat=None):
    parts = [lathe('body', smooth_profile(BODY), mat or enamel), lathe('base', smooth_profile(BASE, 6), steel),
             lathe('lid', smooth_profile(LID), mat or enamel), lathe('knob', smooth_profile(KNOB, 8), wood),
             tube('spout', SPOUT, SPOUT_R, 0.0072, steel), tube('handle', HANDLE, [1] * len(HANDLE), 0.0082, wood, scale=(1, 1.45, 1))]
    # a steel line where the lid meets the body
    bpy.ops.mesh.primitive_torus_add(major_radius=0.0474, minor_radius=0.0011, major_segments=160, minor_segments=12, location=(0, 0, 0.1137))
    ring = bpy.context.object; ring.data.materials.append(steel)
    for p in ring.data.polygons: p.use_smooth = True
    parts.append(ring)
    # the dark opening at the spout's tip
    tip = Vector(SPOUT[-1]); d = (tip - Vector(SPOUT[-2])).normalized()
    bpy.ops.mesh.primitive_cylinder_add(radius=0.0030, depth=0.0016, location=tip + d * 0.0001,
                                        rotation=d.to_track_quat('Z', 'Y').to_euler())
    hole = bpy.context.object; hole.data.materials.append(dark); parts.append(hole)
    for p in parts: p.location.x += dx
    return parts


kettle()

# ---- the studio: a seamless cove, a softbox, a rim and a top fill ----------
me = bpy.data.meshes.new('cove'); bm = bmesh.new()
prof = [(-3.0, 0.0), (0.30, 0.0)] + [(0.30 + 0.6 * math.sin(a * math.pi / 32), 0.6 - 0.6 * math.cos(a * math.pi / 32)) for a in range(1, 17)] + [(0.90, 3.0)]
cols = []
for x in (-4.0, 4.0):
    cols.append([bm.verts.new((x, y, z)) for y, z in prof])
for k in range(len(prof) - 1):
    bm.faces.new((cols[0][k], cols[1][k], cols[1][k + 1], cols[0][k + 1]))
bm.to_mesh(me); bm.free()
for p in me.polygons: p.use_smooth = True
cove = bpy.data.objects.new('cove', me); bpy.context.collection.objects.link(cove); me.materials.append(back_m)

world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (*srgb(BACKDROP), 1); bg.inputs['Strength'].default_value = 0.22


def area(name, loc, size, power, target=(0.02, 0, 0.07), shape='RECTANGLE', size_y=None):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.shape = shape; l.size = size
    if size_y: l.size_y = size_y
    o = bpy.data.objects.new(name, l); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o


flag_m = principled('flag', (0.004, 0.004, 0.004), 0.9)
for loc, rot in (((0.62, 0.2, 0.25), (math.radians(90), 0, math.radians(70))), ((-0.55, 0.35, 0.25), (math.radians(90), 0, math.radians(-60)))):
    bpy.ops.mesh.primitive_plane_add(size=0.7, location=loc, rotation=rot)
    bpy.context.object.data.materials.append(flag_m)
    bpy.context.object.visible_camera = False
    bpy.context.object.visible_shadow = False

area('key', (-0.75, -0.65, 0.78), 0.9, 52, size_y=1.2)
area('rim', (0.55, 0.55, 0.42), 0.35, 22)
area('top', (0.0, -0.1, 1.3), 1.4, 20)
area('fill', (0.9, -0.9, 0.25), 0.8, 9)

# ---- cameras ---------------------------------------------------------------
SHOTS = {
    # azimuth from the front (degrees, + turns toward the spout), elevation, distance, lens, target
    'slate': (26, 15, 0.98, 90, (0.026, 0, 0.074)),
    'oat':   (26, 15, 0.98, 90, (0.026, 0, 0.074)),
    'clay':  (26, 15, 0.98, 90, (0.026, 0, 0.074)),
    'side':  (0, 3, 1.72, 170, (0.026, 0, 0.076)),
    'top':   (18, 56, 0.98, 90, (0.026, 0, 0.088)),
    'spout': (34, 8, 0.46, 100, (0.142, 0, 0.104)),
    'handle': (-48, 14, 0.5, 100, (-0.112, 0, 0.082)),
}
az, el, dist, lens, target = SHOTS[shot]
a, e = math.radians(az), math.radians(el)
t = Vector(target)
pos = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
cam = bpy.data.cameras.new('cam'); cam.lens = lens; cam.sensor_width = 36
co = bpy.data.objects.new('cam', cam); bpy.context.collection.objects.link(co)
co.location = pos; co.rotation_euler = (t - pos).to_track_quat('-Z', 'Y').to_euler()
sc.camera = co
sc.view_settings.exposure = -1.25 + {'oat': -0.25, 'spout': 0.1, 'handle': 0.05}.get(shot, 0.0)

bpy.ops.render.render(write_still=True)
print('rendered', shot, '->', out)
