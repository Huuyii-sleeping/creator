import {appendTeachingMesh,emptyTeachingMesh,teachingBox,teachingBeam,type TeachingMesh,type TeachingVec} from "./CampusTeachingAGeometry";
import {NORTH_EAST_PLANTING_REGIONS,NORTH_EAST_PLANTING_SPEC as s,NORTH_EAST_PLANTING_CURBS,NORTH_EAST_PLANTING_SHRUBS,NORTH_EAST_PINES,type NorthEastPlantingMaterial} from "./CampusNorthEastPlantingLayout";
export interface NorthEastPlantingBatch {material:NorthEastPlantingMaterial;mesh:TeachingMesh;}
// Shared low-resolution, outward-wound foliage mesh. Group by material, not by plant.
function ellipsoid(center:TeachingVec,radii:TeachingVec,yaw=0):TeachingMesh {
  const g=emptyTeachingMesh(),rings=5,sides=10,c=Math.cos(yaw),s=Math.sin(yaw);
  for(let j=0;j<=rings;j++)for(let i=0;i<=sides;i++){
    const a=Math.PI*j/rings,t=i*Math.PI*2/sides,x=Math.sin(a)*Math.cos(t),y=Math.cos(a),z=Math.sin(a)*Math.sin(t);
    g.positions.push(center[0]+x*radii[0]*c-z*radii[2]*s,center[1]+y*radii[1],center[2]+x*radii[0]*s+z*radii[2]*c);
    const nx=x/radii[0],ny=y/radii[1],nz=z/radii[2],length=Math.hypot(nx,ny,nz);
    g.normals.push((nx*c-nz*s)/length,ny/length,(nx*s+nz*c)/length);g.uvs.push(i/sides,j/rings);
  }
  for(let j=0;j<rings;j++)for(let i=0;i<sides;i++){
    const a=j*(sides+1)+i,d=a+sides+1;
    if(j>0)g.indices.push(a,a+1,d);
    if(j<rings-1)g.indices.push(a+1,d+1,d);
  }return g;
}
export function createNorthEastPlantingGeometry():NorthEastPlantingBatch[] {
  const batches:NorthEastPlantingBatch[]=[],latest=new Map<NorthEastPlantingMaterial,TeachingMesh>();
  const add=(material:NorthEastPlantingMaterial,part:TeachingMesh)=>{
    let mesh=latest.get(material);
    if(!mesh||mesh.positions.length/3+part.positions.length/3>48000){mesh=emptyTeachingMesh();latest.set(material,mesh);batches.push({material,mesh});}
    appendTeachingMesh(mesh,part);
  };
  for(const b of NORTH_EAST_PLANTING_REGIONS)add('soil',teachingBox([(b.west+b.east)/2,s.soilTopM/2,(b.north+b.south)/2],[b.east-b.west,s.soilTopM,b.south-b.north]));
  for(const c of NORTH_EAST_PLANTING_CURBS)add('curb',teachingBox(c.position,c.size));
  const keys=['leaf','leafDark','leafLight'] as const;
  for(const p of NORTH_EAST_PLANTING_SHRUBS)add(keys[p.seed%3],ellipsoid([p.x,(s.soilTopM+p.topM)/2,p.z],[.37,(p.topM-s.soilTopM)/2,.35]));
  // Match the approved tall, tapering pine silhouette, with twelve branch whorls.
  for(const [i,p]of NORTH_EAST_PINES.entries()){
    add('bark',teachingBeam([p.x,.03,p.z],[p.x,p.heightM-.25,p.z],s.trunkRadiusM,10));
    for(let tier=0;tier<12;tier++){
      const y=5.3+tier*.94,radius=p.radiusM/1.4*(1-tier/13)**.8,count=tier<8?7:6;
      for(let j=0;j<count;j++){
        const angle=j*Math.PI*2/count+tier*.81+i*.4,r=radius*(.94+.1*Math.sin(tier*7+j*13+i)),dx=Math.cos(angle),dz=Math.sin(angle);
        add('bark',teachingBeam([p.x,y+.35,p.z],[p.x+dx*r,y+.16,p.z+dz*r],Math.max(.025,.075*(1-tier/15)),6));
        for(let k=0;k<3;k++){
          const f=.45+k*.24;
          add((j+k+tier)%4?'leafDark':'leaf',ellipsoid([p.x+dx*r*f,y+.38+k*.07,p.z+dz*r*f],
            [Math.max(.21,r*.39),.43+radius*.07,Math.max(.22,r*.24)],angle));
        }
      }
    }
    add('leafDark',ellipsoid([p.x,p.heightM-.9,p.z],[.52,.9,.5]));
  }
  return batches;
}
