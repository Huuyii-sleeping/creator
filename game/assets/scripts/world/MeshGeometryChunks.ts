export interface IndexedGeometry {positions:number[];indices:number[];}

// Cocos 3.8 utils.createMesh writes 16-bit indices. Keep dense procedural foliage within that range.
export function splitIndexedGeometry(source:IndexedGeometry,maxVertices=60000):IndexedGeometry[] {
  if(source.positions.length/3<=maxVertices)return [source];
  const result:IndexedGeometry[]=[];
  let chunk:IndexedGeometry={positions:[],indices:[]},remap=new Map<number,number>();
  for(let i=0;i<source.indices.length;i+=3){
    const triangle=source.indices.slice(i,i+3);
    const extra=new Set(triangle.filter(index=>!remap.has(index))).size;
    if(remap.size+extra>maxVertices){result.push(chunk);chunk={positions:[],indices:[]};remap=new Map();}
    for(const index of triangle){let mapped=remap.get(index);
      if(mapped===undefined){mapped=remap.size;remap.set(index,mapped);chunk.positions.push(...source.positions.slice(index*3,index*3+3));}
      chunk.indices.push(mapped);
    }
  }
  if(chunk.indices.length)result.push(chunk);
  return result;
}
