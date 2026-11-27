/** Rebuild with: npm install --prefix .asset-cache/runtime-optimization --save-exact
 * @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1
 * @gltf-transform/functions@4.5.1 meshoptimizer@1.3.0 sharp@0.35.5
 * then: node tools/optimize_avatar.mjs
 * No Draco/Meshopt/quantization extension: compatible with Creator's GLB importer.
 */
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const deps=new URL('../.asset-cache/runtime-optimization/node_modules/',import.meta.url);
const {NodeIO}=await import(new URL('@gltf-transform/core/dist/index.js',deps));
const {weld,simplify,prune,textureCompress}=await import(new URL('@gltf-transform/functions/dist/index.js',deps));
const {MeshoptSimplifier}=await import(new URL('meshoptimizer/index.js',deps));
const sharp=createRequire(new URL('package.json',deps).pathname)('sharp');
await MeshoptSimplifier.ready;
const input=new URL('../assets/resources/models/UserCharacter.glb',import.meta.url);
const output=new URL('../assets/resources/models/UserCharacterRuntime.glb',import.meta.url);
const io=new NodeIO(),doc=await io.read(input.pathname);
const before=doc.getRoot().listMeshes().flatMap(m=>m.listPrimitives()).reduce((n,p)=>n+p.getIndices().getCount()/3,0);
await doc.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:0.065,error:0.001}),prune({keepAttributes:true,keepLeaves:true}),textureCompress({encoder:sharp,targetFormat:'png',resize:[2048,2048]}));
await io.write(output.pathname,doc);
const after=doc.getRoot().listMeshes().flatMap(m=>m.listPrimitives()).reduce((n,p)=>n+p.getIndices().getCount()/3,0);
const raw=await readFile(input),result=await readFile(output);
const report={source:'UserCharacter.glb',sourceSha256:createHash('sha256').update(raw).digest('hex'),runtimeSha256:createHash('sha256').update(result).digest('hex'),originalBytes:raw.length,runtimeBytes:result.length,originalTriangles:before,runtimeTriangles:after,errorLimit:0.001,textureMax:2048,bones:doc.getRoot().listSkins()[0].listJoints().length,animations:doc.getRoot().listAnimations().map(a=>a.getName())};
await writeFile(new URL('../assets/resources/models/UserCharacterRuntime.manifest.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(report);
