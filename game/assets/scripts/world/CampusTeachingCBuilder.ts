import {_decorator,Prefab} from "cc";
import {CampusTeachingBBuilder,type TeachingBPhysics} from "./CampusTeachingBBuilder";
import {TEACHING_C_ORIGIN,TEACHING_C_SPEC,createTeachingCSiteGround} from "./CampusTeachingCLayout";
import {CampusTeachingCClassroomFurniture} from "./CampusTeachingCClassroomFurniture";
import {CampusTeachingCEntranceAppearance} from "./CampusTeachingCEntranceAppearance";
import {CampusTeachingCFurnitureStreaming} from "./CampusTeachingCFurnitureStreaming";
import {type CRoom} from "./TeachingCFurnitureInstances";
const {ccclass}=_decorator;
@ccclass("CampusTeachingCBuilder")
export class CampusTeachingCBuilder extends CampusTeachingBBuilder {
  public build(prefab:Prefab|null,data:TeachingBPhysics):void {
    super.build(prefab,data,{origin:TEACHING_C_ORIGIN,yawDeg:TEACHING_C_SPEC.yawDeg,label:"教学C楼",
      siteGround:createTeachingCSiteGround(),hideCourtyard:false,bridgeBuilding:"C"});
    void this.node.addComponent(CampusTeachingCEntranceAppearance).apply({...data.colors,concrete:"#b9bcb5"});
    this.node.addComponent(CampusTeachingCClassroomFurniture).begin();
    const rooms=(data as TeachingBPhysics&{rooms?:CRoom[]}).rooms;
    if(rooms)this.node.addComponent(CampusTeachingCFurnitureStreaming).begin(rooms);
  }
}
