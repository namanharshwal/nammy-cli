# Desk-cup: outer cylinder 80mm dia x 100mm, 4mm walls, 5mm base,
# created via the verified nammy boilerplate (live SolidWorks 2024).
import os, sys
sys.path.insert(0, os.getcwd())
from nammy_sw_utils import (connect_sw_reliable, new_mmgs_part, select_plane,
    start_sketch, end_sketch, sketch_circle, extrude, cut_extrude, save_as)

out = os.path.join(os.getcwd(), 'DeskCup.SLDPRT')

print('connecting to SolidWorks…')
sw = connect_sw_reliable(purge=False)
print('connected')
doc = new_mmgs_part(sw)
print('part created')

# 1. Outer cylinder: 40mm radius, 100mm tall (on Top Plane, extrude up)
select_plane(doc, 'Top Plane')
start_sketch(doc)
sketch_circle(doc, 0.0, 0.0, 0.040)
end_sketch(doc)
extrude(doc, 0.100)
print('outer cylinder done')

# 2. Cavity: 36mm radius, cut 95mm DOWN into the material (5mm base remains)
select_plane(doc, 'Top Plane')
start_sketch(doc)
sketch_circle(doc, 0.0, 0.0, 0.036)
end_sketch(doc)
cut_extrude(doc, 0.095, reverse=True)
print('cavity cut done')

# 3. Save
ok = save_as(doc, out)
print('saved:', ok, '->', out)
