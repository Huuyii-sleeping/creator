"""Install only a candidate Walk or Run into the existing runtime GLB.

All existing binary bytes and other glTF structures are retained. Candidate
mesh, weights, materials and textures are never copied into the runtime file.
"""
from pathlib import Path
import argparse,copy,hashlib,json,struct

def read_glb(path):
 data=path.read_bytes();assert data[:4]==b'glTF'
 size,kind=struct.unpack_from('<II',data,12);assert kind==0x4e4f534a
 doc=json.loads(data[20:20+size]);offset=20+size
 length,kind=struct.unpack_from('<II',data,offset);assert kind==0x004e4942
 return doc,data[offset+8:offset+8+length]

def install(original,candidate,destination,config,report_path,clip_name='Walk'):
 doc,binary=read_glb(original);source,source_bin=read_glb(candidate)
 before=copy.deepcopy(doc);result_bin=bytearray(binary)
 names={node['name']:index for index,node in enumerate(doc['nodes']) if 'name' in node}
 assert clip_name in ['Walk','Run']
 clip=copy.deepcopy(next(clip for clip in source['animations'] if clip['name']==clip_name))
 for channel in clip['channels']:
  source_node=source['nodes'][channel['target']['node']];target=doc['nodes'][names[source_node['name']]]
  for key in ['translation','rotation','scale']:
   default=[0,0,0,1] if key=='rotation' else [1,1,1] if key=='scale' else [0,0,0]
   assert max(abs(a-b) for a,b in zip(source_node.get(key,default),target.get(key,default)))<0.000002,(source_node['name'],key)
  channel['target']['node']=names[source_node['name']]
 views={};accessors={}
 def copy_accessor(index):
  if index in accessors:return accessors[index]
  accessor=copy.deepcopy(source['accessors'][index]);assert 'sparse' not in accessor
  view_index=accessor['bufferView']
  if view_index not in views:
   view=copy.deepcopy(source['bufferViews'][view_index]);assert view['buffer']==0
   offset=view.get('byteOffset',0);payload=source_bin[offset:offset+view['byteLength']]
   result_bin.extend(b'\0'*((-len(result_bin))%4));view['byteOffset']=len(result_bin)
   result_bin.extend(payload);views[view_index]=len(doc['bufferViews']);doc['bufferViews'].append(view)
  accessor['bufferView']=views[view_index];accessors[index]=len(doc['accessors']);doc['accessors'].append(accessor)
  return accessors[index]
 for sampler in clip['samplers']:
  sampler['input']=copy_accessor(sampler['input']);sampler['output']=copy_accessor(sampler['output'])
 clip['extras']={'sourceFile':config['filename'],'sourceSha256':config['sha256'],'sourceFps':config['fps']}
 index=next(i for i,existing in enumerate(doc['animations']) if existing['name']==clip_name);doc['animations'][index]=clip
 doc['buffers'][0]['byteLength']=len(result_bin)
 result_bin.extend(b'\0'*((-len(result_bin))%4))
 for key in ['nodes','meshes','skins','materials','textures','images','samplers','scenes']:
  assert doc.get(key)==before.get(key),key
 for name in [a['name'] for a in before['animations'] if a['name']!=clip_name]:
  assert next(a for a in doc['animations'] if a['name']==name)==next(a for a in before['animations'] if a['name']==name)
 assert bytes(result_bin[:len(binary)])==binary
 encoded=json.dumps(doc,separators=(',',':')).encode();encoded+=b' '*((-len(encoded))%4)
 body=struct.pack('<II',len(encoded),0x4e4f534a)+encoded+struct.pack('<II',len(result_bin),0x004e4942)+result_bin
 destination.write_bytes(struct.pack('<III',0x46546c67,2,12+len(body))+body)
 report={'source':config,'all_original_binary_bytes_preserved':True,'mesh_skin_texture_material_and_node_structures_unchanged':True,
  **{name+'_unchanged':True for name in [a['name'] for a in before['animations'] if a['name']!=clip_name]},
  clip_name+'_replaced':True,'appended_animation_bytes':len(result_bin)-len(binary),'output_sha256':hashlib.sha256(destination.read_bytes()).hexdigest(),'bytes':destination.stat().st_size}
 report_path.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))

if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--original',type=Path,required=True);parser.add_argument('--candidate',type=Path,required=True);parser.add_argument('--destination',type=Path,required=True);parser.add_argument('--config',type=Path,required=True);parser.add_argument('--report',type=Path,required=True);parser.add_argument('--clip',choices=['Walk','Run'],default='Walk');args=parser.parse_args()
 install(args.original,args.candidate,args.destination,json.loads(args.config.read_text()),args.report,args.clip)
