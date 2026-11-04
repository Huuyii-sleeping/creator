import {Node,Prefab,resources,warn,type Scene} from "cc";
import {type PlayerController} from "../player/PlayerController";
import {CampusTeachingABuilder} from "./CampusTeachingABuilder";
export function loadCampusTeachingA(scene:Scene,player:Node,motor:PlayerController):Promise<CampusTeachingABuilder|null> {
  return new Promise(resolve=>resources.load("models/CampusTeachingAVisual/CampusTeachingAVisual",Prefab,(error,prefab)=>{
    if(!scene.isValid||!player.isValid){resolve(null);return;}
    const root=new Node("CampusTeachingARoot");scene.addChild(root);
    const builder=root.addComponent(CampusTeachingABuilder);
    if(error||!prefab?.validate())warn("Teaching A GLB unavailable; using the matching procedural model.",error);
    builder.build(error||!prefab?.validate()?null:prefab);builder.bindPlayer(player,motor);resolve(builder);
  }));
}
