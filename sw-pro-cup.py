# PROFESSIONAL desk-cup v5 — TRUE spline wall, connected handle, rim +
# junction fillets, anodized appearance, mass verification.
import os, sys, math
sys.path.insert(0, os.getcwd())
from nammy_sw_utils import (connect_sw_reliable, new_mmgs_part, select_plane,
    start_sketch, end_sketch, sketch_circle, sketch_spline, sketch_polyline,
    select_axis_line_and_profile, revolve_active_selection,
    fillet_edge, set_appearance, mass_properties, finish)

out = os.path.join(os.getcwd(), 'DeskCup_Pro.SLDPRT')

print('connecting…')
sw = connect_sw_reliable(purge=False)
doc = new_mmgs_part(sw)
print('part created')

# ---- 1. CURVED body: TRUE spline wall (math corrected: r stays > 0.0405) --
def outer_r(t):
    """44mm base, gentle belly, 42.5mm rim — NEVER below 42mm (> inner 40.5)."""
    return 0.044 - 0.0015 * t + 0.002 * math.sin(t * math.pi)

select_plane(doc, 'Front Plane')
start_sketch(doc)
axis = doc.SketchManager.CreateLine(0.0, -0.005, 0.0, 0.0, 0.110, 0.0)
axis.ConstructionGeometry = True

N = 12
outer_pts = [(outer_r(i / N), 0.002 + (i / N) * 0.098) for i in range(N + 1)]
sketch_spline(doc, outer_pts)                                       # TRUE smooth spline
doc.SketchManager.CreateLine(outer_pts[-1][0], outer_pts[-1][1], 0.0,
                             0.0405, 0.100, 0.0)                    # rim
doc.SketchManager.CreateLine(0.0405, 0.100, 0.0, 0.0405, 0.008, 0.0)  # inner wall
doc.SketchManager.CreateLine(0.0405, 0.008, 0.0, 0.0, 0.008, 0.0)     # floor
doc.SketchManager.CreateLine(0.0, 0.008, 0.0, 0.0, 0.0, 0.0)          # axis touch
doc.SketchManager.CreateLine(0.0, 0.0, 0.0, outer_pts[0][0], outer_pts[0][1], 0.0)  # bottom
print('profile drawn (true spline)')

ok = select_axis_line_and_profile(doc, 'Sketch1', 1)
print('axis+profile selected:', ok)
feat = revolve_active_selection(doc, 360.0)
print('revolve:', feat)

# ---- 2. CONNECTED handle (tips land inside the wall band) -----------------
HC = (0.038, 0.055)
R_OUT, R_IN = 0.032, 0.019
SPAN = math.radians(80)

select_plane(doc, 'Front Plane')
start_sketch(doc)
outer_arc = [(HC[0] + R_OUT * math.cos(-SPAN + (2 * SPAN) * i / 12),
              HC[1] + R_OUT * math.sin(-SPAN + (2 * SPAN) * i / 12)) for i in range(13)]
sketch_spline(doc, outer_arc)
tip_out_t = (HC[0] + R_OUT * math.cos(SPAN), HC[1] + R_OUT * math.sin(SPAN))
tip_in_t  = (HC[0] + R_IN  * math.cos(SPAN), HC[1] + R_IN  * math.sin(SPAN))
doc.SketchManager.CreateLine(tip_out_t[0], tip_out_t[1], 0.0, tip_in_t[0], tip_in_t[1], 0.0)
inner_arc = [(HC[0] + R_IN * math.cos(SPAN - (2 * SPAN) * i / 12),
              HC[1] + R_IN * math.sin(SPAN - (2 * SPAN) * i / 12)) for i in range(13)]
sketch_spline(doc, inner_arc)
tip_in_b  = (HC[0] + R_IN  * math.cos(-SPAN), HC[1] + R_IN  * math.sin(-SPAN))
tip_out_b = (HC[0] + R_OUT * math.cos(-SPAN), HC[1] + R_OUT * math.sin(-SPAN))
doc.SketchManager.CreateLine(tip_in_b[0], tip_in_b[1], 0.0, tip_out_b[0], tip_out_b[1], 0.0)
end_sketch(doc)
print('handle profile selected (tips: ', round(tip_in_b[0], 4), '/', round(tip_out_b[0], 4), ')')

feat2 = doc.FeatureManager.FeatureExtrusion2(
    False, False, False, 0, 0,
    0.010, 0.010,
    False, False, 0, 0, 0.0, 0.0,
    False, False, 0.0, 0.0,
    True, False, False,
    0, 0.0, False
)
print('handle extrude (merged):', feat2)

# ---- 3. FILLETS: rim + handle-body junctions (multi-candidate picks) ------
RIM_PICKS = [(0.0425, 0.0, 0.1000), (0.0410, 0.0, 0.1000),
             (0.0415, 0.0, 0.0995), (0.0420, 0.0, 0.0990), (0.0405, 0.0, 0.1000)]
try:
    rim = fillet_edge(doc, 0.002, RIM_PICKS)
    print('rim fillet: OK')
except Exception as e:
    print('rim fillet skipped:', str(e)[:90])

from nammy_sw_utils import fresh_doc
sw, doc = fresh_doc()  # fresh reference after feature creation
JUNCTION_PICKS = [
    (0.0460, 0.0040, 0.0100), (0.0460, -0.0040, 0.0100),   # slab front face edges
    (0.0460, 0.0040, -0.0100), (0.0460, -0.0040, -0.0100), # slab back face edges
    (0.0455, 0.0060, 0.0100), (0.0455, -0.0060, -0.0100),
]
try:
    jf = fillet_edge(doc, 0.004, JUNCTION_PICKS)
    print('junction fillet: OK')
except Exception as e:
    print('junction fillet skipped:', str(e)[:90])

# ---- 4. APPEARANCE: dark anodized aluminum --------------------------------
try:
    set_appearance(doc, (0.32, 0.34, 0.38))
    print('appearance: anodized aluminum')
except Exception as e:
    print('appearance skipped:', str(e)[:80])

# ---- 5. MASS verification ---------------------------------------------------
mp = mass_properties(doc)
if mp is not None:
    try:
        print(f'mass properties: volume={mp[5]:.6f} m3 | center=({mp[0]:.3f},{mp[1]:.3f},{mp[2]:.3f})')
    except Exception:
        print('mass properties:', mp)
else:
    print('mass properties: n/a')

# ---- 6. SAVE + CLOSE --------------------------------------------------------
ok = finish(doc, out, sw)
print('saved+closed:', ok, '->', out)
