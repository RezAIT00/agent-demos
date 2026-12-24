"""08's check of light collections (assets/08/tools/check_linking.py), for the assembly and the validator. A collection with INCLUDE and EXCLUDE objects at once is a fault: the lamp reaches only the included ones."""
import importlib.util
from pathlib import Path

CHECK = Path(__file__).resolve().parents[1] / "assets" / "08" / "tools" / "check_linking.py"


def faults(data):
    try:
        spec = importlib.util.spec_from_file_location("check_linking", CHECK)
        m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(m)
        return m.faults(data)
    except Exception as e:                                       # a broken check must be seen, and must not stop an assembly
        return [f"the check of the light collections itself failed: {type(e).__name__}: {e}"]
