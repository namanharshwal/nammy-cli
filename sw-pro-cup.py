# PROFESSIONAL desk-cup — fine-polyline curved revolve + handle + fillet.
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

# ---- 1. CURVED body: fine-polyline revolve (24 stations, smooth curve) ----
select_plane(doc, 'Front Plane')
start_sketch(doc)
axis = doc.SketchManager.CreateLine(0.0, -0.005, 0.0, 0.0, 0.110, 0.0)
axis.ConstructionGeometry = True

N = 24
outer_pts = []
for i in range(N + 1):
    t = i / N
    r = 0.044 - 0.002 * t + 0.0025 * math.sin(t * math.pi)  # tapered belly, always > 0.040
    y = 0.002 + t * 0.098
    outer_pts.append((r, y))
sketch_polyline(doc, outer_pts, close=False)
doc.SketchManager.CreateLine(outer_pts[-1][0], outer_pts[-1][1], 0.0,
                             0.040, 0.100, 0.0)
doc.SketchManager.CreateLine(0.040, 0.100, 0.0, 0.040, 0.008, 0.0)
doc.SketchManager.CreateLine(0.040, 0.008, 0.0, 0.0, 0.008, 0.0)
doc.SketchManager.CreateLine(0.0, 0.008, 0.0, 0.0, 0.0, 0.0)
doc.SketchManager.CreateLine(0.0, 0.0, 0.0, outer_pts[0][0], outer_pts[0][1], 0.0)
print('profile drawn (24-station curve)')

ok = select_axis_line_and_profile(doc, 'Sketch1', 1)
print('axis+profile selected:', ok)
feat = revolve_active_selection(doc, 360.0)
print('revolve:', feat)

# ---- 2. HANDLE: splined arc-ring profile, symmetric extrude ---------------
def arc_points(cx, cy, r, a1, a2, n=10):
    return [(cx + r * math.cos(a1 + (a2 - a1) * i / n),
             cy + r * math.sin(a1 + (a2 - a1) * i / n)) for i in range(n + 1)]

select_plane(doc, 'Front Plane')
start_sketch(doc)
HC = (0.052, 0.055)
R_OUT, R_IN = 0.028, 0.016
half = math.pi / 3
outer_pts_h = arc_points(HC[0], HC[1], R_OUT, -half, half)
inner_pts_h = arc_points(HC[0], HC[1], R_IN, half, -half)
sketch_spline(doc, outer_pts_h)
doc.SketchManager.CreateLine(
    HC[0] + R_OUT * math.cos(half), HC[1] + R_OUT * math.sin(half), 0.0,
    HC[0] + R_IN * math.cos(half), HC[1] + R_IN * math.sin(half), 0.0)
sketch_spline(doc, inner_pts_h)
doc.SketchManager.CreateLine(
    HC[0] + R_IN * math.cos(-half), HC[1] + R_IN * math.sin(-half), 0.0,
    HC[0] + R_OUT * math.cos(-half), HC[1] + R_OUT * math.sin(-half), 0.0)
end_sketch(doc)
print('handle profile selected')

feat2 = doc.FeatureManager.FeatureExtrusion2(
    False, False, False, 0, 0,
    0.008, 0.008,
    False, False, 0, 0, 0.0, 0.0,
    False, False, 0.0, 0.0,
    True, False, False,
    0, 0.0, False
)
print('handle extrude:', feat2)

# ---- 3. FILLET the top rim -------------------------------------------------
try:
    rim = fillet_last_feature_edge(doc, 0.002, (0.0425, 0.0, 0.098))
    print('rim fillet:', rim)
except Exception as e:
    print('rim fillet skipped:', str(e)[:100])

# ---- 4. SAVE + CLOSE --------------------------------------------------------
ok = finish(doc, out)
print('saved+closed:', ok, '->', out)
