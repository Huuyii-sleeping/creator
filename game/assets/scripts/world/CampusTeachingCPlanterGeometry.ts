import {TEACHING_C_CURVED_PLANTERS,TEACHING_C_LANDSCAPE_SPEC as s,TEACHING_C_PLANTER_INNER_RADIUS as r,
  teachingCPlanterArcPoint,type LandscapePoint} from "./CampusTeachingCLandscapeLayout";
import {emptyTeachingMesh,teachingFace,type TeachingMesh,type TeachingVec} from "./CampusTeachingAGeometry";

export function createTeachingCCurvedPlanterGeometry():{planter:TeachingMesh;soil:TeachingMesh} {
  const result={planter:emptyTeachingMesh(),soil:emptyTeachingMesh()};
  const prism=(g:TeachingMesh,p:LandscapePoint[],height:number)=>{
    const top=p.map(([x,z])=>[x,height,z] as TeachingVec);
    teachingFace(g,[...top].reverse());
    for(let i=0;i<p.length;i++){
      const j=(i+1)%p.length;
      teachingFace(g,[top[i],top[j],[p[j][0],0,p[j][1]],[p[i][0],0,p[i][1]]]);
    }
  };
  for(const c of TEACHING_C_CURVED_PLANTERS){
    const wedge=(inner:number,outer:number,start=c.start,end=c.end):LandscapePoint[]=>[
      teachingCPlanterArcPoint(c.centerZ,start,inner),teachingCPlanterArcPoint(c.centerZ,start,outer),
      teachingCPlanterArcPoint(c.centerZ,end,outer),teachingCPlanterArcPoint(c.centerZ,end,inner)];
    const outer=r+s.planterWidthM,w=s.planterWallM;
    prism(result.planter,wedge(r,r+w),s.planterHeightM);
    prism(result.planter,wedge(outer-w,outer),s.planterHeightM);
    const start=c.start+(c.capStart?w/r:0),end=c.end-(c.capEnd?w/r:0);
    if(c.capStart)prism(result.planter,wedge(r+w,outer-w,c.start,start),s.planterHeightM);
    if(c.capEnd)prism(result.planter,wedge(r+w,outer-w,end,c.end),s.planterHeightM);
    prism(result.soil,wedge(r+w,outer-w,start,end),s.planterHeightM-.04);
  }
  return result;
}
