# Builds the studio room, bakes its light and exports glTF plus light maps.
#
#   blender -b -P blender/build_room.py -- --light dusk [--quality draft|final] [--no-bake]
#
# Output:
#   room/room.glb                       geometry, materials (extras), shelf empties
#   room/light/<state>/<group>-<layer>.exr   light maps (linear, half float)
#   room/light/<state>/probes.json      light at the six shelf slots (order 2 harmonics)
#   room/light/<state>/light.json       layer gains, exposure and sky colours for the page
#
# Everything is in metres. Blender axes: X right, Y towards the glass wall, Z up.
import bpy, bmesh, sys, os, json, math, time, random
import numpy as np
from math import radians, sin, cos, pi, sqrt
from mathutils import Vector, Matrix, Euler

T0 = time.time()
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d):
    return argv[argv.index('--' + k) + 1] if '--' + k in argv else d
STATE = arg('light', 'dusk')
QUALITY = arg('quality', 'final')
NO_BAKE = '--no-bake' in argv
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
OUT_ROOM = os.path.join(ROOT, 'room')
OUT_LIGHT = os.path.join(OUT_ROOM, 'light', STATE)
os.makedirs(OUT_LIGHT, exist_ok=True)

# ---------------------------------------------------------------- light states
# One entry per light state. A new state is a new entry here and a new bake.
# `page` is copied into light.json and read by the web page (sky colours, gains).
STATES = {
    'dusk': {
        'sky_ramp': [  # (position on -1..1 elevation sine mapped to 0..1, linear rgb)
            (0.00, (0.010, 0.012, 0.020)),
            (0.47, (0.030, 0.026, 0.040)),
            (0.500, (1.30, 0.80, 0.42)),
            (0.520, (1.00, 0.36, 0.13)),
            (0.550, (0.40, 0.14, 0.24)),
            (0.600, (0.07, 0.11, 0.36)),
            (0.78, (0.012, 0.030, 0.14)),
            (1.00, (0.010, 0.022, 0.10)),
        ],
        'sky_strength': 1.0,
        'sun_dir': (0.74, -0.66, -0.085),   # direction the light travels
        'sun_color': (1.0, 0.42, 0.14),
        'sun_energy': 2.2,
        'sun_angle': 9.0,
        'lamp_color': (1.0, 0.50, 0.19),
        'lamp_energy': 26.0,                 # emission strength of the globe
        'screen_color': (0.30, 0.50, 1.0),
        'screen_energy': 3.0,
        'page': {
            'exposure': 1.0,
            'interior': 5.0,     # lifts all baked light against the live sky, like a longer exposure indoors
            'gain': {'sky': [1, 1, 1], 'sun': [0.85, 0.85, 0.85], 'lamp': [0.8, 0.8, 0.8], 'screen': [1.0, 1.0, 1.0]},
            'sky': {
                'zenith': [0.012, 0.030, 0.14], 'high': [0.07, 0.11, 0.36],
                'mid': [0.40, 0.14, 0.24], 'low': [1.00, 0.36, 0.13],
                'horizon': [1.30, 0.80, 0.42], 'haze': [0.16, 0.10, 0.11],
            },
        },
    },
}
CFG = STATES[STATE]
LAYERS = ['sky', 'sun', 'lamp', 'screen']
Q = {
    'draft': {'size': {'shell': {'sky': 512, 'sun': 512, 'lamp': 256, 'screen': 256},
                       'props': {'sky': 512, 'sun': 512, 'lamp': 512, 'screen': 256}},
              'samples': {'sky': 48, 'sun': 16, 'lamp': 32, 'screen': 24}},
    # sized so the whole job stays under ten minutes on an RTX 2060 Super; the denoiser does the rest
    # Decoding in the browser costs about 160 ms per megapixel, so maps are only as large as the
    # light needs: soft sky and sun light at 1024, the lamp's sharper shadows on the desk at 2048.
    'final': {'size': {'shell': {'sky': 1024, 'sun': 1024, 'lamp': 1024, 'screen': 512},
                       'props': {'sky': 1024, 'sun': 1024, 'lamp': 2048, 'screen': 1024}},
              'samples': {'sky': 512, 'sun': 256, 'lamp': 320, 'screen': 256}},
}[QUALITY]

# ---------------------------------------------------------------- scene reset
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
COL = scene.collection

def log(*a):
    print('[room %6.1fs]' % (time.time() - T0), *a, flush=True)

# ---------------------------------------------------------------- materials
def material(name, color, kind='plain', spec=0.0, rough=0.5, emit=None, double=False):
    m = bpy.data.materials.new(name)
    if m.node_tree is None:
        m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    if emit is None:
        sh = nt.nodes.new('ShaderNodeBsdfDiffuse')
        sh.inputs['Color'].default_value = (*color, 1)
    else:
        sh = nt.nodes.new('ShaderNodeEmission')
        sh.inputs['Color'].default_value = (*color, 1)
        sh.inputs['Strength'].default_value = 0.0
        sh.name = 'emit'
    nt.links.new(sh.outputs[0], out.inputs['Surface'])
    img = nt.nodes.new('ShaderNodeTexImage')
    img.name = 'bake'
    nt.nodes.active = img
    m['kind'] = kind
    m['albedo'] = [float(c) for c in color]
    m['spec'] = float(spec)
    m['rough'] = float(rough)
    m['double'] = 1 if double else 0
    m.use_backface_culling = not double
    return m

M = {
    'floor':    material('floor', (0.200, 0.125, 0.075), 'floor', spec=0.26, rough=0.8),
    'wall':     material('wall', (0.100, 0.103, 0.115), 'wall', spec=0.0),
    'ceiling':  material('ceiling', (0.200, 0.200, 0.210), 'plain'),
    'wood':     material('wood', (0.230, 0.125, 0.062), 'wood', spec=0.16, rough=0.6),
    'graphite': material('graphite', (0.036, 0.038, 0.044), 'metal', spec=0.55, rough=0.4),
    'mullion':  material('mullion', (0.016, 0.016, 0.019), 'metal', spec=0.3, rough=0.5),
    'bezel':    material('bezel', (0.012, 0.012, 0.015), 'metal', spec=0.8, rough=0.3),
    'alu':      material('alu', (0.115, 0.118, 0.128), 'metal', spec=0.5, rough=0.45),
    'fabric':   material('fabric', (0.070, 0.073, 0.085), 'plain'),
    'leather':  material('leather', (0.330, 0.120, 0.038), 'plain', spec=0.25, rough=0.5),
    'pot':      material('pot', (0.055, 0.056, 0.062), 'plain', spec=0.2, rough=0.5),
    'leaf':     material('leaf', (0.030, 0.062, 0.030), 'leaf', spec=0.15, rough=0.5, double=True),
    'lampglow': material('lampglow', CFG['lamp_color'], 'emit', emit=True),
    'screen':   material('screen', CFG['screen_color'], 'screen', emit=True),
    'glass':    material('glass', (0.0, 0.0, 0.0), 'glass'),
    'probe':    material('probe', (0.8, 0.8, 0.8), 'probe'),
}

# ---------------------------------------------------------------- geometry helpers
def xform(loc=(0, 0, 0), rot=(0, 0, 0), size=(1, 1, 1)):
    return Matrix.Translation(Vector(loc)) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*size, 1))

def add_box(bm, size, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, seg=2):
    r = bmesh.ops.create_cube(bm, size=1.0, matrix=xform(loc, rot, size))
    if bevel > 0:
        edges = list({e for v in r['verts'] for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, offset_type='OFFSET', segments=seg,
                        profile=0.5, affect='EDGES')

def add_cyl(bm, r1, r2, h, loc=(0, 0, 0), rot=(0, 0, 0), seg=32):
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r1, radius2=r2,
                          depth=h, matrix=xform(loc, rot))

def add_sphere(bm, r, loc=(0, 0, 0), u=32, v=16):
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r, matrix=xform(loc))

def add_quad(bm, pts, facing):
    vs = [bm.verts.new(p) for p in pts]
    f = bm.faces.new(vs)
    f.normal_update()
    if f.normal.dot(Vector(facing)) < 0:
        f.normal_flip()

def make(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), group='props', smooth=35.0, parent=None, recalc=True):
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=radians(smooth))
    me.uv_layers.new(name='UVMap')
    ob = bpy.data.objects.new(name, me)
    COL.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = rot
    ob['group'] = group
    if parent:
        ob.parent = parent
    return ob

# ---------------------------------------------------------------- room shell
RX, RY0, RY1, RH = 4.5, -4.0, 3.5, 3.2   # half width, back wall, glass wall, height

def build_shell():
    def plane(name, pts, facing, mat, nx=1, ny=1):
        bm = bmesh.new()
        add_quad(bm, pts, facing)
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=3, use_grid_fill=True)
        return make(name, bm, mat, group='shell', smooth=None, recalc=False)
    plane('floor', [(-RX, RY0, 0), (RX, RY0, 0), (RX, RY1, 0), (-RX, RY1, 0)], (0, 0, 1), M['floor'])
    plane('ceiling', [(-RX, RY0, RH), (RX, RY0, RH), (RX, RY1, RH), (-RX, RY1, RH)], (0, 0, -1), M['ceiling'])
    plane('wall-left', [(-RX, RY0, 0), (-RX, RY1, 0), (-RX, RY1, RH), (-RX, RY0, RH)], (1, 0, 0), M['wall'])
    plane('wall-right', [(RX, RY0, 0), (RX, RY1, 0), (RX, RY1, RH), (RX, RY0, RH)], (-1, 0, 0), M['wall'])
    plane('wall-back', [(-RX, RY0, 0), (RX, RY0, 0), (RX, RY0, RH), (-RX, RY0, RH)], (0, 1, 0), M['wall'])
    # glass pane: position reference for the page, never baked
    bm = bmesh.new()
    add_quad(bm, [(-RX, RY1, 0), (RX, RY1, 0), (RX, RY1, RH), (-RX, RY1, RH)], (0, -1, 0))
    g = make('glass', bm, M['glass'], group='none', smooth=None, recalc=False)
    g.hide_render = True
    # mullions: thin dark bars, floor to ceiling, plus head and sill rails
    bm = bmesh.new()
    n = 6
    for k in range(n + 1):
        x = -RX + 2 * RX * k / n
        add_box(bm, (0.045, 0.11, RH), (x, RY1 - 0.005, RH / 2))
    add_box(bm, (2 * RX, 0.11, 0.07), (0, RY1 - 0.005, 0.035))
    add_box(bm, (2 * RX, 0.11, 0.09), (0, RY1 - 0.005, RH - 0.045))
    make('mullions', bm, M['mullion'], smooth=None)

# ---------------------------------------------------------------- desk, monitor, laptop, lamp
DESK = Vector((-1.3, 2.25, 0.0))
DESK_H = 0.74
SCREEN_W, SCREEN_H, SCREEN_R = 0.90, 0.90 * 9 / 16, 3.0
HEAD = Vector((DESK.x, 2.47, DESK_H + 0.115 + SCREEN_H / 2))

def build_desk():
    bm = bmesh.new()
    add_box(bm, (2.0, 0.82, 0.04), (0, 0, DESK_H - 0.02), bevel=0.005, seg=2)
    make('desk-top', bm, M['wood'], loc=DESK)
    bm = bmesh.new()
    for sx in (-0.9, 0.9):
        for sy in (-0.35, 0.35):
            add_box(bm, (0.03, 0.03, DESK_H - 0.04), (sx, sy, (DESK_H - 0.04) / 2))
        add_box(bm, (0.03, 0.73, 0.03), (sx, 0, 0.015))
        add_box(bm, (0.03, 0.73, 0.03), (sx, 0, DESK_H - 0.055))
    add_box(bm, (1.8, 0.02, 0.07), (0, 0.33, DESK_H - 0.075))
    make('desk-frame', bm, M['graphite'], loc=DESK, smooth=None)

def curve_y(x):   # screen surface, concave towards the viewer (who sits at -Y)
    return -(SCREEN_R - sqrt(SCREEN_R * SCREEN_R - x * x))

def build_monitor():
    n = 32
    bz = 0.009                                   # bezel
    W, H = SCREEN_W + 2 * bz, SCREEN_H + 2 * bz
    # head: curved slab with a soft bulge at the back
    bm = bmesh.new()
    cols = []
    for i in range(n + 1):
        x = -W / 2 + W * i / n
        yf = curve_y(x)
        yb = yf + 0.016 + 0.034 * math.exp(-(x / 0.24) ** 2)
        cols.append([bm.verts.new((x, yf, -H / 2)), bm.verts.new((x, yf, H / 2)),
                     bm.verts.new((x, yb, H / 2 - 0.02)), bm.verts.new((x, yb, -H / 2 + 0.02))])
    for a, b in zip(cols[:-1], cols[1:]):
        for k in range(4):
            bm.faces.new([a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]])
    bm.faces.new(cols[0])
    bm.faces.new(cols[-1][::-1])
    head = make('monitor-head', bm, M['bezel'], loc=HEAD, smooth=50)
    # screen: the surface the page shows through. 1 mm in front of the bezel face.
    bm = bmesh.new()
    prev = None
    for i in range(n + 1):
        x = -SCREEN_W / 2 + SCREEN_W * i / n
        y = curve_y(x) - 0.001
        cur = [bm.verts.new((x, y, -SCREEN_H / 2)), bm.verts.new((x, y, SCREEN_H / 2))]
        if prev:
            f = bm.faces.new([prev[0], prev[1], cur[1], cur[0]])
        prev = cur
    for f in bm.faces:
        f.normal_update()
        if f.normal.y > 0:
            f.normal_flip()
    scr = make('monitor-screen', bm, M['screen'], group='none', smooth=180, recalc=False)
    scr.parent = head
    # stand
    bm = bmesh.new()
    neck_top = HEAD.z - 0.02
    add_box(bm, (0.07, 0.025, neck_top - DESK_H), (0, 0.075, (neck_top - DESK_H) / 2 + 0.0), bevel=0.004)
    add_box(bm, (0.09, 0.06, 0.09), (0, 0.045, neck_top - DESK_H - 0.03), bevel=0.004)
    add_box(bm, (0.30, 0.21, 0.012), (0, 0.03, 0.006), bevel=0.004)
    make('monitor-stand', bm, M['graphite'], loc=(HEAD.x, HEAD.y, DESK_H))
    # keyboard and closed laptop
    bm = bmesh.new()
    add_box(bm, (0.36, 0.125, 0.012), (0, 0, 0.006), bevel=0.004)
    make('keyboard', bm, M['graphite'], loc=(DESK.x, 2.06, DESK_H))
    build_laptop()

# The open laptop: the second screen. It shows the teaching hub, a real page like the monitor.
# The lid's origin is the centre of its screen (room/screen.js expects that); the page scales the lid
# in height to the window's proportions and keeps its bottom edge on the hinge.
LAPTOP = Vector((DESK.x + 0.70, 2.15, DESK_H))
LAPTOP_TURN = radians(-16)                 # turned a little towards the visitor at the desk
LID_LEAN = radians(-19)                    # leaned back from upright
LAP_W, LAP_D, LAP_T = 0.31, 0.215, 0.013
LSCR_W, LSCR_H = 0.284, 0.284 * 9 / 16
LID_TOP, LID_BOT, LID_T = 0.011, 0.030, 0.006

def build_laptop():
    rz = Matrix.Rotation(LAPTOP_TURN, 4, 'Z')
    bm = bmesh.new()
    add_box(bm, (LAP_W, LAP_D, LAP_T), (0, 0, LAP_T / 2), bevel=0.004, seg=3)
    make('laptop', bm, M['alu'], loc=LAPTOP, rot=(0, 0, LAPTOP_TURN))
    bm = bmesh.new()
    add_box(bm, (0.272, 0.098, 0.0012), (0, 0.040, LAP_T + 0.0006))     # keys
    add_box(bm, (0.105, 0.064, 0.0010), (0, -0.058, LAP_T + 0.0005))    # trackpad
    make('laptop-deck', bm, M['graphite'], loc=LAPTOP, rot=(0, 0, LAPTOP_TURN), smooth=None)
    # lid, built around the screen centre: x across, z up the screen, the screen faces -y
    h = LSCR_H + LID_TOP + LID_BOT
    zc = (LID_TOP - LID_BOT) / 2
    hinge_base = Vector((0, LAP_D / 2 - 0.004, LAP_T))
    hinge_lid = Vector((0, LID_T / 2, -LSCR_H / 2 - LID_BOT))
    rot = Euler((LID_LEAN, 0, LAPTOP_TURN))
    loc = LAPTOP + rz.to_3x3() @ hinge_base - rot.to_matrix() @ hinge_lid
    bm = bmesh.new()
    add_box(bm, (LAP_W, LID_T, h), (0, LID_T / 2, zc), bevel=0.003, seg=2)
    lid = make('laptop-lid', bm, M['alu'], loc=loc, rot=rot)
    bm = bmesh.new()
    add_box(bm, (LAP_W - 0.008, 0.0008, h - 0.008), (0, -0.0004, zc))
    bez = make('laptop-bezel', bm, M['bezel'], smooth=None)
    bez.parent = lid
    bm = bmesh.new()
    y = -0.0012
    add_quad(bm, [(-LSCR_W / 2, y, -LSCR_H / 2), (LSCR_W / 2, y, -LSCR_H / 2), (LSCR_W / 2, y, LSCR_H / 2), (-LSCR_W / 2, y, LSCR_H / 2)], (0, -1, 0))
    scr = make('laptop-screen', bm, M['screen'], group='none', smooth=None, recalc=False)
    scr.parent = lid

LAMP = Vector((DESK.x - 0.74, 2.40, DESK_H))
GLOBE_R = 0.088
GLOBE_Z = 0.012 + 0.30 + GLOBE_R * 0.86

def build_lamp():
    bm = bmesh.new()
    add_cyl(bm, 0.075, 0.07, 0.012, (0, 0, 0.006), seg=48)
    add_cyl(bm, 0.0065, 0.0065, 0.30, (0, 0, 0.012 + 0.15), seg=16)
    add_cyl(bm, 0.03, 0.045, 0.02, (0, 0, 0.012 + 0.30), seg=32)
    make('lamp', bm, M['graphite'], loc=LAMP, smooth=40)
    bm = bmesh.new()
    add_sphere(bm, GLOBE_R, (0, 0, 0), 40, 20)
    make('lamp-globe', bm, M['lampglow'], loc=LAMP + Vector((0, 0, GLOBE_Z)), group='none', smooth=180)

# ---------------------------------------------------------------- chairs
def build_chair():
    loc, rot = (-0.78, 1.38, 0.0), (0, 0, radians(-28))
    bm = bmesh.new()
    # one continuous shell: seat, a soft bend, then the back. Side profile as (y, z), front lip first.
    prof = [(0.25, 0.445), (0.21, 0.468), (0.06, 0.462), (-0.09, 0.455), (-0.185, 0.468), (-0.243, 0.525),
            (-0.268, 0.63), (-0.292, 0.76), (-0.312, 0.875), (-0.318, 0.925)]
    pts = []
    for i in range(len(prof) - 1):
        p0, p1, p2, p3 = prof[max(i - 1, 0)], prof[i], prof[i + 1], prof[min(i + 2, len(prof) - 1)]
        for k in range(4):
            t = k / 4
            pts.append(tuple(0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t
                                    + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t ** 3) for j in range(2)))
    pts.append(prof[-1])
    nu, rows = 12, []
    for i, (y, z) in enumerate(pts):
        s = i / (len(pts) - 1)
        a, b = pts[max(i - 1, 0)], pts[min(i + 1, len(pts) - 1)]
        tan = Vector((0, b[0] - a[0], b[1] - a[1])).normalized()
        nrm = Vector((0, -tan.z, tan.y))                    # towards the sitter: up on the seat, forward on the back
        if nrm.z < 0 and s < 0.5:
            nrm = -nrm
        half = 0.25 - 0.03 * s
        half *= sqrt(max(1 - max(0.0, (s - 0.86) / 0.14) ** 2 * 0.55, 0.05)) * (1 - 0.25 * max(0.0, (0.06 - s) / 0.06) ** 2)
        curl = 0.030 + 0.050 * min(1.0, max(0.0, (s - 0.35) / 0.3))
        row = []
        for j in range(nu + 1):
            u = j / nu * 2 - 1
            row.append(bm.verts.new(Vector((u * half, y, z)) + nrm * (curl * u * u)))
        if rows:
            for j in range(nu):
                bm.faces.new([rows[-1][j], rows[-1][j + 1], row[j + 1], row[j]])
        rows.append(row)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.026)
    make('chair-seat', bm, M['fabric'], loc=loc, rot=rot, smooth=60)
    bm = bmesh.new()
    add_box(bm, (0.16, 0.20, 0.016), (0, 0.0, 0.428), bevel=0.004)
    add_cyl(bm, 0.022, 0.022, 0.33, (0, 0, 0.262), seg=20)
    add_cyl(bm, 0.035, 0.035, 0.06, (0, 0, 0.09), seg=20)
    for k in range(5):
        a = radians(18 + 72 * k)
        add_box(bm, (0.30, 0.036, 0.022), (0.15 * cos(a), 0.15 * sin(a), 0.075), rot=(0, 0, a))
        add_sphere(bm, 0.026, (0.295 * cos(a), 0.295 * sin(a), 0.026), 12, 8)
    make('chair-base', bm, M['graphite'], loc=loc, rot=rot, smooth=40)

def build_lounge():
    loc, rot = (1.45, -0.55, 0.0), (0, 0, radians(32))
    bm = bmesh.new()
    add_box(bm, (0.74, 0.70, 0.17), (0, 0.02, 0.335), bevel=0.05, seg=4)
    add_box(bm, (0.74, 0.17, 0.52), (0, -0.37, 0.60), rot=(radians(-17), 0, 0), bevel=0.05, seg=4)
    make('lounge-seat', bm, M['leather'], loc=loc, rot=rot, smooth=60)
    bm = bmesh.new()
    for sx in (-0.4, 0.4):
        add_box(bm, (0.035, 0.84, 0.014), (sx, -0.02, 0.007))
        add_box(bm, (0.035, 0.84, 0.014), (sx, -0.02, 0.50))
        add_box(bm, (0.035, 0.014, 0.50), (sx, 0.393, 0.25))
        add_box(bm, (0.035, 0.014, 0.50), (sx, -0.433, 0.25))
    add_box(bm, (0.80, 0.03, 0.014), (0, 0.30, 0.243))
    add_box(bm, (0.80, 0.03, 0.014), (0, -0.28, 0.243))
    make('lounge-frame', bm, M['graphite'], loc=loc, rot=rot, smooth=None)

# ---------------------------------------------------------------- plant
def build_plant():
    loc = (2.75, 2.80, 0.0)
    bm = bmesh.new()
    add_cyl(bm, 0.17, 0.215, 0.46, (0, 0, 0.23), seg=40)
    make('plant-pot', bm, M['pot'], loc=loc, smooth=40)
    rnd = random.Random(11)
    bm = bmesh.new()
    n = 13
    for k in range(n):
        az = k * 2.39996 + rnd.uniform(-0.25, 0.25)
        t = k / (n - 1)
        reach = 0.22 + 0.50 * (1 - t) + rnd.uniform(-0.05, 0.05)
        top = 0.95 + 0.95 * t + rnd.uniform(-0.06, 0.06)
        d = Vector((cos(az), sin(az), 0))
        side = Vector((-sin(az), cos(az), 0))
        p0 = Vector((0, 0, 0.44)) + d * 0.03
        p1 = d * (reach * 0.18) + Vector((0, 0, top * 1.02))
        p2 = d * reach + Vector((0, 0, top * (0.86 - 0.10 * (1 - t))))
        size = 0.085 + 0.05 * rnd.random()
        prev = None
        m = 14
        for i in range(m + 1):
            s = i / m
            p = (1 - s) ** 2 * p0 + 2 * s * (1 - s) * p1 + s * s * p2
            tan = (2 * (1 - s) * (p1 - p0) + 2 * s * (p2 - p1)).normalized()
            nrm = side.cross(tan).normalized()
            if s < 0.42:
                w, fold = 0.006, 0.0
            else:
                u = (s - 0.42) / 0.58
                w = size * (sin(pi * min(u * 1.02, 1.0)) ** 0.55) * (1 - 0.35 * u) + 0.003
                fold = 0.22 * w
            cur = [bm.verts.new(p - side * w + nrm * fold), bm.verts.new(p), bm.verts.new(p + side * w + nrm * fold)]
            if prev:
                bm.faces.new([prev[0], prev[1], cur[1], cur[0]])
                bm.faces.new([prev[1], prev[2], cur[2], cur[1]])
            prev = cur
    make('plant-leaves', bm, M['leaf'], loc=loc, smooth=180, recalc=False)

# ---------------------------------------------------------------- shelf
SHELF_Y0, SHELF_BAY, SHELF_D = 3.15, 0.58, 0.30
SHELF_Z0, SHELF_Z1 = 1.02, 1.52
SLOTS = []

def build_shelf():
    x1 = RX
    xc = x1 - SHELF_D / 2
    length = SHELF_BAY * 6
    yc = SHELF_Y0 - length / 2
    bm = bmesh.new()
    add_box(bm, (SHELF_D, length + 0.04, 0.032), (xc, yc, SHELF_Z0 - 0.016), bevel=0.003)
    add_box(bm, (SHELF_D, length + 0.04, 0.032), (xc, yc, SHELF_Z1 + 0.016), bevel=0.003)
    add_box(bm, (0.012, length, SHELF_Z1 - SHELF_Z0), (x1 - 0.006, yc, (SHELF_Z0 + SHELF_Z1) / 2))
    make('shelf-wood', bm, M['wood'])
    bm = bmesh.new()
    for k in range(7):
        add_box(bm, (SHELF_D - 0.02, 0.014, SHELF_Z1 - SHELF_Z0), (xc - 0.004, SHELF_Y0 - SHELF_BAY * k, (SHELF_Z0 + SHELF_Z1) / 2))
    make('shelf-dividers', bm, M['graphite'], smooth=None)
    for k in range(6):
        e = bpy.data.objects.new('shelf-%d' % (k + 1), None)
        e.empty_display_size = 0.1
        e.location = (xc - 0.01, SHELF_Y0 - SHELF_BAY * (k + 0.5), SHELF_Z0)
        e.rotation_euler = (0, 0, radians(-90))   # local front (-Y) faces the room
        COL.objects.link(e)
        SLOTS.append(e)

# ---------------------------------------------------------------- bookcase
# A tall bookcase on the right wall, behind the armchair, clear of the window. Five compartments,
# empties case-1 (top) to case-5 (bottom) at the middle of each compartment floor. Books and personal
# objects are built in code from content/ (room/bookcase.js); the empty's `width` says how much room there is.
CASE_Y, CASE_W, CASE_D, CASE_H = -1.08, 1.10, 0.36, 2.10
CASE_PLINTH, CASE_BOARD, CASE_ROWS = 0.07, 0.025, 5
CASE_GAP = (CASE_H - CASE_PLINTH - CASE_BOARD * (CASE_ROWS + 1)) / CASE_ROWS

def build_bookcase():
    x1 = RX
    x0 = x1 - CASE_D
    xc = (x0 + x1) / 2
    side = 0.024
    inner = CASE_W - 2 * side
    bm = bmesh.new()
    for s in (-1, 1):
        add_box(bm, (CASE_D, side, CASE_H), (xc, CASE_Y + s * (CASE_W - side) / 2, CASE_H / 2), bevel=0.002)
    for k in range(CASE_ROWS + 1):
        z = CASE_PLINTH + k * (CASE_GAP + CASE_BOARD) + CASE_BOARD / 2
        d = CASE_D - (0.0 if k in (0, CASE_ROWS) else 0.02)
        add_box(bm, (d, inner, CASE_BOARD), (x1 - d / 2, CASE_Y, z), bevel=0.002)
    make('case-wood', bm, M['wood'])
    bm = bmesh.new()
    add_box(bm, (0.012, inner, CASE_H - CASE_PLINTH), (x1 - 0.006, CASE_Y, CASE_PLINTH + (CASE_H - CASE_PLINTH) / 2))
    add_box(bm, (CASE_D - 0.03, inner, CASE_PLINTH), (x1 - (CASE_D - 0.03) / 2, CASE_Y, CASE_PLINTH / 2))
    make('case-back', bm, M['graphite'], smooth=None)
    for r in range(CASE_ROWS):
        k = CASE_ROWS - 1 - r                    # case-1 is the top compartment
        z = CASE_PLINTH + CASE_BOARD + k * (CASE_GAP + CASE_BOARD)
        e = bpy.data.objects.new('case-%d' % (r + 1), None)
        e.empty_display_size = 0.1
        e.location = (x0 + 0.17, CASE_Y, z)
        e.rotation_euler = (0, 0, radians(-90))   # like the shelf: local front (-Y) faces the room
        e['width'] = round(inner - 0.02, 3)
        e['height'] = round(CASE_GAP, 3)
        COL.objects.link(e)
        SLOTS.append(e)

def build_probes():
    # small white spheres at the slots. Their baked light becomes probes.json.
    nu, nv = 24, 12
    n = len(SLOTS)
    obs = []
    for k, e in enumerate(SLOTS):
        bm = bmesh.new()
        uvl = bm.loops.layers.uv.new('UVMap')
        grid = {}
        for j in range(nv + 1):
            th = 0.02 + (pi - 0.04) * j / nv
            for i in range(nu + 1):
                ph = 2 * pi * i / nu
                grid[i, j] = bm.verts.new((0.05 * sin(th) * cos(ph), 0.05 * sin(th) * sin(ph), -0.05 * cos(th)))
        for j in range(nv):
            for i in range(nu):
                ids = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                f = bm.faces.new([grid[q] for q in ids])
                for loop, q in zip(f.loops, ids):
                    loop[uvl].uv = ((k + q[0] / nu) / n, q[1] / nv)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        me = bpy.data.meshes.new('probe-%d' % (k + 1))
        bm.to_mesh(me)
        bm.free()
        me.materials.append(M['probe'])
        for p in me.polygons:
            p.use_smooth = True
        ob = bpy.data.objects.new(me.name, me)
        COL.objects.link(ob)
        ob.location = e.location + Vector((0, 0, 0.13))
        ob['group'] = 'probe'
        obs.append(ob)
    return obs

# ---------------------------------------------------------------- lights
def build_lights():
    w = bpy.data.worlds.new('sky')
    scene.world = w
    if w.node_tree is None:
        w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    mp = nt.nodes.new('ShaderNodeMapRange')
    mp.inputs['From Min'].default_value = -1.0
    mp.inputs['From Max'].default_value = 1.0
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    els = ramp.color_ramp.elements
    stops = CFG['sky_ramp']
    while len(els) < len(stops):
        els.new(0.5)
    for e, (pos, col) in zip(els, stops):
        e.position = pos
        e.color = (*col, 1)
    bg = nt.nodes.new('ShaderNodeBackground')
    bg.name = 'bg'
    out = nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], mp.inputs['Value'])
    nt.links.new(mp.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    nt.links.new(bg.outputs[0], out.inputs['Surface'])
    sd = bpy.data.lights.new('sun', 'SUN')
    sd.color = CFG['sun_color']
    sd.angle = radians(CFG['sun_angle'])
    so = bpy.data.objects.new('sun', sd)
    COL.objects.link(so)
    so.rotation_euler = Vector(CFG['sun_dir']).normalized().to_track_quat('-Z', 'Y').to_euler()
    return bg, sd

def set_layer(layer, bg, sun):
    bg.inputs['Strength'].default_value = CFG['sky_strength'] if layer == 'sky' else 0.0
    sun.energy = CFG['sun_energy'] if layer == 'sun' else 0.0
    M['lampglow'].node_tree.nodes['emit'].inputs['Strength'].default_value = CFG['lamp_energy'] if layer == 'lamp' else 0.0
    M['screen'].node_tree.nodes['emit'].inputs['Strength'].default_value = CFG['screen_energy'] if layer == 'screen' else 0.0

# ---------------------------------------------------------------- bake
def setup_cycles():
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    used = 'CPU'
    for t in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = t
            prefs.get_devices()
            if any(d.type == t for d in prefs.devices):
                used = t
                break
        except Exception as e:
            log('device', t, 'not available', e)
    for d in prefs.devices:
        d.use = d.type != 'CPU'
    c = scene.cycles
    c.device = 'GPU' if used != 'CPU' else 'CPU'
    c.max_bounces = 8
    c.diffuse_bounces = 5
    c.sample_clamp_indirect = 8.0
    c.use_adaptive_sampling = False
    c.use_denoising = True
    try:
        c.denoiser = 'OPENIMAGEDENOISE'
    except Exception:
        pass
    scene.render.bake.margin = 3
    scene.view_settings.view_transform = 'Standard'
    log('cycles device', used, [d.name for d in prefs.devices if d.use])

def select(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

def unwrap(objs):
    select(objs)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=radians(66), island_margin=0.006, area_weight=0.0,
                             correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')

def save_exr(img, path):
    s = scene.render.image_settings
    s.file_format = 'OPEN_EXR'
    s.color_mode = 'RGB'
    s.color_depth = '16'
    s.exr_codec = 'DWAA'      # lossy but visually clean, a fraction of the size of ZIP
    s.quality = 95            # DWA compression level follows the quality setting
    img.save_render(path, scene=scene)

def bake_group(name, objs, layer, size, samples):
    img = bpy.data.images.new('%s-%s' % (name, layer), size, size, alpha=False, float_buffer=True)
    mats = {m for o in objs for m in o.data.materials}
    for m in mats:
        m.node_tree.nodes['bake'].image = img
        m.node_tree.nodes.active = m.node_tree.nodes['bake']
    scene.cycles.samples = samples
    scene.render.bake.margin = max(2, size // 340)
    select(objs)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=False,
                        margin=scene.render.bake.margin)
    return img

def fit_probes(img, n):
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)[:, :, :3]
    cw = w // n
    out = []
    for k in range(n):
        rows, vals, wts = [], [], []
        for y in range(1, h - 1):
            th = 0.02 + (pi - 0.04) * (y + 0.5) / h
            for x in range(cw):
                ph = 2 * pi * (x + 0.5) / cw
                bx, by, bz = sin(th) * cos(ph), sin(th) * sin(ph), -cos(th)
                X, Y, Z = bx, bz, -by     # to the page's axes (Y up)
                rows.append([1, X, Y, Z, X * Y, Y * Z, 3 * Z * Z - 1, X * Z, X * X - Y * Y])
                vals.append(px[y, k * cw + x])
                wts.append(sqrt(sin(th)))
        A = np.array(rows) * np.array(wts)[:, None]
        B = np.array(vals) * np.array(wts)[:, None]
        coef, *_ = np.linalg.lstsq(A, B, rcond=None)
        out.append([[round(float(v), 5) for v in row] for row in coef])
    return out

# ---------------------------------------------------------------- run
build_shell()
build_desk()
build_monitor()
build_lamp()
build_chair()
build_lounge()
build_plant()
build_shelf()
build_bookcase()
probes = build_probes()
bg, sun = build_lights()
bpy.context.view_layer.update()

groups = {
    'shell': [o for o in scene.objects if o.type == 'MESH' and o.get('group') == 'shell'],
    'props': [o for o in scene.objects if o.type == 'MESH' and o.get('group') == 'props'],
}
for name, objs in groups.items():
    unwrap(objs)
    for o in objs:
        o['atlas'] = name
log('built', len(scene.objects), 'objects')

if not NO_BAKE:
    setup_cycles()
    probe_data = {e.name: {} for e in SLOTS}
    for layer in LAYERS:
        set_layer(layer, bg, sun)
        for p in probes:
            p.hide_render = True
        for name, objs in groups.items():
            t = time.time()
            size = Q['size'][name][layer]
            img = bake_group(name, objs, layer, size, Q['samples'][layer])
            save_exr(img, os.path.join(OUT_LIGHT, '%s-%s.exr' % (name, layer)))
            bpy.data.images.remove(img)
            log('baked', name, layer, size, 'px in %.1fs' % (time.time() - t))
        for p in probes:
            p.hide_render = False
        img = bake_group('probe', probes, layer, 32 * len(SLOTS), max(64, Q['samples'][layer] // 2))
        fit = fit_probes(img, len(SLOTS))   # one column of 32 px per probe; uv v spans the full image height
        for e, c in zip(SLOTS, fit):
            probe_data[e.name][layer] = c
        bpy.data.images.remove(img)
        log('probes', layer)
    with open(os.path.join(OUT_LIGHT, 'probes.json'), 'w') as f:
        json.dump(probe_data, f)
    page = dict(CFG['page'])
    page['state'] = STATE
    page['layers'] = LAYERS
    page['sunDir'] = [CFG['sun_dir'][0], CFG['sun_dir'][2], -CFG['sun_dir'][1]]
    page['lampColor'] = list(CFG['lamp_color'])
    page['screenColor'] = list(CFG['screen_color'])
    with open(os.path.join(OUT_LIGHT, 'light.json'), 'w') as f:
        json.dump(page, f, indent=1)

# export (probe spheres stay out of the file)
for p in probes:
    bpy.data.objects.remove(p)
bpy.data.objects.remove(bpy.data.objects['sun'])
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(
    filepath=os.path.join(OUT_ROOM, 'room.glb'), export_format='GLB', export_apply=True,
    export_extras=True, export_yup=True, export_cameras=False, export_lights=False,
    export_animations=False, export_normals=True, export_texcoords=True)
log('exported room.glb, done')
