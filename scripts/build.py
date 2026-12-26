#!/usr/bin/env python3
"""Assemble the published page: dist/index.html (markup, styles and plain scripts in one file)
and dist/braindata.json (one array, one record per line, only the fields the page reads)."""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = ['util', 'engine', 'systems', 'core', 'korean', 'vocab', 'lexicon', 'parse', 'memory', 'speech', 'mind', 'mind2', 'mind3', 'curriculum', 'brain', 'micro']
UI = ['regions', 'view3d', 'charts', 'app']
os.makedirs(os.path.join(ROOT, 'dist'), exist_ok=True)
shell = open(os.path.join(ROOT, 'ui', 'shell.html'), encoding='utf-8').read()
parts = []
for folder, names in (('src', SRC), ('ui', UI)):
    for n in names:
        code = open(os.path.join(ROOT, folder, n + '.js'), encoding='utf-8').read()
        assert '</script' not in code.lower(), n
        parts.append('<script>\n// ---- %s/%s.js ----\n%s</script>' % (folder, n, code if code.endswith('\n') else code + '\n'))
assert '<!--SCRIPTS-->' in shell
html = shell.replace('<!--SCRIPTS-->', '\n'.join(parts))
open(os.path.join(ROOT, 'dist', 'index.html'), 'w', encoding='utf-8').write(html)
d = json.load(open(os.path.join(ROOT, 'out', 'braindata.json'), encoding='utf-8'))
recs = [{'k': k, 'v': d[k]} for k in ('labels', 'cent', 'scale', 'SC', 'dist', 'recn', 'rec', 'meg', 'terms', 'ns')]
recs += [{'k': 'mesh.L', 'v': d['mesh']['L']}, {'k': 'mesh.R', 'v': d['mesh']['R']}]
recs += [{'k': 'sub', 'v': s} for s in d['sub']]
with open(os.path.join(ROOT, 'dist', 'braindata.json'), 'w', encoding='utf-8') as f:
    f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in recs) + '\n]\n')
print('index.html %d bytes, braindata.json %d bytes, %d records' % (len(html.encode()), os.path.getsize(os.path.join(ROOT, 'dist', 'braindata.json')), len(recs)))
