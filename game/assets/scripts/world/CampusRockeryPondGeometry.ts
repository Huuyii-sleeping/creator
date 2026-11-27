import {appendTeachingMesh,emptyTeachingMesh,teachingEllipsoid,teachingFace,teachingPrism,subtractTeachingHole,type TeachingMesh,type TeachingVec} from "./CampusTeachingAGeometry";
import {ROCKERY_POND_SPEC as s,ROCKERY_POND_SITE,ROCKERY_POND_WATER_POLYGON as water,ROCKERY_POND_SHRUBS,ROCKERY_POND_ROCKS,ROCKERY_POND_ENTRANCES,ROCKERY_POND_PAVING_RADII,pondOutline,type RockeryPondMaterial} from "./CampusRockeryPondLayout";
import {groundSurfaceMeshData,tileGroundRegions} from "./GroundSurfaceGeometry";

export interface PondGeometry {visual:Map<RockeryPondMaterial,TeachingMesh>;collision:Map<string,TeachingMesh>;}
// The older ellipsoid helper winds inward; reverse locally for lit, solid foliage/stones.
function pondEllipsoid(center:TeachingVec,size:TeachingVec):TeachingMesh {
  const g=teachingEllipsoid(center,size);
  for(let i=0;i<g.indices.length;i+=3)[g.indices[i+1],g.indices[i+2]]=[g.indices[i+2],g.indices[i+1]];
  g.normals=g.normals.map(n=>-n);return g;
}
export function createRockeryPondGeometry():PondGeometry {
  const visual=new Map<RockeryPondMaterial,TeachingMesh>(),collision=new Map<string,TeachingMesh>();
  const add=(key:RockeryPondMaterial,g:TeachingMesh)=>{
    let target=visual.get(key);if(!target){target=emptyTeachingMesh();visual.set(key,target);}appendTeachingMesh(target,g);
  };
  const dry=emptyTeachingMesh();
  // Replace this site's infill with real, level ground around an open basin.
  for(const b of tileGroundRegions([ROCKERY_POND_SITE],1)){
    const polygon:[number,number][]=[[b.west,b.north],[b.east,b.north],[b.east,b.south],[b.west,b.south]];
    for(const piece of subtractTeachingHole(polygon,water)){
      const face=emptyTeachingMesh();teachingFace(face,[...piece].reverse().map(([x,z])=>[x,0,z]));appendTeachingMesh(dry,face);
    }
  }
  collision.set('DryGround',dry);
  const basin=teachingPrism(water,s.bottomY,.1);add('basin',basin);collision.set('BasinFloor',basin);
  const surface=emptyTeachingMesh();
  teachingFace(surface,[...water].reverse().map(([x,z])=>[x,s.waterY,z]));add('water',surface);
  const skirt=emptyTeachingMesh();
  for(let i=0;i<water.length;i++){
    const a=water[i],b=water[(i+1)%water.length];
    teachingFace(skirt,[[a[0],s.bottomY,a[1]],[a[0],.03,a[1]],[b[0],.03,b[1]],[b[0],s.bottomY,b[1]]]);
    teachingFace(skirt,[[b[0],s.bottomY,b[1]],[b[0],.03,b[1]],[a[0],.03,a[1]],[a[0],s.bottomY,a[1]]]);
  }
  add('basin',skirt);collision.set('BasinSides',skirt);
  // Exposed inner ground, unraised; enough clearance for the existing .9m capsule.
  const paving=emptyTeachingMesh();
  for(let i=0;i<96;i++){
    const t=i*Math.PI/48,u=(i+1)*Math.PI/48;
    const a=pondOutline(t,3.4,1.78),b=pondOutline(u,3.4,1.78),c=pondOutline(u,...ROCKERY_POND_PAVING_RADII),d=pondOutline(t,...ROCKERY_POND_PAVING_RADII);
    teachingFace(paving,[a,b,c,d].map(([x,z])=>[x,.004,z]));
  }
  for(const e of ROCKERY_POND_ENTRANCES){
    appendTeachingMesh(paving,groundSurfaceMeshData([{west:e.x-.9,east:e.x+.9,north:1.9,south:3.8}],.005));
  }
  add('paving',paving);
  const rim=emptyTeachingMesh();
  for(let i=0;i<60;i++){
    const t=i*Math.PI/30,[x,z]=pondOutline(t),h=.24+.025*Math.sin(i*2.1);
    const g=pondEllipsoid([x,h/2-.01,z],[.45,h,.32]);add(i%3?'stone':'stoneLight',g);appendTeachingMesh(rim,g);
  }
  collision.set('LowStoneRim',rim);
  // Angular clustered rockery; face colors expose the low-poly rock structure.
  const rockCollision=emptyTeachingMesh();
  for(const [i,r]of ROCKERY_POND_ROCKS.entries()){
    const g=emptyTeachingMesh(),rings=5,sides=9;
    const p=(u:number,v:number):TeachingVec=>{
      const wrapped=u%sides,a=wrapped*Math.PI*2/sides,b=v*Math.PI/rings,f=1+.1*Math.sin(wrapped*12.7+v*4.3+i)*Math.sin(b);
      return [r.center[0]+Math.sin(b)*Math.cos(a)*r.size[0]/2*f,r.center[1]+Math.cos(b)*r.size[1]/2*f,r.center[2]+Math.sin(b)*Math.sin(a)*r.size[2]/2*f];
    };
    for(let v=0;v<rings;v++)for(let u=0;u<sides;u++){
      const face=emptyTeachingMesh();
      teachingFace(face,[p(u,v),p(u+1,v+1),p(u,v+1)]);
      teachingFace(face,[p(u,v),p(u+1,v),p(u+1,v+1)]);
      add((u+v+i)%9===0?'rockDark':(u+v)%7===0?'rockLight':'rock',face);appendTeachingMesh(g,face);
    }
    appendTeachingMesh(rockCollision,g);
  }
  collision.set('Rockery',rockCollision);
  for(const p of ROCKERY_POND_SHRUBS){
    add((['leaf','leafDark','leafLight'] as const)[p.index%3],pondEllipsoid([p.x,p.height*.48,p.z],[.74,p.height,.66]));
  }
  // Tiny flat leaves clustered in patches, keeping most of the water visible.
  const patches=[[-3.5,.3,.5,.22],[-3,-.4,.45,.2],[-2, .57,.4,.15],[-.9,.68,.5,.13],[1,.68,.6,.13],[2.6,.35,.5,.27],[3.6,-.07,.47,.3],[2.45,-.53,.4,.16]];
  let seed=27;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(const [cx,cz,rx,rz]of patches)for(let j=0;j<85;j++){
    const t=random()*Math.PI*2,r=Math.sqrt(random()),x=(cx+rx*r*Math.cos(t))*.64,z=(cz+rz*r*Math.sin(t))*1.28,leaf=emptyTeachingMesh();
    teachingFace(leaf,Array.from({length:6},(_,k)=>[x+.022*Math.cos(-k*Math.PI/3),s.waterY+.008,z+.016*Math.sin(-k*Math.PI/3)] as TeachingVec));
    add(j%4?'duckweed':'duckweedLight',leaf);
  }
  // Site exterior stays the same gray as the campus; dry floor has a single collision.
  return {visual,collision};
}
