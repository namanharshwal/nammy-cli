# Probe body enumeration: CastTo IPartDoc + GetBodies2 variants + feature walk
import os, sys
sys.path.insert(0, os.getcwd())
import win32com.client
from nammy_sw_utils import connect_sw_reliable, fresh_doc, safe_call

sw, doc = fresh_doc()
print('doc:', doc)

# variant 1: doc.GetBodies2(0)
try:
    arr = doc.GetBodies2(0)
    print('v1 GetBodies2(0):', arr, 'len:', len(arr) if arr else 0)
except Exception as e:
    print('v1 error:', str(e)[:80])

# variant 2: CastTo IPartDoc
try:
    pdoc = win32com.client.CastTo(doc, 'IPartDoc')
    arr = pdoc.GetBodies2(0)
    print('v2 CastTo IPartDoc.GetBodies2(0): len:', len(arr) if arr else 0)
    if arr:
        for b in arr:
            print('  body:', safe_call(b.Name))
except Exception as e:
    print('v2 error:', str(e)[:80])

# variant 3: feature walk for solid bodies via features
try:
    f = doc.FirstFeature()
    names = []
    while f:
        names.append(str(safe_call(f.Name)) + ':' + str(safe_call(f.GetTypeName2)))
        f = safe_call(f.GetNext2)
    print('features:', names)
except Exception as e:
    print('v3 error:', str(e)[:80])
