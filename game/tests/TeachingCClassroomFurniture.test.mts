import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {loadGlb} from './AvatarMeshReference.mts';
import {validateFurnitureManifest,furnitureGameplayBoxes} from '../assets/scripts/world/TeachingCClassroomFurnitureData.ts';
const root=new URL('../assets/resources/art/TeachingCClassroom/',import.meta.url);
const data=JSON.parse(await readFile(new URL('manifest.json',root),'utf8'));

test('approved classroom asset has bounded geometry, valid UVs and source provenance',async()=>{
  const asset=await loadGlb(new URL('ClassroomFurniture.glb',root).pathname),{file,gltf,accessor}=asset;
  assert.ok(file.length<15_000_000);assert.equal(data.modelSha256,createHash('sha256').update(file).digest('hex'));
  assert.equal(data.sourceGeometrySha256,createHash('sha256').update(await readFile(new URL('../assets/resources/models/CampusTeachingCVisual.glb',import.meta.url))).digest('hex'));
  assert.equal(data.seats,30);assert.equal(data.lightingBaked,false);assert.ok(gltf.meshes.length<=20);
  let triangles=0;
  for(const mesh of gltf.meshes)for(const p of mesh.primitives){
    const positions=accessor(p.attributes.POSITION),uv=accessor(p.attributes.TEXCOORD_0),indices=accessor(p.indices);
    assert.equal(uv.count,positions.count);assert.equal(accessor(p.attributes.NORMAL).count,positions.count);
    assert.ok(positions.count<65536);assert.ok(indices.values.every(i=>Number.isInteger(i)&&i>=0&&i<positions.count));triangles+=indices.count/3;
  }
  assert.ok(triangles>20000&&triangles<160000,`${triangles} runtime furniture triangles`);
  // Five original pigment images, with no exported lamps or animation.
  assert.equal(gltf.images.length,5);assert.ok(!('extensionsUsed' in gltf)||!JSON.stringify(gltf).includes('KHR_lights_punctual'));
});

test('replacement collision keeps the central aisle and front/rear door approaches clear',()=>{
  const manifest=validateFurnitureManifest(data),boxes=furnitureGameplayBoxes(manifest);
  assert.equal(boxes.filter(b=>/desk \d+ timber top/.test(b.name)).length,30);
  assert.equal(boxes.filter(b=>/curved plywood back/.test(b.name)).length,30);
  assert.equal(boxes.filter(b=>/shaped seat/.test(b.name)).length,30);
  assert.ok(boxes.length>=120&&boxes.length<=140);
  const intersects=(x:number,z:number,radius=.45)=>boxes.some(b=>b.center[1]+b.size[1]/2>.6&&b.center[1]-b.size[1]/2<2.1&&Math.abs(x-b.center[0])<b.size[0]/2+radius&&Math.abs(z-b.center[2])<b.size[2]/2+radius);
  for(let x=26;x<31.9;x+=.15)assert.equal(intersects(x,19.5),false,`central aisle ${x}`);
  for(const range of [[15.2,18.1],[20.9,23.3]])for(let z=range[0];z<range[1];z+=.15)assert.equal(intersects(25.25,z),false,`front door side passage ${z}`);
  for(let z=15.65;z<23.3;z+=.15)assert.equal(intersects(31.5,z),false,`rear cross aisle ${z}`);
  assert.equal(intersects(31.5,15.65),false,'rear door approach');
  assert.ok(intersects(26.22,22.5),'desk itself blocks the player');
  assert.throws(()=>validateFurnitureManifest({...data,room:'1S07'}));
  assert.throws(()=>validateFurnitureManifest({...data,removedBatches:[...data.removedBatches,'Floor_01_wall']}));
  assert.throws(()=>validateFurnitureManifest({...data,boxes:[...data.boxes,{name:'bad',center:[0,0,0],size:[1,1,1]}]}));
});

test('contact occlusion is bounded and preserves furniture geometry',async()=>{
  const {gltf,accessor}=await loadGlb(new URL('ClassroomFurniture.glb',root).pathname);
  const hash=createHash('sha256');let contactVertices=0,dark=0,light=0;
  for(const mesh of gltf.meshes)for(const p of mesh.primitives){
    for(const index of [p.attributes.POSITION,p.attributes.NORMAL,p.attributes.TEXCOORD_0,p.indices]){
      const values=accessor(index),component=gltf.accessors[index].componentType;
      const width=component===5126||component===5125?4:component===5123?2:1,bytes=Buffer.alloc(values.values.length*width);
      values.values.forEach((value,i)=>{if(component===5126)bytes.writeFloatLE(value,i*4);else bytes.writeUIntLE(value,i*width,width);});
      hash.update(bytes);
    }
    const colors=accessor(p.attributes.COLOR_0);assert.equal(colors.count,accessor(p.attributes.POSITION).count);
    for(let i=0;i<colors.count;i++){
      const v=colors.values[i*4];assert.ok(v>=.2799&&v<=1);assert.equal(colors.values[i*4+3],1);
      assert.equal(v,colors.values[i*4+1]);assert.equal(v,colors.values[i*4+2]);
      if(v<.65)dark++;if(v>.97)light++;
    }
    contactVertices+=colors.count;
  }
  assert.equal(hash.digest('hex'),data.contactOcclusion.geometrySha256);
  assert.equal(contactVertices,data.contactOcclusion.vertices);assert.equal(data.contactOcclusion.directionalLightingBaked,false);
  assert.ok(dark>500&&light>500,'contact corners and exposed surfaces must remain distinguishable');
});
