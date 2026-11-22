import {BUILDING_PLANTER_SEGMENTS,BUILDING_PLANTER_SPEC as s,buildingPlanterPolygon,type PlanterPoint,type PlanterBuilding} from './CampusBuildingPlanterLayout';
import {emptyTeachingMesh,teachingFace,teachingEllipsoid,appendTeachingMesh,type TeachingMesh,type TeachingVec} from './CampusTeachingAGeometry';
export function createBuildingPlanterGeometry(building:PlanterBuilding){
  const result={planter:emptyTeachingMesh(),soil:emptyTeachingMesh(),leaf:emptyTeachingMesh(),leafLight:emptyTeachingMesh(),leafDark:emptyTeachingMesh(),collision:emptyTeachingMesh()};
  const prism=(g:TeachingMesh,points:PlanterPoint[],height:number)=>{
    const area=points.reduce((v,p,i)=>{const q=points[(i+1)%points.length];return v+p[0]*q[1]-p[1]*q[0];},0);
    const p=area>0?points:[...points].reverse(),top=p.map(([x,z])=>[x,height,z] as TeachingVec);
    teachingFace(g,[...top].reverse());
    for(let i=0;i<p.length;i++){const j=(i+1)%p.length;teachingFace(g,[top[i],top[j],[p[j][0],0,p[j][1]],[p[i][0],0,p[i][1]]]);}
  };
  let seed=0;
  for(const bed of BUILDING_PLANTER_SEGMENTS.filter(p=>p.building===building)){
    const {inner0:a,inner1:b,outer0:c,outer1:d}=bed,length=Math.hypot(b[0]-a[0],b[1]-a[1]),width=Math.hypot(c[0]-a[0],c[1]-a[1]);
    const at=(t:number,u:number):PlanterPoint=>[a[0]*(1-t)*(1-u)+b[0]*t*(1-u)+c[0]*(1-t)*u+d[0]*t*u,a[1]*(1-t)*(1-u)+b[1]*t*(1-u)+c[1]*(1-t)*u+d[1]*t*u];
    const patch=(g:TeachingMesh,t0:number,t1:number,u0:number,u1:number,h:number)=>prism(g,[at(t0,u0),at(t1,u0),at(t1,u1),at(t0,u1)],h);
    const w=s.planterWallM/width,t0=bed.capStart?s.planterWallM/length:0,t1=bed.capEnd?1-s.planterWallM/length:1;
    patch(result.planter,0,1,0,w,s.planterHeightM);patch(result.planter,0,1,1-w,1,s.planterHeightM);
    if(bed.capStart)patch(result.planter,0,t0,w,1-w,s.planterHeightM);
    if(bed.capEnd)patch(result.planter,t1,1,w,1-w,s.planterHeightM);
    patch(result.soil,t0,t1,w,1-w,s.planterHeightM-.04);
    prism(result.collision,buildingPlanterPolygon(bed),s.plantTopM);
    // Fill broad standalone beds; narrow perimeter beds retain their original rows.
    const rowCount=Math.ceil((width-1.1)/.65)+1;
    const rows=width>2?Array.from({length:rowCount},(_,i)=>(.55+(width-1.1)*i/(rowCount-1))/width):width<1.15?[.5]:[.4,.6];
    const count=Math.max(1,Math.ceil(length/(width<1.15?.28:.55)));
    for(let i=0;i<count;i++)for(const u of rows){
      const t=(i+.5)/count;
      const [x,z]=at(t,u),available=Math.min(u,1-u)*width-s.planterWallM-.035,
        radius=Math.min(width>2?.48:.42,available),top=s.plantTopM-.055*(seed%5)/4,y=(s.planterHeightM+top)/2,ry=(top-s.planterHeightM)/2;
      // Keep shrubs clear of caps and preserve the same rounded leaves and colour palette as C.
      if((bed.capStart&&length*t<radius+.18)||(bed.capEnd&&length*(1-t)<radius+.18))continue;
      const g=[result.leaf,result.leafLight,result.leafDark][seed%3];
      const diameterScale=width>2?2:1;
      appendTeachingMesh(g,teachingEllipsoid([x,y,z],[radius*diameterScale,ry*diameterScale,radius*diameterScale]));
      for(let j=0;j<8;j++){
        const angle=j*2.399+seed,level=.2+((j*37+seed)%73)/100,r=radius*Math.sqrt(1-level*level),dx=Math.cos(angle),dz=Math.sin(angle),cx=x+r*dx,cz=z+r*dz,cy=y+ry*level;
        const vertices:TeachingVec[]=[[cx-dz*.05,cy,cz+dx*.05],[cx+dx*.06,cy+.04,cz+dz*.06],[cx+dz*.05,cy,cz-dx*.05]];
        teachingFace(g,vertices);teachingFace(g,[...vertices].reverse());
      }seed++;
    }
  }
  return result;
}
