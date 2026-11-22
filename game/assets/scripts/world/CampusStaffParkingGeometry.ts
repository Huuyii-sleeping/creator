import {emptyTeachingMesh,appendTeachingMesh,teachingBox,teachingBeam,teachingFace,type TeachingMesh,type TeachingVec} from "./CampusTeachingAGeometry";
import {STAFF_PARKING_SPEC as s,STAFF_PARKING_WALLS,STAFF_PARKING_POSTS,STAFF_PARKING_VEHICLES,STAFF_PARKING_BOUNDARY_SEGMENTS} from "./CampusStaffParkingLayout";
export type ParkingColor=keyof typeof s.colors;
export function createStaffParkingGeometry():Map<ParkingColor,TeachingMesh> {
  const batches=new Map<ParkingColor,TeachingMesh>();
  const add=(key:ParkingColor,mesh:TeachingMesh)=>{let target=batches.get(key);if(!target){target=emptyTeachingMesh();batches.set(key,target);}appendTeachingMesh(target,mesh);};
  const box=(key:ParkingColor,p:TeachingVec,size:TeachingVec)=>add(key,teachingBox(p,size));
  const beam=(key:ParkingColor,a:TeachingVec,b:TeachingVec,r:number)=>add(key,teachingBeam(a,b,r,6));
  // Match the existing 2m iron boundary fence: slim pickets, two rails and pointed tips.
  for(const f of STAFF_PARKING_BOUNDARY_SEGMENTS){
    const dx=f.end[0]-f.start[0],dz=f.end[1]-f.start[1],length=Math.hypot(dx,dz),panels=Math.ceil(length/2.4);
    for(let i=0;i<=panels;i++){
      const x=f.start[0]+dx*i/panels,z=f.start[1]+dz*i/panels;
      box("fence",[x,f.height/2,z],[.07,f.height,.07]);
    }
    for(const y of [.28,f.height-.25])beam("fence",[f.start[0],y,f.start[1]],[f.end[0],y,f.end[1]],.013);
    const count=Math.max(2,Math.ceil(length/.14));
    for(let i=1;i<count;i++){
      const x=f.start[0]+dx*i/count,z=f.start[1]+dz*i/count;
      beam("fence",[x,.08,z],[x,f.height-.1,z],.013);
      const tip=emptyTeachingMesh(),r=.021,y=f.height-.1;
      const ring:TeachingVec[]=[[x-r,y,z],[x,y,z+r],[x+r,y,z],[x,y,z-r]];
      for(let k=0;k<4;k++)teachingFace(tip,[ring[k],ring[(k+1)%4],[x,f.height,z]]);
      teachingFace(tip,[...ring].reverse());add("fence",tip);
    }
  }
  const roofY=(z:number)=>s.northRoofHeightM+(s.southRoofHeightM-s.northRoofHeightM)*z/s.depthM;
  for(const w of STAFF_PARKING_WALLS){box("wall",w.position,w.size);box("cap",[w.position[0],s.wallHeightM+.03,w.position[2]],[w.size[0],.06,w.size[2]]);}
  for(const p of STAFF_PARKING_POSTS){box("metal",[p.x,p.height/2,p.z],[s.postWidthM,p.height,s.postWidthM]);box("metal",[p.x,.72,p.z],[.2,.04,.2]);}
  for(let x=0;x<=s.widthM;x+=s.postPitchM){
    beam("metal",[x,roofY(0)-.08,0],[x,roofY(s.depthM)-.08,s.depthM],.075);
    for(const z of [0,s.depthM]){const sign=z===0?1:-1;beam("metal",[x,roofY(z)-.62,z],[x,roofY(z+sign*.6)-.08,z+sign*.6],.035);}
  }
  for(const z of [0,3,6,9,12])beam("metal",[0,roofY(z)-.08,z],[28,roofY(z)-.08,z],.06);
  // Closed roof skin, with narrow raised folds following the direction of drainage.
  const roof=emptyTeachingMesh(),a=-s.roofOverhangM,b=s.widthM+s.roofOverhangM,c=-s.roofOverhangM,d=s.depthM+s.roofOverhangM;
  const p:TeachingVec[]=[[a,roofY(c),c],[a,roofY(d),d],[b,roofY(d),d],[b,roofY(c),c]];
  teachingFace(roof,p);teachingFace(roof,[...p].reverse().map(([x,y,z])=>[x,y-.055,z] as TeachingVec));
  for(let i=0;i<4;i++){const u=p[i],v=p[(i+1)%4];teachingFace(roof,[v,u,[u[0],u[1]-.055,u[2]],[v[0],v[1]-.055,v[2]]]);}add("roof",roof);
  for(let x=a;x<=b;x+=.32)beam("roofRib",[x,roofY(c)+.01,c],[x,roofY(d)+.01,d],.018);
  for(const v of STAFF_PARKING_VEHICLES){
    const point=(x:number,y:number,z:number):TeachingVec=>[v.x+x,y,v.z+z*v.facing];
    const vb=(k:ParkingColor,a:TeachingVec,b:TeachingVec,r=.025)=>beam(k,point(...a),point(...b),r);
    const cube=(k:ParkingColor,p:TeachingVec,size:TeachingVec)=>box(k,point(...p),size);
    const radius=v.kind==="bicycle"?.33:.29;
    for(const z of [-.65,.65]){
      for(let i=0;i<18;i++){
        const a=i*Math.PI/9,b=(i+1)*Math.PI/9;
        vb("tire",[0,radius+radius*Math.sin(a),z+radius*Math.cos(a)],[0,radius+radius*Math.sin(b),z+radius*Math.cos(b)],v.kind==="bicycle"?.034:.055);
        if(i%3===0)vb("rim",[0,radius,z],[0,radius+radius*.88*Math.sin(a),z+radius*.88*Math.cos(a)],.008);
      }
      vb("rim",[-.1,radius,z],[.1,radius,z],.018);
    }
    if(v.kind==="bicycle"){
      for(const [a,b]of [ [[0,.33,-.65],[0,.34,0]],[[0,.34,0],[0,.9,-.28]],[[0,.9,-.28],[0,.33,-.65]],[[0,.9,-.28],[0,.92,.43]],[[0,.92,.43],[0,.34,0]],[[0,.92,.43],[0,.33,.65]] ] as [TeachingVec,TeachingVec][])vb(v.color,a,b);
      vb("metal",[0,.87,-.28],[0,1,-.28],.022);cube("seat",[0,1.03,-.28],[.22,.065,.33]);
      vb("metal",[0,.92,.43],[0,1.18,.41],.025);vb("seat",[-.29,1.18,.41],[.29,1.18,.41],.023);
      cube("metal",[0,.76,-.68],[.29,.035,.38]);
      vb("metal",[-.16,.34,0],[.16,.34,0],.02);cube("seat",[-.18,.34,0],[.12,.04,.16]);cube("seat",[.18,.34,0],[.12,.04,.16]);
    }else{
      cube(v.color,[0,.48,-.12],[.48,.35,.94]);cube("seat",[0,.87,-.27],[.46,.12,.72]);
      cube(v.color,[0,.57,.52],[.43,.54,.18]);vb("metal",[0,.3,.65],[0,1.05,.52],.05);
      vb("metal",[0,1.05,.52],[0,1.19,.43],.032);vb("seat",[-.34,1.19,.43],[.34,1.19,.43],.03);
      cube("cream",[0,.92,.63],[.24,.16,.04]);cube("red",[0,.62,-.75],[.25,.09,.03]);
      if(v.kind==="motorcycle"){cube(v.color,[0,.84,.12],[.42,.27,.35]);vb("metal",[.26,.4,-.66],[.26,.4,.1],.055);}
    }
    vb("metal",[0,.35,-.1],[.22,.025,-.22],.018);
  }
  return batches;
}
