import {emptyTeachingMesh,appendTeachingMesh,teachingBeam,teachingFace,type TeachingMesh,type TeachingVec} from "./CampusTeachingAGeometry";
import {STAFF_PARKING_PLANTING_SPEC as s,STAFF_PARKING_PLANTING_BEDS,STAFF_PARKING_PINES,STAFF_PARKING_VINE_SEGMENTS} from "./CampusStaffParkingPlantingLayout";
export type ParkingPlantColor=keyof typeof s.colors;
export function createStaffParkingPlantingGeometry():Map<ParkingPlantColor,TeachingMesh> {
  const batches=new Map<ParkingPlantColor,TeachingMesh>();let state=s.seed as number;
  const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const get=(key:ParkingPlantColor)=>{let g=batches.get(key);if(!g){g=emptyTeachingMesh();batches.set(key,g);}return g;};
  const beam=(key:ParkingPlantColor,a:TeachingVec,b:TeachingVec,r:number)=>appendTeachingMesh(get(key),teachingBeam(a,b,r,6));
  const clump=(key:ParkingPlantColor,c:TeachingVec,r:TeachingVec,seed:number)=>{
    const g=get(key),point=(i:number,j:number):TeachingVec=>{const a=i*Math.PI*2/9,phi=j*Math.PI/5,bulge=1+.09*Math.sin(i*3+j+seed);
      return[c[0]+r[0]*Math.sin(phi)*Math.cos(a)*bulge,c[1]+r[1]*Math.cos(phi),c[2]+r[2]*Math.sin(phi)*Math.sin(a)*bulge];};
    for(let j=0;j<5;j++)for(let i=0;i<9;i++){
      if(j===0)teachingFace(g,[point(i+1,j+1),point(i,j+1),point(i,j)]);
      else if(j===4)teachingFace(g,[point(i+1,j),point(i,j+1),point(i,j)]);
      else teachingFace(g,[point(i+1,j),point(i+1,j+1),point(i,j+1),point(i,j)]);
    }
  };
  const leaf=(key:ParkingPlantColor,c:TeachingVec,tangent:TeachingVec,r:number,phase:number)=>{
    const g=get(key),side:TeachingVec=[tangent[2],0,-tangent[0]],point=(u:number,v:number):TeachingVec=>[
      c[0]+tangent[0]*u+side[0]*v*.28,c[1]+v,c[2]+tangent[2]*u+side[2]*v*.28];
    const p=[point(-r,0),point(-r*.55,r*.7),point(0,r*.58),point(r*.55,r*.7),point(r,0),point(0,-r*1.12)];
    // A folded, pointed leaf reads as foliage even where the fence is viewed edge-on.
    p.forEach(v=>{v[1]+=.012*Math.sin(phase);});teachingFace(g,p);teachingFace(g,[...p].reverse());
  };
  for(const q of STAFF_PARKING_PLANTING_BEDS){
    teachingFace(get("grass"),[[q.west,s.grassSurfaceM,q.north],[q.west,s.grassSurfaceM,q.south],[q.east,s.grassSurfaceM,q.south],[q.east,s.grassSurfaceM,q.north]]);
    const count=Math.round((q.east-q.west)*(q.south-q.north)*s.grassTuftsPerM2);
    for(let i=0;i<count;i++){
      const x=q.west+.04+random()*(q.east-q.west-.08),z=q.north+.04+random()*(q.south-q.north-.08);
      const h=s.grassHeightMinM+random()*(s.grassHeightMaxM-s.grassHeightMinM),a=random()*Math.PI*2,r=.014+random()*.02;
      const key=(['grass','grassLight','grassDark'] as const)[i%3],g=get(key);
      for(const aa of [a,a+1.3]){
        const dx=Math.cos(aa)*r,dz=Math.sin(aa)*r;
        const p:TeachingVec[]=[[x-dx,s.grassSurfaceM,z-dz],[x+dx,s.grassSurfaceM,z+dz],[x+r*.6,h,z]];
        teachingFace(g,p);teachingFace(g,[...p].reverse());
      }
    }
  }
  for(const [si,f]of STAFF_PARKING_VINE_SEGMENTS.entries()){
    const dx=f.end[0]-f.start[0],dz=f.end[1]-f.start[1],length=Math.hypot(dx,dz),tx=dx/length,tz=dz/length;
    const nx=tz,nz=-tx,count=Math.ceil(length/s.vineSpacingM);
    const p=(u:number,y:number,n:number):TeachingVec=>[f.start[0]+tx*u+nx*n,y,f.start[1]+tz*u+nz*n];
    for(let i=0;i<=count;i++){
      const at=length*i/count,phase=random()*Math.PI*2,top=1.35+random()*.77;
      let previous=p(at,.03,.07);
      for(let j=1;j<=12;j++){
        const t=j/12,u=Math.max(.02,Math.min(length-.02,at+.16*Math.sin(t*7+phase))),next=p(u,.03+t*top,.07+.02*Math.sin(t*8));
        beam("ivyDark",previous,next,.012);previous=next;
      }
      for(let j=0;j<50;j++){
        const t=random(),u=at+.16*Math.sin(t*7+phase)+(random()-.5)*.45;
        if(u<.015||u>length-.015)continue;
        leaf((['ivy','ivyLight','ivyDark'] as const)[(i+j+si)%3],p(u,.12+t*top,.07+(random()-.5)*.15),[tx,0,tz],.065+random()*.055,phase);
      }
      if(i%3===0)for(let j=0;j<10;j++){
        const u=Math.min(length-.02,at+.06*j);
        leaf("ivy",p(u,1.92+.08*Math.sin(j*.4),.03),[tx,0,tz],.115,j);
      }
    }
  }
  for(const [ti,p]of STAFF_PARKING_PINES.entries()){
    beam("bark",[p.x,.02,p.z],[p.x,p.height-.15,p.z],s.pineTrunkRadiusM);
    for(let level=0;level<5;level++){
      const y=.85+level*(p.height-.9)/5,r=(1.03-level*.16)*(p.height/3.1);
      for(let branch=0;branch<7;branch++){
        const a=branch*Math.PI*2/7+level*.65,rr=r*(.48+random()*.32),x=p.x+Math.cos(a)*rr,z=p.z+Math.sin(a)*rr;
        beam("bark",[p.x,y+.12,p.z],[x,y-.05,z],.016);
        clump((['pine','pineLight','pineDark'] as const)[(level+branch)%3],[x,y+.05,z],[r*.54,.135,r*.44],ti+level+branch);
      }
    }
    clump("pineLight",[p.x,p.height-.28,p.z],[.20,.26,.20],ti);
  }
  return batches;
}
