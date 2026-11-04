import {
  _decorator,
  Camera,
  CapsuleCharacterController,
  Color,
  Component,
  DirectionalLight,
  find,
  gfx,
  Material,
  MeshRenderer,
  Node,
  PhysicsSystem,
  Prefab,
  profiler,
  resources,
  SkeletalAnimation,
  Vec3,
  instantiate,
  warn,
} from "cc";

import { WebInput } from "../platform/WebInput";
import { PlayerController } from "../player/PlayerController";
import { PlayerAvatarAnimator } from "../player/PlayerAvatarAnimator";
import { ThirdPersonCamera } from "../player/ThirdPersonCamera";
import { CourtBuilder } from "../world/CourtBuilder";
import { createCourtLayout } from "../world/CourtLayout";
import { PlaygroundBuilder } from "../world/PlaygroundBuilder";
import { CampusEntranceBuilder } from "../world/CampusEntranceBuilder";
import { CampusEntranceDiagnostics } from "../world/CampusEntranceDiagnostics";
import { CampusRoundPlanterBuilder } from "../world/CampusRoundPlanterBuilder";
import { CampusRoundPlanterDiagnostics } from "../world/CampusRoundPlanterDiagnostics";
import {CampusPoolGardenBuilder} from "../world/CampusPoolGardenBuilder";
import {CampusPoolGardenDiagnostics} from "../world/CampusPoolGardenDiagnostics";
import {CampusMainAvenueBuilder} from "../world/CampusMainAvenueBuilder";
import {CampusMainAvenueDiagnostics} from "../world/CampusMainAvenueDiagnostics";
import {CampusDormitoryBuilder} from "../world/CampusDormitoryBuilder";
import {CampusDormitoryYardBuilder} from "../world/CampusDormitoryYardBuilder";
import {CampusDormitoryDiagnostics} from "../world/CampusDormitoryDiagnostics";
import {CampusCanteenBuilder} from "../world/CampusCanteenBuilder";
import {CampusCanteenDiagnostics} from "../world/CampusCanteenDiagnostics";
import {CANTEEN_EAST_SHAPES,CANTEEN_EAST_DOORS} from "../world/CampusCanteenEastLayout";
import {createCanteenEastBatches} from "../world/CampusCanteenEastGeometry";
import {CampusGroundBuilder} from "../world/CampusGroundBuilder";
import {RoadSurfaceAppearance} from "../world/RoadSurfaceAppearance";
import { CAMPUS_WORLD_BOUNDS } from "../world/CampusWorldBounds";
import { PLAYGROUND_LAYOUT } from "../world/PlaygroundLayout";
import { PlaygroundDiagnostics } from "../world/PlaygroundDiagnostics";
import { DEBUG } from "cc/env";
import { setRuntimeStandardMaterial } from "../world/RuntimeAssets";
import { WeatherSystem } from "../world/WeatherSystem";
import { installCinematicPostProcess } from "../world/CinematicPostProcess";
import { GameSession } from "./GameSession";
import {PlayerLocationPersistence} from "./PlayerLocationPersistence";

import { PHYSICAL_DIMENSIONS } from "../world/PhysicalDimensions";

const { ccclass } = _decorator;

@ccclass("GameBootstrap")
export class GameBootstrap extends Component {
  protected start(): void {
    profiler.hideStats();
    resources.load("materials/StandardAnchor", Material, (error, anchor) => {
      if (!this.isValid) return;
      if (!error && anchor.validate()) {
        setRuntimeStandardMaterial(anchor);
      }
      this.loadCourtVisual();
    });
  }

  private loadCourtVisual(): void {
    resources.load(
      "models/CampusCourtVisual/CampusCourtVisual",
      Prefab,
      (error, prefab) => {
        if (!this.isValid) return;
        if (error || !prefab?.validate()) {
          warn(
            "CampusCourtVisual failed to load; using the procedural fallback.",
            error,
          );
          this.loadPlaygroundVisual(null);
          return;
        }
        this.loadPlaygroundVisual(prefab);
      },
    );
  }

  private loadPlaygroundVisual(courtVisualPrefab: Prefab | null): void {
    resources.load("models/CampusPlaygroundVisual/CampusPlaygroundVisual", Prefab, (error, prefab) => {
      if (!this.isValid) {
        return;
      }
      if (error || !prefab?.validate()) {
        warn("CampusPlaygroundVisual failed to load; using the solid fallback.", error);
        this.loadEntranceVisual(courtVisualPrefab, null);
        return;
      }
      this.loadEntranceVisual(courtVisualPrefab, prefab);
    });
  }

  private loadEntranceVisual(courtVisualPrefab: Prefab | null, playgroundVisualPrefab: Prefab | null): void {
    resources.load("models/CampusEntranceVisual/CampusEntranceVisual", Prefab, (error, prefab) => {
      if (!this.isValid) return;
      if (error || !prefab?.validate()) warn("CampusEntranceVisual failed to load; using the solid fallback.", error);
      this.loadRoundPlanterVisual(courtVisualPrefab, playgroundVisualPrefab, error || !prefab?.validate() ? null : prefab);
    });
  }

  private loadRoundPlanterVisual(court: Prefab | null, playground: Prefab | null, entrance: Prefab | null): void {
    resources.load("models/CampusRoundPlanterVisual/CampusRoundPlanterVisual", Prefab, (error, prefab) => {
      if (!this.isValid) return;
      if (error || !prefab?.validate()) warn("CampusRoundPlanterVisual failed to load; using the solid fallback.", error);
      this.loadPoolGardenVisual(court, playground, entrance, error || !prefab?.validate() ? null : prefab);
    });
  }

  private loadPoolGardenVisual(court: Prefab | null, playground: Prefab | null, entrance: Prefab | null, round: Prefab | null): void {
    resources.load("models/CampusPoolGardenVisual/CampusPoolGardenVisual", Prefab, (error, prefab) => {
      if (!this.isValid) return;
      if (error || !prefab?.validate()) warn("CampusPoolGardenVisual failed to load; using the solid fallback.", error);
      this.loadMainAvenueVisual(court, playground, entrance, round, error || !prefab?.validate() ? null : prefab);
    });
  }

  private loadMainAvenueVisual(court: Prefab | null, playground: Prefab | null, entrance: Prefab | null, round: Prefab | null, garden: Prefab | null): void {
    resources.load("models/CampusMainAvenueVisual/CampusMainAvenueVisual", Prefab, (error, prefab) => {
      if (!this.isValid) return;
      if (error || !prefab?.validate()) warn("CampusMainAvenueVisual failed to load; using the solid fallback.", error);
      this.loadDormitoryVisual(court, playground, entrance, round, garden, error || !prefab?.validate() ? null : prefab);
    });
  }

  private loadDormitoryVisual(court: Prefab | null, playground: Prefab | null, entrance: Prefab | null, round: Prefab | null, garden: Prefab | null, avenue: Prefab | null): void {
    resources.load("models/CampusDormitoryVisual/CampusDormitoryVisual", Prefab, (error, prefab) => {
      if (!this.isValid) return;
      if (error || !prefab?.validate()) warn("CampusDormitoryVisual failed to load; using the procedural fallback.", error);
      this.loadCanteenVisual(court, playground, entrance, round, garden, avenue, error || !prefab?.validate() ? null : prefab);
    });
  }

  private loadCanteenVisual(court:Prefab|null,playground:Prefab|null,entrance:Prefab|null,round:Prefab|null,garden:Prefab|null,avenue:Prefab|null,dorm:Prefab|null):void{
    resources.load("models/CampusCanteenVisual/CampusCanteenVisual",Prefab,(error,prefab)=>{
      if(!this.isValid)return;if(error||!prefab?.validate())warn("CampusCanteenVisual failed to load; using the procedural fallback.",error);
      const canteen=error||!prefab?.validate()?null:prefab;
      resources.load("models/CampusCanteenEastVisual/CampusCanteenEastVisual",Prefab,(eastError,eastPrefab)=>{
        if(!this.isValid)return;
        if(eastError||!eastPrefab?.validate())warn("CampusCanteenEastVisual failed to load; using the procedural fallback.",eastError);
        this.initializeGame(court,playground,entrance,round,garden,avenue,dorm,canteen,eastError||!eastPrefab?.validate()?null:eastPrefab);
      });
    });
  }

  private initializeGame(courtVisualPrefab: Prefab | null, playgroundVisualPrefab: Prefab | null, entranceVisualPrefab: Prefab | null, roundVisualPrefab: Prefab | null, gardenVisualPrefab: Prefab | null, avenueVisualPrefab: Prefab | null, dormitoryVisualPrefab: Prefab | null,canteenVisualPrefab:Prefab|null,eastVisualPrefab:Prefab|null): void {
    PhysicsSystem.instance.gravity = new Vec3(0, -9.81, 0);
    const layout = createCourtLayout();
    const scene = this.node.scene;

    const courtRoot = new Node("BasketballCourtRoot");
    scene.addChild(courtRoot);
    const courtBuilder = courtRoot.addComponent(CourtBuilder);
    if (courtVisualPrefab) {
      courtBuilder.buildCollisionWorld(layout);
      const visual = instantiate(courtVisualPrefab);
      visual.name = "CampusCourtVisual";
      courtRoot.addChild(visual);
      this.configureVisualShadows(visual);
    } else {
      courtBuilder.build(layout);
    }

    const playgroundRoot = new Node("PlaygroundRoot");
    scene.addChild(playgroundRoot);
    const playgroundBuilder = playgroundRoot.addComponent(PlaygroundBuilder);
    playgroundBuilder.buildCollisionWorld();
    if (playgroundVisualPrefab) {
      const visual = instantiate(playgroundVisualPrefab);
      visual.name = "CampusPlaygroundVisual";
      playgroundRoot.addChild(visual);
      this.configureVisualShadows(visual);
    } else {
      playgroundBuilder.buildFallback();
    }

    const entranceRoot = new Node("CampusEntranceRoot"); scene.addChild(entranceRoot);
    const entranceBuilder = entranceRoot.addComponent(CampusEntranceBuilder);
    entranceBuilder.buildCollisionWorld();
    if (entranceVisualPrefab) {
      const visual = instantiate(entranceVisualPrefab); visual.name = "CampusEntranceVisual";
      entranceRoot.addChild(visual); this.configureVisualShadows(visual);
    } else entranceBuilder.buildFallback();

    const roundRoot = new Node("CampusRoundPlanterRoot"); scene.addChild(roundRoot);
    const roundBuilder = roundRoot.addComponent(CampusRoundPlanterBuilder);
    roundBuilder.buildCollisionWorld();
    if (roundVisualPrefab) {
      const visual = instantiate(roundVisualPrefab); visual.name = "CampusRoundPlanterVisual";
      roundRoot.addChild(visual); this.configureVisualShadows(visual);
    } else roundBuilder.buildFallback();

    const gardenRoot = new Node("CampusPoolGardenRoot"); scene.addChild(gardenRoot);
    const gardenBuilder = gardenRoot.addComponent(CampusPoolGardenBuilder);
    gardenBuilder.buildCollisionWorld();
    if (gardenVisualPrefab) {
      const visual = instantiate(gardenVisualPrefab); visual.name = "CampusPoolGardenVisual";
      gardenRoot.addChild(visual); this.configureVisualShadows(visual);
    } else gardenBuilder.buildFallback();

    const avenueRoot = new Node("CampusMainAvenueRoot"); scene.addChild(avenueRoot);
    const avenueBuilder = avenueRoot.addComponent(CampusMainAvenueBuilder); avenueBuilder.buildCollisionWorld();
    if (avenueVisualPrefab) {
      const visual = instantiate(avenueVisualPrefab); visual.name = "CampusMainAvenueVisual";
      avenueRoot.addChild(visual); this.configureVisualShadows(visual);
    } else avenueBuilder.buildFallback();

    const dormRoot = new Node("CampusDormitoryRoot"); scene.addChild(dormRoot);
    const dormBuilder = dormRoot.addComponent(CampusDormitoryBuilder); dormBuilder.build(dormitoryVisualPrefab);
    if (dormitoryVisualPrefab) this.configureVisualShadows(dormRoot);
    const yardRoot=new Node("CampusDormitoryYardRoot");scene.addChild(yardRoot);yardRoot.addComponent(CampusDormitoryYardBuilder).build();
    const canteenRoot=new Node("CampusCanteenRoot");scene.addChild(canteenRoot);
    const canteenBuilder=canteenRoot.addComponent(CampusCanteenBuilder);canteenBuilder.build(canteenVisualPrefab);
    const eastRoot=new Node("CampusCanteenEastRoot");scene.addChild(eastRoot);
    const eastBuilder=eastRoot.addComponent(CampusCanteenBuilder);
    eastBuilder.build(eastVisualPrefab,{origin:{x:0,z:0},shapes:CANTEEN_EAST_SHAPES,doors:CANTEEN_EAST_DOORS,
      visualBatches:eastVisualPrefab?undefined:createCanteenEastBatches(),lightPositions:[[-25,3.8,-174],[-25,3.8,-165]],
      lightBounds:{west:-34,east:-16,north:-182,south:-157}});
    const groundRoot=new Node("CampusContinuousGround");scene.addChild(groundRoot);groundRoot.addComponent(CampusGroundBuilder).build();
    groundRoot.addComponent(RoadSurfaceAppearance).apply(scene);

    const inputNode = new Node("WebInput");
    scene.addChild(inputNode);
    const webInput = inputNode.addComponent(WebInput);

    const cameraNode = find("Main Camera", scene);
    if (!cameraNode) {
      throw new Error("Boot.scene must contain a Main Camera node");
    }
    const camera = cameraNode.getComponent(Camera);
    if (!camera) {
      throw new Error("Main Camera node must contain a Camera component");
    }
    camera.near = 0.1;
    camera.far = 400;
    camera.fov = 55;
    camera.clearColor = new Color(116, 196, 246, 255);
    camera.aperture = Camera.Aperture.F11_0;
    camera.shutter = Camera.Shutter.D250;
    camera.iso = Camera.ISO.ISO100;
    installCinematicPostProcess(camera);

    const mainLight = find("Main Light", scene)?.getComponent(DirectionalLight);
    const weatherNode = new Node("WeatherSystem");
    scene.addChild(weatherNode);
    const weatherSystem = weatherNode.addComponent(WeatherSystem);
    weatherSystem.initialize(camera, mainLight ?? null);

    const playerNode = new Node("PlayerRoot");
    scene.addChild(playerNode);
    playerNode.setWorldPosition(layout.spawn.x, layout.spawn.y, layout.spawn.z);
    const characterController = playerNode.addComponent(
      CapsuleCharacterController,
    );
    characterController.radius = 0.45;
    characterController.height = PHYSICAL_DIMENSIONS.playerHeightM - 2 * characterController.radius;
    characterController.stepOffset = 0.35;
    characterController.slopeLimit = 50;
    characterController.skinWidth = 0.03;
    characterController.group = 2;

    const avatarAnimator = playerNode.addComponent(PlayerAvatarAnimator);
    this.loadPlayerCharacter(playerNode, avatarAnimator);

    const cameraController = cameraNode.addComponent(ThirdPersonCamera);
    cameraController.initialize(playerNode, webInput, layout.spawn.yawDeg);
    const playerController = playerNode.addComponent(PlayerController);
    playerController.initialize(
      characterController,
      webInput,
      cameraController,
      layout.spawn,
      layout,
      avatarAnimator,
      CAMPUS_WORLD_BOUNDS,
      PLAYGROUND_LAYOUT.lowClearanceZones,
    );
    entranceBuilder.bindPlayer(playerNode);
    dormBuilder.bindPlayer(playerNode, playerController);
    canteenBuilder.bindPlayer(playerNode,playerController);
    eastBuilder.bindPlayer(playerNode,playerController);

    const gameSession = this.node.addComponent(GameSession);
    gameSession.initialize(
      webInput,
      playerController,
      cameraController,
      `${weatherSystem.preset.label} · ${weatherSystem.preset.timeLabel}`,
      layout,
    );
    this.node.addComponent(PlayerLocationPersistence).initialize(playerController,cameraController,CAMPUS_WORLD_BOUNDS);
    if (DEBUG && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("qa") === "playground") {
      this.node.addComponent(PlaygroundDiagnostics).begin();
    }
    if (DEBUG && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("qa") === "entrance") {
      this.node.addComponent(CampusEntranceDiagnostics).begin();
    }
    if (DEBUG && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("qa") === "round-planter") {
      this.node.addComponent(CampusRoundPlanterDiagnostics).begin();
    }
    if (DEBUG && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("qa") === "pool-garden") {
      this.node.addComponent(CampusPoolGardenDiagnostics).begin();
    }
    if (DEBUG && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("qa") === "avenue") {
      this.node.addComponent(CampusMainAvenueDiagnostics).begin();
    }
    if (DEBUG && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("qa") === "dormitory") {
      this.node.addComponent(CampusDormitoryDiagnostics).begin();
    }
    if(DEBUG&&typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("qa")==="canteen")this.node.addComponent(CampusCanteenDiagnostics).begin();
    if(DEBUG&&typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("qa")==="canteen-east")this.node.addComponent(CampusCanteenDiagnostics).beginEast();
  }

  private configureVisualShadows(root: Node): void {
    let fieldLineMaterial: Material | null = null;
    const noCastPattern =
      /^(Tree_)|Grass|CourtBlue|CourtKey|CourtUnderlay|Line|Paving|ChainLink|FenceAsset|BackboardGlass|^PlaygroundGround|^EntranceConcrete|^RoundPlanterGround|^PoolGardenGround|^MainAvenueGround|^DormitoryAccessPaths/;
    const visit = (node: Node): void => {
      const renderer = node.getComponent(MeshRenderer);
      if (renderer) {
        if (/^RoundPlanter_leaf/.test(node.name) || node.name.startsWith("RoundGrass") || /^PoolGarden_(leaf|flower|grassLight|willowLeaf)/.test(node.name) || /^MainAvenue(Leaves|Needles)/.test(node.name)) {
          // Render both sides of foliage without storing duplicate back-face triangles.
          renderer.getMaterialInstance(0)?.overridePipelineStates({rasterizerState: {cullMode: gfx.CullMode.NONE}});
        }
        if (node.name === "PlaygroundGroundLines_white") {
          // Keep white sports markings legible under bright sun and shadows.
          if (!fieldLineMaterial) {
            fieldLineMaterial = new Material();
            fieldLineMaterial.initialize({
              effectName: "builtin-unlit",
              defines: {USE_COLOR: true},
            });
            fieldLineMaterial.setProperty("mainColor", new Color(255, 255, 255, 255));
          }
          renderer.material = fieldLineMaterial;
          renderer.receiveShadow = MeshRenderer.ShadowReceivingMode.OFF;
          renderer.shadowCastingMode = MeshRenderer.ShadowCastingMode.OFF;
          return;
        }
        if (node.name.includes("BackboardGlass")) {
          // The 3.8 glTF importer keeps RGB in albedoScale but drops the
          // baseColorFactor alpha. Restore the generated glass opacity.
          renderer.getMaterialInstance(0)?.setProperty(
            "mainColor", new Color(255, 255, 255, 46),
          );
        }
        if (node.name.includes("EntranceWindowGlass")) {
          renderer.getMaterialInstance(0)?.setProperty("mainColor", new Color(255, 255, 255, 76));
          renderer.shadowCastingMode = MeshRenderer.ShadowCastingMode.OFF;
          renderer.receiveShadow = MeshRenderer.ShadowReceivingMode.OFF;
          return;
        }
        if(node.name.indexOf("DoorWindowGlass")===0){
          renderer.getMaterialInstance(0)?.setProperty("mainColor",new Color(255,255,255,107));
          renderer.shadowCastingMode=MeshRenderer.ShadowCastingMode.OFF;
          renderer.receiveShadow=MeshRenderer.ShadowReceivingMode.OFF;return;
        }
        if (node.name === "RoundPondWater" || node.name === "PoolGardenWater") {
          renderer.getMaterialInstance(0)?.setProperty("mainColor", new Color(255, 255, 255, 204));
          renderer.shadowCastingMode = MeshRenderer.ShadowCastingMode.OFF;
          renderer.receiveShadow = MeshRenderer.ShadowReceivingMode.OFF;
          return;
        }
        renderer.receiveShadow = MeshRenderer.ShadowReceivingMode.ON;
        renderer.shadowCastingMode = noCastPattern.test(node.name)
          ? MeshRenderer.ShadowCastingMode.OFF
          : MeshRenderer.ShadowCastingMode.ON;
      }
      node.children.forEach(visit);
    };
    visit(root);
  }

  private loadPlayerCharacter(
    playerNode: Node,
    avatarAnimator: PlayerAvatarAnimator,
  ): void {
    resources.load("models/UserCharacter/UserCharacter", Prefab, (error, prefab) => {
      if (!this.isValid || !playerNode.isValid) {
        return;
      }
      if (error || !prefab?.validate()) {
        warn("User character could not be loaded.", error);
        return;
      }
      const character = instantiate(prefab);
      character.name = "UserCharacter";
      // Keep the existing rig and clips; scale the entire actor to 1.8 metres.
      const playerScale = PHYSICAL_DIMENSIONS.playerHeightM /
        PHYSICAL_DIMENSIONS.importedPlayerRestHeightM;
      character.setScale(playerScale, playerScale, playerScale);
      // The supplied model faces glTF +Z; movement faces Cocos -Z.
      character.setRotationFromEuler(0, 180, 0);
      // Match visual soles to the 1.8 m capsule (0.9 m body + hemispheres).
      character.setPosition(0, -PHYSICAL_DIMENSIONS.playerHeightM / 2, 0);
      // Cocos imports the skeleton and all three clips as prefab dependencies.
      const animation = character.getComponent(SkeletalAnimation);
      if (!animation) {
        warn("User character prefab is missing its skeletal animation component.");
        character.destroy();
        return;
      }
      // Configure real-time skinning before onLoad creates animation states.
      // Switching an already active imported prefab can leave its baked pose.
      animation.useBakedAnimation = false;
      playerNode.addChild(character);
      this.configureVisualShadows(character);
      animation.clips = [...animation.clips];
      avatarAnimator.initialize(animation);
    });
  }
}
