import { Camera, js, Node, postProcess, rendering } from "cc";

// Cocos Creator 3.8 keeps the post-process pipeline feature hidden from the
// project feature selector, so Web builds do not automatically run its
// registration entry. Register the official Forward builder before the first
// scene asks the director to build a render pipeline.
rendering.setCustomPipeline(
  "Forward",
  new postProcess.PostProcessBuilder(),
);

export interface CinematicPostProcessPreset {
  readonly label: string;
  readonly shadingScale: number;
  readonly aoRadiusScale: number;
  readonly aoSaturation: number;
  readonly aoBlurSharpness: number;
  readonly bloomThreshold: number;
  readonly bloomIntensity: number;
  readonly bloomIterations: number;
}

export const DESKTOP_CINEMATIC_PRESET: CinematicPostProcessPreset = {
  label: "阳光温馨校园",
  shadingScale: 1,
  aoRadiusScale: 0.3,
  aoSaturation: 0.28,
  aoBlurSharpness: 2.8,
  bloomThreshold: 1.45,
  bloomIntensity: 0.06,
  bloomIterations: 2,
};

export const BALANCED_CINEMATIC_PRESET: CinematicPostProcessPreset = {
  ...DESKTOP_CINEMATIC_PRESET,
  label: "流畅校园",
  shadingScale: 0.8,
  bloomIterations: 1,
};

export function installCinematicPostProcess(
  camera: Camera,
): CinematicPostProcessPreset {
  const balanced=typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("quality")==="balanced";
  const preset = balanced?BALANCED_CINEMATIC_PRESET:DESKTOP_CINEMATIC_PRESET;
  const root = new Node("CinematicPostProcess");
  camera.node.scene?.addChild(root);

  const volume = root.addComponent(postProcess.PostProcess);
  volume.global = true;
  volume.shadingScale = preset.shadingScale;

  const ambientOcclusion = root.addComponent(postProcess.HBAO);
  ambientOcclusion.radiusScale = preset.aoRadiusScale;
  ambientOcclusion.aoSaturation = preset.aoSaturation;
  ambientOcclusion.needBlur = true;
  ambientOcclusion.blurSharpness = preset.aoBlurSharpness;
  // Baked furniture contacts remain available; skip the extra screen-space AO
  // passes only in the explicit balanced preset.
  ambientOcclusion.enabled = !balanced;

  // Spatial AA smooths thin court lines and wire edges without retaining
  // previous frames, so the third-person camera does not leave motion trails.
  // 3.8 registers cc.FXAA through FxaaPass but omits it from the public
  // postProcess exports. Resolve the official component from the registry.
  const fxaa = js.getClassByName("cc.FXAA") as
    | (new () => postProcess.PostProcessSetting)
    | undefined;
  if (fxaa) {
    root.addComponent(fxaa);
  }

  const bloom = root.addComponent(postProcess.Bloom);
  bloom.threshold = preset.bloomThreshold;
  bloom.intensity = preset.bloomIntensity;
  bloom.iterations = preset.bloomIterations;
  bloom.useHdrIlluminance = true;

  camera.usePostProcess = true;
  camera.postProcess = volume;

  return preset;
}
