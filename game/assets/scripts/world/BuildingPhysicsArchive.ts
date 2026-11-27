/** Lossless storage of the original exported JSON. Web builds use native gzip
 * decoding; GameBootstrap falls back to original JSON on unsupported hosts. */
export interface BuildingPhysicsArchive {
  format:"campus-physics-gzip-v1";
  sourceSha256:string;
  originalBytes:number;
  data:string;
}
export async function unpackBuildingPhysics(value:unknown):Promise<unknown> {
  const archive=value as BuildingPhysicsArchive;
  if(!archive||archive.format!=="campus-physics-gzip-v1"||typeof archive.data!=="string"||
    !Number.isInteger(archive.originalBytes)||archive.originalBytes<1||archive.originalBytes>100_000_000||
    !/^[a-f0-9]{64}$/.test(archive.sourceSha256))throw new Error("Invalid building physics archive");
  if(typeof DecompressionStream==="undefined"||typeof Response==="undefined"||typeof atob==="undefined")
    throw new Error("Native gzip decoding is unavailable");
  const native=(Uint8Array as unknown as {fromBase64?:(input:string,options:{lastChunkHandling:string})=>Uint8Array}).fromBase64;
  let bytes:Uint8Array;
  if(native)bytes=native(archive.data,{lastChunkHandling:"strict"});
  else {
    const binary=atob(archive.data);bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  }
  const input=new Response(bytes).body;
  if(!input)throw new Error("Empty physics archive");
  const output=await new Response(input.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  if(output.byteLength!==archive.originalBytes)throw new Error("Physics archive length mismatch");
  return JSON.parse(new TextDecoder().decode(output));
}
