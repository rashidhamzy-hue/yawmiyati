import json, sys, subprocess, uuid, glob
# usage: mk_manifest.py <approved.json> <manifest out> <name>
app = json.load(open(sys.argv[1])); out = []
for v in app:
    d = glob.glob(f"/home/claude/studio/*/{v['listing_id']}")[0]
    r = subprocess.run(['python3', '/home/claude/yawmiyati/scripts/picture-studio.py', 'entry', d, v['photo'], v['variant']], capture_output=True, text=True)
    if r.returncode: print('ERR', v['listing_id'], r.stderr[-300:]); continue
    e = json.loads(r.stdout.strip().splitlines()[-1])
    e['id'] = v.get('studio_id') or f"studio-{uuid.uuid4()}.jpg"; v['studio_id'] = e['id']
    e['listing_id'] = v['listing_id']; e['store'] = v['store']
    out.append(e)
json.dump(out, open(sys.argv[2], 'w'), indent=0)
json.dump(app, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1)
print(len(out), 'entries')
