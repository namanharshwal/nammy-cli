# Spline probe: does CreateSpline2 actually create geometry?
import os, sys
sys.path.insert(0, os.getcwd())
from nammy_sw_utils import (connect_sw_reliable, new_mmgs_part, select_plane,
    start_sketch, sketch_spline, sketch_circle, double_array)

sw = connect_sw_reliable(purge=False)
doc = new_mmgs_part(sw)
select_plane(doc, 'Front Plane')
start_sketch(doc)

# count before
before = doc.SketchManager.GetSegmentCount() if hasattr(doc.SketchManager, 'GetSegmentCount') else 'n/a'

# try VARIANT array (current sketch_spline)
r1 = sketch_spline(doc, [(0.01, 0.0), (0.02, 0.01), (0.03, 0.0)])
mid = doc.SketchManager.GetSegmentCount()

# try plain list (no VARIANT wrap)
raw = [c for p in [(0.01, 0.02), (0.02, 0.03), (0.03, 0.02)] for c in (p[0], p[1], 0.0)]
r2 = doc.SketchManager.CreateSpline2(raw, False)
after = doc.SketchManager.GetSegmentCount()

print('spline VARIANT result:', r1, '| segments before/mid/after:', before, mid, after)
print('spline plain-list result:', r2)
