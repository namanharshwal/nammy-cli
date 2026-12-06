---
name: solidworks-design
description: Create professional 3D parts and assemblies in SolidWorks via verified COM automation — use whenever the user asks to design, model, create, or modify CAD geometry
---

# Professional SolidWorks Design (verified workflow)

You drive the user's real SolidWorks through `nammy cad solidworks script <file.py>`.
Write ONE complete Python script per design, importing the auto-provisioned
`nammy_sw_utils` boilerplate. Use ONLY the verified helpers — never raw API
signatures.

## Verified helper API (in nammy_sw_utils)

```python
sw = connect_sw_reliable(purge=False)   # attach/boot, dismiss startup modals
doc = new_mmgs_part(sw)                 # new MMGS part
select_plane(doc, 'Top Plane')          # 'Top'/'Front'/'Right' Plane
start_sketch(doc) / end_sketch(doc)     # end_sketch auto-selects the sketch
sketch_circle(doc, cx, cy, r)           # meters, active sketch
sketch_rectangle(doc, x0, y0, x1, y1)
sketch_spline(doc, [(x,y), ...])        # smooth curve through points
sketch_polyline(doc, [(x,y), ...])      # connected lines, optional close
extrude(doc, depth_m)                   # boss, blind
cut_extrude(doc, depth_m, reverse)      # cut, blind
revolve_active_selection(doc, 360.0)    # needs axis line (construction) + profile
select_axis_line_and_profile(doc, 'Sketch1', 1)  # mark 4 = axis, then sketch
set_appearance(doc, (r, g, b))          # 0-1 floats
finish(doc, out_path)                   # save + verify + CLOSE the window
```

## Rules for professional results

1. **Design in the profile, not features** — drinkware/vessels: one closed
   revolve profile (curved outer wall as spline stations, straight inner
   wall, floor) beat extrude+cut for quality. Always add a chamfer/fillet
   transition in the profile at the rim.
2. **Validity**: outer radius must stay > inner radius at EVERY station
   (self-intersection = silent revolve failure returning None). No raw
   `CreateArc` — use spline points for curved segments.
3. **Connection rule**: any handle/attachment C-profile must have its end
   tips land INSIDE the wall material band — verify: inner_r < tip_x <
   outer_r. Extrude symmetric with Merge to get one solid.
4. **Proportions**: drinkware ≈ height 2-2.5× diameter; wall 3-4mm;
   base 5-8mm; rim fillet 2mm; handle ring center just outside the wall
   with tips penetrating ≥2mm into the material.
5. **Always finish**: `finish(doc, out)` — saves, verifies on disk, closes
   the window (never leaves SolidWorks windows piling up).
6. **Verify before claiming done**: the script's own prints are the truth —
   print each stage and the final file existence + size.
7. Units are METERS in the API (MMGS display). 100mm = 0.100.
