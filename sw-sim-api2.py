# Static-bound app: GetSimulationManager probe
import sys, os
sys.path.insert(0, os.getcwd())
import win32com.client
import win32com.client.gencache
from nammy_sw_utils import connect_sw_reliable, safe_call

sw_dyn = connect_sw_reliable(purge=False)
print('dynamic SW attached')

# force static binding from the ROT app object
ao = win32com.client.GetActiveObject('SldWorks.Application')
try:
    sw = win32com.client.gencache.EnsureDispatch(ao)
    print('EnsureDispatch OK:', type(sw))
except Exception as e:
    print('EnsureDispatch failed:', str(e)[:120])
    sw = sw_dyn

# GetSimulationManager on the static binding
try:
    sim = sw.GetSimulationManager()
    print('GetSimulationManager OK:', sim)
except Exception as e:
    print('GetSimulationManager error:', str(e)[:120])

# list sim members from the static class
try:
    members = [m for m in dir(sw) if 'imulat' in m.lower()]
    print('static members (simulat*):', members[:10])
except Exception as e:
    print('dir error:', str(e)[:80])
