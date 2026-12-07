# Static ISldWorks from gen_py + SimulationManager probe + cosworks tlb hunt
import sys, os, glob
sys.path.insert(0, os.getcwd())
import win32com.client
from win32com.client import gencache
from nammy_sw_utils import connect_sw_reliable, safe_call

ao = win32com.client.GetActiveObject('SldWorks.Application')
ole = getattr(ao, '_oleobj_', ao)

# build static ISldWorks from the generated module directly
mod = None
gen = os.path.join(os.environ.get('LOCALAPPDATA', ''), 'Temp', 'gen_py', '3.10')
for f in glob.glob(os.path.join(gen, '83A33D31*.py')):
    import importlib.util
    spec = importlib.util.spec_from_file_location('sw_typelib', f)
    mod = importlib.util.module_from_spec(spec)
    try:
        spec.loader.exec_module(mod)
        break
    except Exception as e:
        mod = None
print('typelib module:', 'loaded' if mod else 'FAILED')

if mod:
    try:
        sw = mod.ISldWorks(ole)
        print('static ISldWorks OK')
        try:
            sim = sw.GetSimulationManager()
            print('GetSimulationManager:', sim)
            members = [m for m in dir(sim) if 'tud' in m.lower() or 'esh' in m.lower() or 'un' in m.lower()]
            print('sim members:', members[:20])
        except Exception as e:
            print('GetSimulationManager error:', str(e)[:120])
    except Exception as e:
        print('static wrap error:', str(e)[:120])

# hunt for the cosworks typelib on disk
for p in glob.glob(r'E:\Solidworks 2024 Data\SOLIDWORKS\Simulation\**\*.tlb', recursive=True)[:5]:
    print('TLB:', p)
for p in glob.glob(r'E:\Solidworks 2024 Data\SOLIDWORKS\**\cosworks*.dll', recursive=True)[:5]:
    print('cosworks dll:', p)
