import type {IndexedGeometry} from "./MeshGeometryChunks";

/** Folded leaf blades within the original shrub envelope, with explicit backs. */
export function appendEntranceShrub(groups:IndexedGeometry[],x:number,y:number,z:number,r:number,ry:number,seed:number):void {
  let state=(seed+1)*747796405;
  const random=():number=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  for(let i=0;i<160;i++){
    const azimuth=random()*Math.PI*2,level=random()*1.7-.85,radial=Math.sqrt(1-level*level)*(0.45+random()*.38);
    const cx=x+Math.cos(azimuth)*r*radial,cy=y+level*ry*.78,cz=z+Math.sin(azimuth)*r*radial;
    const a=random()*Math.PI*2,tilt=random()*1.5-.75;
    const halfLength=.10+random()*.055,halfWidth=.035+random()*.024;
    const ux=Math.cos(a)*halfLength,uy=tilt*halfLength,uz=Math.sin(a)*halfLength;
    const vx=-Math.sin(a)*halfWidth,vz=Math.cos(a)*halfWidth;
    const vertices=[cx-ux,cy-uy,cz-uz,cx+vx,cy,cz+vz,cx+ux,cy+uy,cz+uz,cx-vx,cy,cz-vz,cx,cy+halfWidth*.25,cz];
    const g=groups[Math.floor(random()*groups.length)],base=g.positions.length/3;
    g.positions.push(...vertices,...vertices);
    for(let j=0;j<4;j++){
      g.indices.push(base+4,base+j,base+(j+1)%4);
      g.indices.push(base+9,base+5+(j+1)%4,base+5+j);
    }
  }
}
