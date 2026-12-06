# Clean save test: proven creation chain + both save variants
import os, sys
sys.path.insert(0, os.getcwd())
from nammy_sw_utils import (connect_sw_reliable, new_mmgs_part, select_plane,
    start_sketch, end_sketch, sketch_rectangle, extrude, save_as, NULL_DISP, byref_int)
import win32com.client

out1 = r'C:\Users\NAMAN HARSHWAL\.zcode\workspace\draft-bd7f1d1a-36a1-4781-aa58-d672ab3acfe2\nammy-cli\verify_ext.SLDPRT'
out2 = r'C:\Users\NAMAN HARSHWAL\.zcode\workspace\draft-bd7f1d1a-36a1-4781-aa58-d672ab3acfe2\nammy-cli\verify_model.SLDPRT'

sw = connect_sw_reliable(purge=False)
print('1 connected')
doc = new_mmgs_part(sw)
print('2 part created')
select_plane(doc, 'Top Plane')
start_sketch(doc)
sketch_rectangle(doc, -0.025, -0.025, 0.025, 0.025)
end_sketch(doc)
print('3 sketch selected')
feat = extrude(doc, 0.020)
print('4 extrude:', feat)

try:
    ok = doc.SaveAs3(out2, 0, 1)
    print('5a model SaveAs3:', ok, '| exists:', os.path.exists(out2), '| size:', os.path.getsize(out2) if os.path.exists(out2) else 0)
except Exception as e:
    print('5a model SaveAs3 error:', str(e)[:150])

try:
    errs = byref_int(0)
    warns = byref_int(0)
    ok = doc.Extension.SaveAs3(out1, 0, 1, NULL_DISP, errs, warns)
    print('5b extension SaveAs3:', ok, '| exists:', os.path.exists(out1))
except Exception as e:
    print('5b extension SaveAs3 error:', str(e)[:150])

try:
    ext = win32com.client.CastTo(doc.Extension, 'IModelDocExtension')
    errs = byref_int(0)
    warns = byref_int(0)
    ok = ext.SaveAs3(out1, 0, 1, NULL_DISP, errs, warns)
    print('5c CastTo SaveAs3:', ok, '| exists:', os.path.exists(out1))
except Exception as e:
    print('5c CastTo error:', str(e)[:150])
