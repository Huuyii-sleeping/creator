import {_decorator,Color,Component,Material,Vec3} from "cc";
import {createEastBoundaryWall,createEastBoundaryCollisions,createNorthBoundaryWall,createNorthBoundaryCollisions,createWestBoundaryWalls,createWestBoundaryCollisions,EAST_BOUNDARY_SPEC} from "./CampusEastBoundaryLayout";
import {CAMPUS_WORLD_BOUNDS} from "./CampusWorldBounds";
import {createRuntimeBox,createRuntimeBoxCollider,createRuntimeMaterial} from "./RuntimeAssets";
const {ccclass}=_decorator;
@ccclass("CampusEastBoundaryBuilder")
export class CampusEastBoundaryBuilder extends Component {
  private material:Material|null=null;
  public build():void {
    const wall=createEastBoundaryWall(CAMPUS_WORLD_BOUNDS),hex=EAST_BOUNDARY_SPEC.color;
    this.material=createRuntimeMaterial({name:wall.name,color:new Color(parseInt(hex.slice(1,3),16),
      parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)),roughness:.96});
    for(const w of [wall,createNorthBoundaryWall(CAMPUS_WORLD_BOUNDS),...createWestBoundaryWalls(CAMPUS_WORLD_BOUNDS)])
      createRuntimeBox({name:w.name,parent:this.node,position:new Vec3(...w.position),size:new Vec3(...w.size),material:this.material});
    for(const c of [...createEastBoundaryCollisions(CAMPUS_WORLD_BOUNDS),...createNorthBoundaryCollisions(CAMPUS_WORLD_BOUNDS),...createWestBoundaryCollisions(CAMPUS_WORLD_BOUNDS)])
      createRuntimeBoxCollider(c.name,this.node,new Vec3(...c.position),new Vec3(...c.size));
  }
  protected onDestroy():void {this.material?.destroy();}
}
