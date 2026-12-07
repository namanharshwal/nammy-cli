# DIAMOND RING — cathedral solitaire, verified helpers only.
# Gold band + collar (merged), separate diamond body (Merge=False),
# per-body appearances: gold setting, icy diamond.
import os, sys, math
sys.path.insert(0, os.getcwd())
from nammy_sw_utils import (connect_sw_reliable, new_mmgs_part, select_plane,
    start_sketch, end_sketch, sketch_polyline,
    select_axis_line_and_profile, revolve_active_selection, finish,
    set_body_appearance, body_count)

out = os.path.join(os.getcwd(), 'DiamondRing.SLDPRT')

print('connecting…')
sw = connect_sw_reliable(purge=False)
doc = new_mmgs_part(sw)
print('part created')

GOLD = (0.85, 0.65, 0.20)
ICE  = (0.75, 0.86, 0.95)

# ---- 1. BAND: torus around the X axis (ring stands vertically) ------------
select_plane(doc, 'Front Plane')
start_sketch(doc)
axis = doc.SketchManager.CreateLine(-0.012, 0.0, 0.0, 0.012, 0.0, 0.0)
axis.ConstructionGeometry = True
sketch_polyline(doc, [(-0.0011, 0.00865), (0.0011, 0.00865),
                      (0.0011, 0.01065), (-0.0011, 0.01065)])
ok = select_axis_line_and_profile(doc, 'Sketch1', 1)
print('band selection:', ok)
revolve_active_selection(doc, 360.0)
print('band done')

# ---- 2. COLLAR: ring around the VERTICAL diamond axis, seat on the band ---
select_plane(doc, 'Front Plane')
start_sketch(doc)
vaxis = doc.SketchManager.CreateLine(0.0, 0.0075, 0.0, 0.0, 0.0136, 0.0)
vaxis.ConstructionGeometry = True
# collar bore 3.4mm (> girdle 3.25mm), outer 4.4mm, seat slants to the band
sketch_polyline(doc, [(0.0034, 0.0100), (0.0044, 0.0110),
                      (0.0044, 0.0127), (0.0034, 0.0127)])
ok = select_axis_line_and_profile(doc, 'Sketch2', 1)
print('collar selection:', ok)
revolve_active_selection(doc, 360.0, merge=True)   # merges with band
print('collar done (merged with band)')

# ---- 3. DIAMOND: brilliant-cut revolve, Merge=False (separate icy body) ---
select_plane(doc, 'Front Plane')
start_sketch(doc)
daxis = doc.SketchManager.CreateLine(0.0, 0.0075, 0.0, 0.0, 0.0136, 0.0)
daxis.ConstructionGeometry = True
girdle_top, girdle_bot, table_y, tip_y = 0.0124, 0.0121, 0.0129, 0.0079
r_g, r_t = 0.00325, 0.00205
sketch_polyline(doc, [
    (0.0, table_y),
    (r_t, table_y),       # table
    (r_g, girdle_top),    # crown
    (r_g, girdle_bot),    # girdle
    (0.0, tip_y),         # pavilion -> culet (inside the band hole)
])
ok = select_axis_line_and_profile(doc, 'Sketch3', 1)
print('diamond selection:', ok)
revolve_active_selection(doc, 360.0, merge=False)   # separate body
print('diamond done (separate body)')

# ---- 4. PER-BODY APPEARANCE -------------------------------------------------
n = body_count(doc)
print('bodies:', n)
try:
    set_body_appearance(doc, 0, GOLD)      # band + collar (first body)
    for i in range(1, n):
        set_body_appearance(doc, i, ICE)   # diamond (last body)
    print('appearances set: gold setting, icy diamond')
except Exception as e:
    print('appearance error:', str(e)[:120])

# ---- 5. REBUILD + enumerate bodies + per-body appearance -------------------
from nammy_sw_utils import safe_call
safe_call(doc.EditRebuild3)  # method-vs-property quirk
import win32com.client
_, doc2 = None, None
try:
    from nammy_sw_utils import fresh_doc
    _, doc2 = fresh_doc()
except Exception:
    pass
target = doc2 if doc2 is not None else doc
print('rebuild done')

bodies = None
for label, fn in [
    ('static GetBodies2(True)', lambda: target.GetBodies2(True)),
    ('static GetBodies2(0)', lambda: target.GetBodies2(0)),
]:
    try:
        arr = fn()
        cnt = len(arr) if arr is not None else 0
        print(label, '-> count:', cnt)
        if cnt > 0:
            bodies = arr
            break
    except Exception as e:
        print(label, 'error:', str(e)[:80])

try:
    from nammy_sw_utils import set_appearance
    set_appearance(doc, (0.78, 0.76, 0.72))   # platinum-white solitaire
    print('appearance: platinum-white')
except Exception as e:
    print('appearance error:', str(e)[:100])

# ---- 5. SAVE ----------------------------------------------------------------
ok = finish(doc, out)
print('saved+closed:', ok, '->', out)
