"""Assemble an allowlisted static site from the pinned toolkit and runtime."""
import json
from pathlib import Path
import shutil
import sys
import zipfile
from offline import build_offline

sys.path.insert(0, str(Path('core').resolve()))
from bridge import Drive, scenes

site = Path('dist')
runtime = site / 'runtime'
runtime.mkdir(parents=True, exist_ok=True)
for file in Path('web').glob('*'):
    shutil.copy(file, site)
shutil.copy('node_modules/three/build/three.module.min.js', site)
shutil.copy('node_modules/three/LICENSE', site / 'THREE-LICENSE.txt')
runtime_files = ('pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm',
                 'python_stdlib.zip', 'pyodide-lock.json')
for file in runtime_files:
    shutil.copy(Path('node_modules/pyodide') / file, runtime)
shutil.copy('LICENSE', site / 'LICENSE.txt')
shutil.copy('core/LICENSE', site / 'CORE-LICENSE.txt')
shutil.copy('NOTICE.md', site / 'NOTICE.txt')
with zipfile.ZipFile(site / 'kit.zip', 'w') as archive:
    archive.write('bridge.py')
    archive.write('vehicle.py')
    archive.write('clinic.py')
    for file in Path('core/smartcar_kit').glob('*.py'):
        archive.write(file, str(file.relative_to('core')))
previews = [dict(scene=s, preview=Drive().plan(s)) for s in scenes()]
(site / 'presets.js').write_text('export default '+json.dumps(previews), encoding='utf-8')
build_offline(site, runtime_files)
