# Probe the Simulation API entry point on the live SolidWorks
import sys, os
sys.path.insert(0, os.getcwd())
import win32com.client
from nammy_sw_utils import connect_sw_reliable, fresh_doc, safe_call

sw = connect_sw_reliable(purge=False)
print('SW connected:', sw)

# attempt 1: ISldWorks::GetSimulationManager
try:
    sim = sw.GetSimulationManager()
    print('GetSimulationManager OK:', sim)
except Exception as e:
    print('GetSimulationManager error:', str(e)[:120])

# attempt 2: add-in object
for progid in ('SldWorks.Simulation', 'SldWorks.Simulation.Simulation'):
    try:
        obj = sw.GetAddInObject(progid)
        print(f'GetAddInObject({progid}):', obj)
    except Exception as e:
        print(f'GetAddInObject({progid}) error:', str(e)[:100])

# attempt 3: LoadAddIn
try:
    r = sw.LoadAddIn('swsimulation.dll')
    print('LoadAddIn swsimulation.dll:', r)
except Exception as e:
    print('LoadAddIn error:', str(e)[:100])

# dump members containing 'sim' or 'study' from the app object
try:
    members = [m for m in dir(sw) if 'imulat' in m.lower() or 'tud' in m.lower()]
    print('app members (sim/study):', members)
except Exception as e:
    print('dir error:', str(e)[:80])
