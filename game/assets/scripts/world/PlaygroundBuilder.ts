import { _decorator, Color, Component, Node, Vec3 } from "cc";

import { PLAYGROUND_LAYOUT } from "./PlaygroundLayout";
import {
  createRuntimeBox,
  createRuntimeBoxCollider,
  createRuntimeMaterial,
} from "./RuntimeAssets";

const { ccclass } = _decorator;

@ccclass("PlaygroundBuilder")
export class PlaygroundBuilder extends Component {
  public buildCollisionWorld(): Node {
    const root = new Node("PlaygroundCollisionWorld");
    this.node.addChild(root);
    for (const placement of PLAYGROUND_LAYOUT.collisions) {
      const collider = createRuntimeBoxCollider(
        placement.name,
        root,
        new Vec3(...placement.position),
        new Vec3(...placement.size),
      );
      collider.setRotationFromEuler(placement.rotation[0], placement.rotation[1], placement.rotation[2]);
    }
    return root;
  }

  // Keep a solid, visible world if the optional art asset fails to load.
  public buildFallback(): void {
    const red = createRuntimeMaterial({
      name: "PlaygroundFallbackRubber",
      color: new Color(199, 71, 67),
      roughness: 0.9,
    });
    const concrete = createRuntimeMaterial({
      name: "PlaygroundFallbackStructure",
      color: new Color(224, 225, 211),
      roughness: 0.88,
    });
    for (const placement of PLAYGROUND_LAYOUT.collisions) {
      const ground = /Ground|Extension|apron|Training/.test(placement.name);
      const node = createRuntimeBox({
        name: placement.name,
        parent: this.node,
        position: new Vec3(...placement.position),
        size: new Vec3(...placement.size),
        material: ground ? red : concrete,
        castShadow: !ground,
      });
      node.setRotationFromEuler(placement.rotation[0], placement.rotation[1], placement.rotation[2]);
    }
  }
}
