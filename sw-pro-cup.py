# PROFESSIONAL desk-cup v4 — CONNECTED handle (tips inside the wall band),
# curved revolved body, rim fillet. Connection rule: handle tips must land
# INSIDE the wall material (inner_r < tip_x < outer_r at that height).
import os, sys, math
sys.path.insert(0, os.getcwd())
from nammy_sw_utils import (connect_sw_reliable, new_mmgs_part, select_plane,
    start_sketch, end_sketch, sketch_circle, sketch_spline, sketch_polyline,
    select_axis_line_and_profile, revolve_active_selection,
    fillet_last_feature_edge, finish)

out = os.path.join(os.getcwd(), 'DeskCup_Pro.SLDPRT')

print('connecting…')
sw = connect_sw_reliable(purge=False)
doc = new_mmgs_part(sw)
print('part created')

# ---- 1. CURVED body: 24-station revolve -----------------------------------
def outer_r(t):
    """Outer radius: 44mm at base, subtle belly, 42mm at rim. Always > 40mm."""
    return 0.044 - 0.002 * t + 0.0025 * math.sin(t * math.pi)

select_plane(doc, 'Front Plane')
start_sketch(doc)
axis = doc.SketchManager.CreateLine(0.0, -0.005, 0.0, 0.0, 0.110, 0.0)
axis.ConstructionGeometry = True

N = 24
outer_pts = []
for i in range(N + 1):
    t = i / N
    outer_pts.append((outer_r(t), 0.002 + t * 0.098))
sketch_polyline(doc, outer_pts, close=False)
doc.SketchManager.CreateLine(outer_pts[-1][0], outer_pts[-1][1], 0.0,
                             0.040, 0.100, 0.0)                     # rim
doc.SketchManager.CreateLine(0.040, 0.100, 0.0, 0.040, 0.008, 0.0)  # inner wall
doc.SketchManager.CreateLine(0.040, 0.008, 0.0, 0.0, 0.008, 0.0)    # floor
doc.SketchManager.CreateLine(0.0, 0.008, 0.0, 0.0, 0.0, 0.0)        # axis touch
doc.SketchManager.CreateLine(0.0, 0.0, 0.0, outer_pts[0][0], outer_pts[0][1], 0.0)  # bottom
print('profile drawn')

ok = select_axis_line_and_profile(doc, 'Sketch1', 1)
print('axis+profile selected:', ok)
feat = revolve_active_selection(doc, 360.0)
print('revolve:', feat)

# ---- 2. CONNECTED handle: C-ring whose tips land INSIDE the wall ----------
# Wall band at handle height (y=0.055): inner 0.040, outer ≈ 0.0453.
# Handle C opens toward -X (the cup). Tips land at x ≈ 0.042-0.043 → inside.
HC = (0.038, 0.055)       # ring center just outside the outer wall
R_OUT, R_IN = 0.032, 0.019
SPAN = math.radians(80)   # C opens toward the cup

select_plane(doc, 'Front Plane')
start_sketch(doc)
outer_arc = []
for i in range(13):
    a = -SPAN + (2 * SPAN) * i / 12
    outer_arc.append((HC[0] + R_OUT * math.cos(a), HC[1] + R_OUT * math.sin(a)))
sketch_spline(doc, outer_arc)                                   # outer handle arc
tip_out_top = (HC[0] + R_OUT * math.cos(SPAN), HC[1] + R_OUT * math.sin(SPAN))
tip_in_top  = (HC[0] + R_IN  * math.cos(SPAN), HC[1] + R_IN  * math.sin(SPAN))
doc.SketchManager.CreateLine(tip_out_top[0], tip_out_top[1], 0.0,
                             tip_in_top[0], tip_in_top[1], 0.0)  # top end cap
inner_arc = []
for i in range(13):
    a = SPAN - (2 * SPAN) * i / 12
    inner_arc.append((HC[0] + R_IN * math.cos(a), HC[1] + R_IN * math.sin(a)))
sketch_spline(doc, inner_arc)                                   # inner handle arc
tip_in_bot  = (HC[0] + R_IN  * math.cos(-SPAN), HC[1] + R_IN  * math.sin(-SPAN))
tip_out_bot = (HC[0] + R_OUT * math.cos(-SPAN), HC[1] + R_OUT * math.sin(-SPAN))
doc.SketchManager.CreateLine(tip_in_bot[0], tip_in_bot[1], 0.0,
                             tip_out_bot[0], tip_out_bot[1], 0.0)  # bottom end cap
end_sketch(doc)
print('handle profile selected (tips inside wall: ',
      round(tip_in_bot[0], 4), '/', round(tip_out_bot[0], 4), ')')

# symmetric extrude: ±10mm slab through the cup wall → MERGED handle
feat2 = doc.FeatureManager.FeatureExtrusion2(
    False, False, False, 0, 0,
    0.010, 0.010,
    False, False, 0, 0, 0.0, 0.0,
    False, False, 0.0, 0.0,
    True, False, False,
    0, 0.0, False
)
print('handle extrude (merged):', feat2)

# ---- 3. FILLET the top rim (pick a point ON the rim circle) ---------------
try:
    rim = fillet_last_feature_edge(doc, 0.002, (0.041, 0.0, 0.100))
    print('rim fillet:', rim)
except Exception as e:
    print('rim fillet skipped:', str(e)[:100])

# ---- 4. SAVE + CLOSE --------------------------------------------------------
ok = finish(doc, out)
print('saved+closed:', ok, '->', out)
