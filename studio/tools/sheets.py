import sys, os, importlib.util
spec = importlib.util.spec_from_file_location('ps', '/home/claude/yawmiyati/scripts/picture-studio.py'); ps = importlib.util.module_from_spec(spec); spec.loader.exec_module(ps)
store, lst = sys.argv[1], sys.argv[2]
for line in open(lst):
    p, *ids = line.split()
    d = f'/home/claude/studio/{store}/{p}'
    if os.path.exists(d + '/sheet.jpg'): continue
    try: ps.sheet(d, ids[:10]); print('ok', p, flush=True)
    except Exception as e: print('ERR', p, e, flush=True)
