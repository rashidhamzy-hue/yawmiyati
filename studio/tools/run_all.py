import json, os, sys, subprocess
sys.path.insert(0, '/home/claude/yawmiyati/scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('ps', '/home/claude/yawmiyati/scripts/picture-studio.py'); ps = importlib.util.module_from_spec(spec); spec.loader.exec_module(ps)
for store in sys.argv[1:]:
    L = json.load(open(f'/home/claude/bs/integrity/{store}.json'))['listings']
    h = [x for x in L if x['paused'] == 'main_picture']
    for i, x in enumerate(h):
        d = f'/home/claude/studio/{store}/{x["id"]}'
        if os.path.exists(d + '/sheet.jpg'): continue
        ids = list(dict.fromkeys((x['media'] or []) + (x['timages'] or [])))[:10]
        try: ps.sheet(d, ids)
        except Exception as e: print('ERR', store, x['id'], e, flush=True)
        print(store, i + 1, len(h), flush=True)
