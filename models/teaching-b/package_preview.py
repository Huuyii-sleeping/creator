"""Embed the exported GLB and pinned MIT libraries in an offline HTML preview."""
from pathlib import Path
import base64
import json

OUT=Path(__file__).resolve().parent
files=['three.core.js','three.module.js','BufferGeometryUtils.js','OrbitControls.js','GLTFLoader.js']
THREE=OUT.parent/'node_modules/three'
paths={'three.core.js':'build/three.core.js','three.module.js':'build/three.module.js',
    'BufferGeometryUtils.js':'examples/jsm/utils/BufferGeometryUtils.js','OrbitControls.js':'examples/jsm/controls/OrbitControls.js',
    'GLTFLoader.js':'examples/jsm/loaders/GLTFLoader.js'}
libraries={name:(THREE/paths[name]).read_text() for name in files}
content=(OUT/'preview.template.html').read_text()
content=content.replace('__LIBRARIES__',json.dumps(libraries,ensure_ascii=False).replace('</','<\/'))
content=content.replace('__MODEL__',json.dumps(base64.b64encode((OUT/'CampusTeachingBVisual.glb').read_bytes()).decode()))
(OUT/'preview.html').write_text(content)
print('Offline preview:', (OUT/'preview.html').stat().st_size, 'bytes')
