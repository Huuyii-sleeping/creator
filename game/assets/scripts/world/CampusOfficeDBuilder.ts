import {_decorator,Prefab} from "cc";
import {CampusTeachingBBuilder,type TeachingBPhysics} from "./CampusTeachingBBuilder";
import {OFFICE_D_ORIGIN,createOfficeDSiteGround} from "./CampusOfficeDLayout";
const {ccclass}=_decorator;
@ccclass("CampusOfficeDBuilder")
export class CampusOfficeDBuilder extends CampusTeachingBBuilder {
  public build(prefab:Prefab|null,data:TeachingBPhysics):void {
    super.build(prefab,data,{origin:OFFICE_D_ORIGIN,yawDeg:0,label:"办公D楼",
      siteGround:createOfficeDSiteGround(),hideCourtyard:false});
  }
}
