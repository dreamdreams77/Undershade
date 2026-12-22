"""Writes sw.js with the list of every file the game needs, so an installed copy works offline.
usage: python3 tools/build_sw.py <version>   (run from the repo root after adding or renaming files)"""
import os, sys
ver = sys.argv[1] if len(sys.argv) > 1 else 'v1'
files = ['./', 'index.html', 'manifest.webmanifest'] + sorted(f for f in os.listdir('.') if f.endswith('.png'))
for d in ['js', 'lib', 'lib/addons/postprocessing', 'lib/addons/shaders']:
    files += [f'{d}/{f}' for f in sorted(os.listdir(d)) if f.endswith('.js')]
src = open('sw.js').read().split('\n')
src = [f"const VERSION = 'undershade-{ver}';" if l.startswith('const VERSION') else f"const FILES = {files!r};" if l.startswith('const FILES') else l for l in src]
open('sw.js', 'w').write('\n'.join(src))
print(len(files), 'files')
