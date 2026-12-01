import {
  _decorator,
  Camera,
  Color,
  Component,
  DirectionalLight,
  FogInfo,
  Node,
  TextureCube,
  Vec3,
  renderer,
  resources,
  warn,
} from "cc";

import { createRuntimeMaterial, createRuntimeSphere } from "./RuntimeAssets";

const { ccclass } = _decorator;
const SHADOW_MAP_TYPE = 1;

export type WeatherPresetId = "clear-morning";

interface MorningWeatherPreset {
  id: WeatherPresetId;
  label: string;
  timeLabel: string;
  skyColor: Color;
  fogColor: Color;
  sunColor: Color;
  sunEuler: Vec3;
  sunIlluminance: number;
}

export const CLEAR_MORNING_PRESET: MorningWeatherPreset = {
  id: "clear-morning",
  label: "阳光校园",
  timeLabel: "上午 09:30",
  skyColor: new Color(154, 208, 247, 255),
  fogColor: new Color(222, 237, 247, 255),
  sunColor: new Color(255, 246, 225, 255),
  sunEuler: new Vec3(-39.3, -140.5, 0),
  sunIlluminance: 125_000,
};

@ccclass("WeatherSystem")
export class WeatherSystem extends Component {
  public readonly preset = CLEAR_MORNING_PRESET;

  private cloudRoot: Node | null = null;
  private cloudOffset = 0;

  public initialize(camera: Camera, sun: DirectionalLight | null): void {
    const scene = this.node.scene;
    camera.clearColor = this.preset.skyColor;

    // Bright natural fill and warm reflected ground light keep the campus
    // welcoming while retaining clear forms and soft contact shadows.
    scene.globals.ambient.skyLightingColor = new Color(217, 236, 250, 255);
    const baseline=typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("art")==="baseline";
    const balanced=typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("quality")==="balanced";
    scene.globals.ambient.skyIllum = baseline?18_000:9_000;
    scene.globals.ambient.groundLightingColor = new Color(218, 213, 196, 255);
    scene.globals.postSettings.toneMappingType =
      renderer.scene.ToneMappingType.DEFAULT;

    scene.globals.fog.enabled = true;
    scene.globals.fog.accurate = true;
    scene.globals.fog.type = FogInfo.FogType.LINEAR;
    scene.globals.fog.fogColor = this.preset.fogColor;
    scene.globals.fog.fogStart = 130;
    scene.globals.fog.fogEnd = 280;

    scene.globals.shadows.type = SHADOW_MAP_TYPE;
    scene.globals.shadows.enabled = true;
    scene.globals.shadows.shadowColor = new Color(132, 146, 154, 48);
    scene.globals.shadows.shadowMapSize = 2048;
    if(balanced)scene.globals.shadows.shadowMapSize = 1024;
    scene.globals.shadows.maxReceived = 4;

    if (sun) {
      sun.node.setRotationFromEuler(
        baseline?-48:this.preset.sunEuler.x,
        baseline?-38:this.preset.sunEuler.y,
        this.preset.sunEuler.z,
      );
      sun.color = this.preset.sunColor;
      sun.illuminance = this.preset.sunIlluminance;
      sun.shadowEnabled = true;
      sun.shadowPcf = 3;
      sun.shadowSaturation = baseline?0.3:0.68;
      sun.shadowBias = 0.0003;
      sun.shadowNormalBias = 0.02;
      sun.shadowDistance = 90;
      sun.csmLevel = 3;
      if(balanced){sun.shadowPcf=1;sun.shadowDistance=60;sun.csmLevel=2;}
      // Keep casters in adjacent cascades so moving across a split does not abruptly drop their shadows.
      sun.csmOptimizationMode = renderer.scene.CSMOptimizationMode.NONE;
      sun.csmLayersTransition = true;
      sun.csmTransitionRange = 0.1;
    }

    this.buildMorningClouds();
    this.loadMorningEnvironment(camera);
  }

  protected update(deltaTime: number): void {
    if (!this.cloudRoot) {
      return;
    }
    this.cloudOffset += Math.max(deltaTime, 0) * 0.22;
    if (this.cloudOffset > 30) {
      this.cloudOffset = -30;
    }
    this.cloudRoot.setPosition(this.cloudOffset, 0, 0);
  }

  private buildMorningClouds(): void {
    const cloudMaterial = createRuntimeMaterial({
      name: "M_MorningCloud",
      color: new Color(247, 249, 244, 218),
      roughness: 1,
      transparent: true,
    });
    const root = new Node("MorningClouds");
    this.node.scene.addChild(root);
    this.cloudRoot = root;

    const clusters: Array<[number, number, number, number]> = [
      [-24, 16, -32, 1.1],
      [12, 19, -42, 1.35],
      [43, 15, -17, 0.9],
      [58, 20, 15, 1.25],
      [-8, 18, 34, 1.05],
    ];
    clusters.forEach(([x, y, z, scale], index) => {
      const cluster = new Node(`Cloud-${index + 1}`);
      root.addChild(cluster);
      const parts: Array<[number, number, number, number, number, number]> = [
        [0, 0, 0, 3.2, 0.9, 1.35],
        [-2.4, -0.12, 0.2, 2.2, 0.72, 1.05],
        [2.35, -0.15, -0.1, 2.35, 0.75, 1.1],
        [0.6, 0.55, 0.1, 1.75, 0.82, 0.9],
      ];
      parts.forEach(([px, py, pz, sx, sy, sz], partIndex) => {
        const cloudPart = createRuntimeSphere(
          `Part-${partIndex + 1}`,
          cluster,
          new Vec3(x + px * scale, y + py * scale, z + pz * scale),
          1,
          cloudMaterial,
          false,
          false,
        );
        cloudPart.setScale(sx * scale, sy * scale, sz * scale);
      });
    });
  }

  private loadMorningEnvironment(camera: Camera): void {
    resources.load(
      "environment/RustigKoppieMorning/textureCube",
      TextureCube,
      (error, environment) => {
        if (!this.isValid || !camera.isValid) return;
        if (error || !environment?.validate()) {
          warn(
            "Morning HDR environment failed to load; keeping the gradient sky fallback.",
            error,
          );
          return;
        }

        const skybox = this.node.scene.globals.skybox;
        skybox.useHDR = true;
        skybox.envmap = environment;
        skybox.envLightingType =
          renderer.scene.EnvironmentLightingType
            .AUTOGEN_HEMISPHERE_DIFFUSE_WITH_REFLECTION;
        skybox.rotationAngle = 0;
        skybox.enabled = true;
        camera.clearFlags = Camera.ClearFlag.SKYBOX;

        this.cloudRoot?.destroy();
        this.cloudRoot = null;
      },
    );
  }
}
