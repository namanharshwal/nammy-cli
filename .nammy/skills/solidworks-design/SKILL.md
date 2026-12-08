---
name: solidworks-design
description: Create professional 3D parts and assemblies in SolidWorks via verified COM automation — use whenever the user asks to design, model, create, or modify CAD geometry
---

# Professional SolidWorks Design (verified workflow)

You drive the user's real SolidWorks 2024 through the DIRECT tool call:
`cad { action: "script", app: "solidworks", file: "your_design.py" }`.
NEVER run `nammy cad …` through the bash tool. Use `cad action=open` to open files.
EVERYTHING below is verified live — do not re-derive it, do not deliberate about API
behavior, merge semantics, or appearance. Follow the playbook exactly.

## WORK STRUCTURE (mandatory — antigravity-style agentic tasks)

1. Call `todowrite` with the design broken into steps:
   `1) write script  2) run via direct cad script tool  3) verify VERIFIED_SAVE  4) fix if errors`
2. Write the COMPLETE Python script as your very next action — all design
   decisions (dimensions, colors, positions) go INTO the script as constants.
   Max 2 sentences of reasoning before the first tool call.
3. Run it with the direct `cad` tool (`action=script`, `app=solidworks`).
4. Success requires `VERIFIED_SAVE`, a non-error tool result, and at least one
   solid body. `Total bodies: 0`, `Finish returned: False`, or a missing file is
   FAILURE — never describe it as success. If verification fails, fix the actual
   error instead of writing many probe scripts or repeating shell checks.
NEVER deliberate design alternatives, merge behavior, or API details in
reasoning — everything below is already verified live.

## WINDOWS RULES (mandatory)

- The host shell is Windows `cmd.exe`, not Unix. Do NOT use `ls`, `cat`, `test`,
  `head`, `find`, `rm`, here-docs, or `/dev/null` through bash.
- Use `read`, `stat`, and `glob` tools for file inspection/existence. Use `cmd /c dir`
  or PowerShell only when a shell command is genuinely necessary.
- Never check the same file repeatedly with different shell dialects. One `stat`
  or `read` result is authoritative.

## Verified helper API (auto-provisioned as nammy_sw_utils.py)

```python
from nammy_sw_utils import (connect_sw_reliable, new_mmgs_part, select_plane,
    start_sketch, end_sketch, sketch_circle, sketch_rectangle, sketch_polyline,
    sketch_spline, select_axis_line_and_profile, revolve_active_selection,
    extrude, cut_extrude, finish, set_appearance, set_body_appearance,
    body_count, get_bodies, sketch_arc, sketch_regular_polygon, hexagonal_pipe,
    modern_speaker)

sw = connect_sw_reliable(purge=False)   # attach/boot, dismiss modals
doc = new_mmgs_part(sw)                 # new MMGS part
select_plane(doc, 'Top Plane')          # 'Top'/'Front'/'Right' Plane
start_sketch(doc) / end_sketch(doc)     # end auto-selects the sketch
sketch_circle(doc, cx, cy, r)           # meters, active sketch
sketch_rectangle(doc, x0, y0, x1, y1)
sketch_polyline(doc, pts, close=False)  # connected lines (meters)
sketch_spline(doc, pts)                 # smooth curve through points
sketch_arc(doc, cx, cy, r, a1, a2)      # may fail via dispatch — prefer splines
select_axis_line_and_profile(doc, 'Sketch1', 1)  # axis line + profile for revolve
revolve_active_selection(doc, 360.0, merge=True) # merge=False → separate body
extrude(doc, depth_m)                   # boss, blind, +normal
cut_extrude(doc, depth_m, reverse)      # cut, blind
set_appearance(doc, (r,g,b))            # WHOLE part color
set_body_appearance(doc, index, (r,g,b))# per-body color (0 = first body)
body_count(doc)                         # number of solid bodies
finish(doc, out_path)                   # save + verify on disk + CLOSE window
```

Units: METERS in the API (MMGS display). 100mm = 0.100. Axis lines must be
drawn FIRST in the sketch and marked `axis.ConstructionGeometry = True`.

## Verified design patterns

**Revolved body (cups, vessels, rings with curved walls):** draw construction
axis line first, then closed profile (curved outer wall as spline stations +
straight inner wall + floor + axis-touch segment), then
`select_axis_line_and_profile(doc, 'Sketch1', 1)` + `revolve_active_selection(doc, 360.0)`.
Validity rule: outer radius must stay > inner radius at EVERY station
(self-intersection = silent None). Reference: sw-pro-cup.py (DeskCup_Pro).

**Cathedral ring (band + stone):** band = rectangle profile revolved around a
HORIZONTAL construction axis (ring stands vertically); collar = small closed
profile revolved around the VERTICAL axis (bore > stone girdle + 0.15mm
clearance), seat slanting down to overlap the band top (merges into band);
stone = brilliant-cut half-section polyline revolved with
`revolve_active_selection(doc, 360.0, merge=False)` → SEPARATE body. Keep
0.05-0.1mm clearance gaps between stone and metal (visually invisible, keeps
bodies separate). Reference: diamond-ring.py (DiamondRing.SLDPRT).

**Multi-material coloring:** one body per material. Merge parts that share a
material (band+collar+prongs = gold, Merge=True), keep different-material
parts as separate bodies with clearance gaps, then:
`set_body_appearance(doc, 0, GOLD); set_body_appearance(doc, 1, ICE)`.
Part-level `set_appearance` overrides everything — skip it for multi-material.

**Modern speaker / smart enclosure:** do NOT invent bevel cuts or repeated
experimental speaker scripts. Call `modern_speaker(doc)` after `new_mmgs_part`.
It creates and verifies nine separate bodies: curved shell, metal base, top cap,
and six clearance-fit trim rings, with per-body finishes. Then call `finish()`
with the requested output path. Failed script documents are cleaned up
automatically; do not manually close unrelated SolidWorks windows.

**Extruded pipe / prism / enclosure (NO REVOLVE):** compute the outer polygon,
draw ONE closed outer sketch, `end_sketch(doc)`, `extrude(doc, length_m)`.
For the bore, select the same plane, draw ONLY the inner closed polygon in a
new sketch, then `cut_extrude(doc, length_m)`. For a regular hexagon with
circumradius R, vertices are `(R*cos(i*pi/3), R*sin(i*pi/3))`, i=0..5.
Face-to-face distance = `2*R*cos(pi/6)`, so `R = face_to_face/(2*cos(pi/6))`.
Do not put outer and inner loops in the boss sketch and do not revolve a hexagon.
For a hexagonal pipe, prefer the dedicated verified one-call helper:
`hexagonal_pipe(doc, length_m, outer_diameter_m, inner_face_to_face_m)`.

**Verify before claiming done:** success requires `VERIFIED_SAVE`, non-error
`cad` output, and `body_count(doc) >= 1`. If `finish()` raises, read that exact
traceback and fix it. Do not create test_minimal/test_circle/test_rect probes;
debug the design script itself. Never mark all todos complete after failure.

## Rules

- NEVER use raw SolidWorks API calls not listed above — the verified
  signatures handle COM VARIANT quirks, arg counts, and dispatch quirks.
- NEVER leave windows open: always `finish()`.
- NEVER let the stone/metal overlap (merge kills per-body color); use
  clearance gaps.
- On any error: read the traceback, fix the script, re-run — iterate until
  the file is saved.
- NEVER claim a file/design exists or is complete after zero bodies, a failed
  tool result, or a missing file. Report the exact failure and continue fixing.
- To show a saved file, use direct `cad {action:"open", app:"solidworks",
  file:"absolute/path.SLDPRT"}`; do not use raw PowerShell COM or bash.
