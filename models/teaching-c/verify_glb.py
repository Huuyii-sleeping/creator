"""Validate the current GLB container, finite vectors, mesh indices and batch capacity."""
from pathlib import Path
import json,struct,math,hashlib
OUT=Path(__file__).resolve().parent
blob=(OUT/'CampusTeachingCVisual.glb').read_bytes()
magic,version,total=struct.unpack_from('<III',blob)
assert magic==0x46546c67 and version==2 and total==len(blob)
offset=12;chunks=[]
while offset<len(blob):
    length,kind=struct.unpack_from('<II',blob,offset)
    assert length%4==0 and offset+8+length<=total
    chunks.append((kind,blob[offset+8:offset+8+length]));offset+=8+length
assert offset==total and chunks[0][0]==0x4e4f534a and chunks[1][0]==0x004e4942
doc=json.loads(chunks[0][1]);binary=chunks[1][1];vectors=0;max_vertices=0
for accessor in doc['accessors']:
    if accessor['type']=='VEC3' and accessor['componentType']==5126:
        view=doc['bufferViews'][accessor['bufferView']]
        start=view.get('byteOffset',0)+accessor.get('byteOffset',0)
        stride=view.get('byteStride',12)
        for i in range(accessor['count']):
            vector=struct.unpack_from('<fff',binary,start+i*stride)
            assert all(math.isfinite(value) for value in vector)
        vectors+=accessor['count']
for mesh in doc['meshes']:
    for primitive in mesh['primitives']:
        count=doc['accessors'][primitive['attributes']['POSITION']]['count']
        max_vertices=max(max_vertices,count)
        if 'indices' not in primitive: continue
        accessor=doc['accessors'][primitive['indices']]
        view=doc['bufferViews'][accessor['bufferView']]
        start=view.get('byteOffset',0)+accessor.get('byteOffset',0)
        code={5123:'H',5125:'I',5121:'B'}[accessor['componentType']]
        indices=struct.unpack_from('<'+code*accessor['count'],binary,start)
        assert max(indices)<count
assert max_vertices<65536
report={'passed':True,'sha256':hashlib.sha256(blob).hexdigest(),'glbBytes':len(blob),
        'finiteVec3Values':vectors,'maxImportedPrimitiveVertices':max_vertices,
        'within16bitVertexCapacity':True,'nodes':len(doc['nodes']),'meshes':len(doc['meshes'])}
(OUT/'glb-check.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report))
