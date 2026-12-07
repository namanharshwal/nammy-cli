# makepy cosworks.tlb + probe add-in object via static binding
import sys, os, glob, re
sys.path.insert(0, os.getcwd())
import win32com.client
from win32com.client import makepy, gencache
from nammy_sw_utils import connect_sw_reliable

tlb = r'E:\Solidworks 2024 Data\SOLIDWORKS\Simulation\cosworks.tlb'
print('tlb exists:', os.path.exists(tlb))
sys.argv = ['makepy', tlb]
try:
    makepy.main()
    print('makepy cosworks OK')
except Exception as e:
    print('makepy failed:', str(e)[:200])
    sys.exit(1)

# find generated module: search for SimulationManager
local = os.path.join(os.environ.get('LOCALAPPDATA', ''), 'Temp', 'gen_py', '3.10')
simmod = None
for f in glob.glob(os.path.join(local, '**', '*.py'), recursive=True):
    try:
        with open(f, encoding='utf8', errors='ignore') as fh:
            t = fh.read()
    except OSError:
        continue
    if 'def GetSimulationManager' in t or ('class SimulationManager' in t and 'CreateStudy' in t.replace(' ', '')):
        simmod = (f, t)
        break
if not simmod:
    # broader: any file mentioning CwStaticStudy
    for f in glob.glob(os.path.join(local, '**', '*.py'), recursive=True):
        try:
            with open(f, encoding='utf8', errors='ignore') as fh:
                t = fh.read()
        except OSError:
            continue
        if 'CwStaticStudy' in t or 'CwAddStudy' in t:
            simmod = (f, t)
            break
if not simmod:
    print('no cosworks module generated')
    sys.exit(1)
f, t = simmod
print('cosworks module:', f)

for name in ['GetSimulationManager', 'CreateStudy', 'GetStudies', 'RunAnalysis',
             'CreateMesh', 'GetResults', 'AddRestraint', 'AddForce']:
    for m in re.finditer(r'def (\w*' + name + r'\w*)\(self, ?([^)]*)\):', t):
        args = ' '.join(m.group(2).split())[:200]
        print(f'{m.group(1)}: {args}')

# live probe: add-in object via static app
ao = win32com.client.GetActiveObject('SldWorks.Application')
try:
    sw = gencache.EnsureDispatch(ao)
    print('static app OK')
    for progid in ('SldWorks.Simulation', 'SldWorks.Simulation.Simulation'):
        try:
            obj = sw.GetAddInObject(progid)
            print(f'GetAddInObject({progid}):', obj)
        except Exception as e:
            print(f'GetAddInObject({progid}) error:', str(e)[:80])
except Exception as e:
    print('static app error:', str(e)[:120])
