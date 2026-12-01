import assert from'node:assert/strict';import{test}from'node:test';import{readFile}from'node:fs/promises';import{createHash}from'node:crypto';import{inflateSync}from'node:zlib';
const root=new URL('../assets/resources/art/TeachingCEntrance/',import.meta.url),manifest=JSON.parse(await readFile(new URL('DaylightTransfer.manifest.json',root),'utf8'));
async function png(name:string){const b=await readFile(new URL(name,root)),w=b.readUInt32BE(16),h=b.readUInt32BE(20);assert.equal(b[24],8);assert.equal(b[25],6);const pieces:Buffer[]=[];for(let at=8;at<b.length;){const n=b.readUInt32BE(at),type=b.toString('ascii',at+4,at+8);if(type==='IDAT')pieces.push(b.subarray(at+8,at+8+n));at+=n+12;}const rows=inflateSync(Buffer.concat(pieces)),pixels=Buffer.alloc(w*h*4);for(let y=0;y<h;y++){assert.equal(rows[y*(w*4+1)],0);rows.copy(pixels,y*w*4,y*(w*4+1)+1,(y+1)*(w*4+1));}return{w,h,pixels,bytes:b};}
test('C sky-transfer maps retain source provenance and finite, nonuniform environment coefficients',async()=>{
 const source=await readFile(new URL('../assets/resources/models/CampusTeachingCVisual.glb',import.meta.url));assert.equal(createHash('sha256').update(source).digest('hex'),manifest.sourceSha256);assert.equal(manifest.directionalSunBaked,false);assert.equal(manifest.bounces,1);assert.ok(manifest.skySamples>=64);
 for(const[name,sha]of Object.entries(manifest.files)){const p=await png(name);assert.equal(createHash('sha256').update(p.bytes).digest('hex'),sha);assert.ok(p.bytes.length<250000);assert.ok(p.w<=4096&&p.h<=1024);}
 const p=await png('DaylightTransfer.png');assert.equal(p.w,77*12);assert.equal(p.h,33);const energies=Array.from({length:p.w*p.h},(_,i)=>p.pixels[i*4]);assert.ok(Math.max(...energies)>200);assert.ok(energies.some(v=>v>0&&v<80),'deep-room and enclosed samples');assert.ok(energies.some(v=>v>150),'open sky samples');
 for(let f=0;f<4;f++){
  const energy=(x:number,z:number)=>p.pixels[(Math.round((z+24)/1.5)*p.w+(f*3+1)*77+Math.round((x+57)/1.5))*4];
  assert.ok(energy(28.5,22.5)>energy(28.5,16.5)+25,'window side receives more sky than the deep classroom on every floor');
 }
});
test('local reflection stores architectural pigment and unit normals rather than a baked sky photograph',async()=>{
 const pigment=await png('LocalReflectionPigment.png'),normal=await png('LocalReflectionNormal.png');assert.equal(pigment.w,256*10);assert.equal(pigment.h,128*4);assert.equal(normal.w,pigment.w);assert.equal(normal.h,pigment.h);let hits=0,sky=0;
 for(let i=0;i<pigment.pixels.length;i+=4){const a=pigment.pixels[i+3];assert.ok(a===0||a===255);assert.equal(a,normal.pixels[i+3]);if(!a){sky++;continue;}hits++;const n=[0,1,2].map(k=>normal.pixels[i+k]/255*2-1);assert.ok(Math.abs(Math.hypot(...n)-1)<.014);}
 assert.ok(hits>100000&&sky>10000);assert.equal(manifest.reflection.centersXZ.length,10);
 const buildingB=await readFile(new URL('../assets/resources/models/CampusTeachingBVisual.glb',import.meta.url));assert.equal(createHash('sha256').update(buildingB).digest('hex'),manifest.reflectionSourceBuildingBSha256);
});
