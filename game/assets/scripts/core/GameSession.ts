import {
  _decorator,
  Component,
  EventKeyboard,
  game,
  Game,
  input,
  Input,
  KeyCode,
  sys,
} from "cc";

import { WebInput } from "../platform/WebInput";
import { PlayerController } from "../player/PlayerController";
import { ThirdPersonCamera } from "../player/ThirdPersonCamera";
import { type CourtLayoutModel } from "../world/CourtLayout";
import { CampusMapOverlay } from "./CampusMapOverlay";
import { captureGameView } from "./CaptureGameView";
import { type MapIssueCapture } from "../world/MapIssueRecord";
import { DEBUG } from "cc/env";

const { ccclass } = _decorator;

@ccclass("GameSession")
export class GameSession extends Component {
  private webInput: WebInput | null = null;
  private player: PlayerController | null = null;
  private cameraController: ThirdPersonCamera | null = null;
  private paused = false;
  private environmentLabel = "";
  private hud: HTMLDivElement | null = null;
  private status: HTMLSpanElement | null = null;
  private map: CampusMapOverlay | null = null;
  private pausedBeforeMap = false;
  private mapUpdateElapsed = 0;
  private readonly shortcutKeysHeld = new Set<KeyCode>();
  private readonly blurHandler = (): void => { this.shortcutKeysHeld.clear(); };
  private readonly pointerLockHandler = (): void => {
    if (document.pointerLockElement === null) {
      this.pause();
    }
  };

  public initialize(
    webInput: WebInput,
    player: PlayerController,
    cameraController: ThirdPersonCamera,
    environmentLabel: string,
    layout: CourtLayoutModel,
  ): void {
    this.webInput = webInput;
    this.player = player;
    this.cameraController = cameraController;
    this.environmentLabel = environmentLabel;
    this.webInput.setPrimaryActionCallback(() => this.resume());
    this.createHud();
    const parent = sys.isBrowser ? game.canvas?.parentElement : null;
    if (parent) {
      this.map = new CampusMapOverlay(parent, layout, {
        open: () => this.openMap(),
        close: () => this.closeMap(),
        jump: destination => {
          if (!this.map?.isOpen || !this.player?.teleportTo(destination.position)) return false;
          this.closeMap(true);
          return true;
        },
        capture: () => this.captureIssue(),
        jumpIssue: issue => {
          if (!this.map?.isOpen || !this.player?.teleportTo(issue.position)) return false;
          this.cameraController?.restoreViewPose(issue.view.yawDeg, issue.view.pitchDeg);
          this.closeMap(true);
          return true;
        },
      }, DEBUG && new URLSearchParams(window.location.search).get("qa") === "map-issues"
        ? "campus-map-issues-qa-v1" : "campus-map-issues-v1");
    }
    this.applyPauseState();
  }

  public pause(): void {
    if (this.paused) {
      return;
    }
    this.paused = true;
    this.applyPauseState();
  }

  public resume(): void {
    if (!this.paused || this.map?.isOpen) {
      return;
    }
    this.paused = false;
    this.applyPauseState();
  }

  protected onEnable(): void {
    input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    input.on(Input.EventType.KEY_UP, this.onKeyUp, this);
    game.on(Game.EVENT_HIDE, this.pause, this);
    if (sys.isBrowser) {
      document.addEventListener("pointerlockchange", this.pointerLockHandler);
      window.addEventListener("blur", this.blurHandler);
    }
  }

  protected onDisable(): void {
    input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    input.off(Input.EventType.KEY_UP, this.onKeyUp, this);
    game.off(Game.EVENT_HIDE, this.pause, this);
    if (sys.isBrowser) {
      document.removeEventListener(
        "pointerlockchange",
        this.pointerLockHandler,
      );
      window.removeEventListener("blur", this.blurHandler);
    }
  }

  protected onDestroy(): void {
    this.hud?.remove();
    this.hud = null;
    this.status = null;
    this.map?.destroy();
    this.map = null;
  }

  private onKeyDown(event: EventKeyboard): void {
    if ([KeyCode.KEY_M, KeyCode.KEY_P, KeyCode.KEY_R, KeyCode.ESCAPE].indexOf(event.keyCode) < 0 || this.shortcutKeysHeld.has(event.keyCode)) return;
    this.shortcutKeysHeld.add(event.keyCode);
    if (event.keyCode === KeyCode.KEY_P) {
      this.openMap();
      this.map?.beginIssue();
      return;
    }
    if (event.keyCode === KeyCode.KEY_M) {
      if (this.map?.isOpen) this.closeMap();
      else this.openMap();
      return;
    }
    if (event.keyCode === KeyCode.ESCAPE) {
      if (this.map?.isOpen) { this.closeMap(); return; }
      this.paused = !this.paused;
      this.applyPauseState();
      return;
    }
    if (event.keyCode === KeyCode.KEY_R && !this.map?.isOpen) {
      this.player?.resetToSpawn();
    }
  }

  private onKeyUp(event: EventKeyboard): void {
    this.shortcutKeysHeld.delete(event.keyCode);
  }

  private openMap(): void {
    if (!this.map || this.map.isOpen) return;
    this.pausedBeforeMap = this.paused;
    this.pause();
    this.map.show();
    this.applyPauseState();
  }

  private closeMap(continuePlaying = false): void {
    if (!this.map?.isOpen) return;
    this.map.hide();
    if (continuePlaying || !this.pausedBeforeMap) this.resume();
    else this.applyPauseState();
    // Cocos listens for movement and interaction keys on the canvas. A mouse-opened
    // map otherwise returns focus to its mini-map button after "jump and continue".
    if (!this.paused && sys.isBrowser) game.canvas?.focus({preventScroll: true});
  }

  private async captureIssue(): Promise<MapIssueCapture | null> {
    if (!this.map?.isOpen || !this.player || !this.cameraController) return null;
    const p = this.player.node.worldPosition;
    const position = {x: p.x, y: p.y + 0.08, z: p.z, yawDeg: -this.player.node.eulerAngles.y};
    const view = this.cameraController.getViewPose();
    const screenshot = await captureGameView();
    return this.isValid ? {position, view, screenshot} : null;
  }

  protected lateUpdate(deltaTime: number): void {
    this.mapUpdateElapsed += deltaTime;
    if (!this.map || !this.player || this.mapUpdateElapsed < 0.1) return;
    this.mapUpdateElapsed = 0;
    const p = this.player.node.worldPosition;
    this.map.updatePosition(p.x, p.y, p.z, -this.player.node.eulerAngles.y);
  }

  private applyPauseState(): void {
    this.webInput?.clear();
    this.player?.setPaused(this.paused);
    this.cameraController?.setPaused(this.paused);
    if (this.paused && sys.isBrowser && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    if (this.status) {
      this.status.textContent = this.map?.isOpen ? "地图已打开｜选择位置跳转" : this.paused
        ? "已暂停｜点击画面继续"
        : "游历中｜Esc 暂停";
    }
  }

  private createHud(): void {
    if (!sys.isBrowser || !game.canvas) {
      return;
    }
    const parent = game.canvas.parentElement;
    if (!parent) {
      return;
    }
    if (getComputedStyle(parent).position === "static") {
      parent.style.position = "relative";
    }
    const hud = document.createElement("div");
    hud.style.position = "absolute";
    hud.style.left = "20px";
    hud.style.top = "20px";
    hud.style.zIndex = "10";
    hud.style.minWidth = "286px";
    hud.style.padding = "13px 16px 12px";
    hud.style.border = "1px solid rgba(255, 255, 255, 0.8)";
    hud.style.borderRadius = "12px";
    hud.style.background = "rgba(255, 253, 246, 0.88)";
    hud.style.boxShadow = "0 12px 28px rgba(73, 110, 120, 0.12)";
    hud.style.backdropFilter = "blur(10px)";
    hud.style.color = "#294f53";
    hud.style.font = "13px/1.55 system-ui, sans-serif";
    hud.style.pointerEvents = "none";
    hud.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:18px;margin-bottom:5px"><strong style="font-size:15px;letter-spacing:.08em">CAMPUS COURTS</strong><span style="color:#9c681c;font-size:12px">${this.environmentLabel}</span></div><div style="color:#576f71;font-size:12px;margin-bottom:2px">WASD 移动　Shift 跑步　鼠标环视　M 地图　P 标注　R 返回入口</div>`;
    const status = document.createElement("span");
    hud.appendChild(status);
    const balanced=new URLSearchParams(window.location.search).get("quality")==="balanced";
    const quality=document.createElement("button");
    quality.type="button";
    quality.textContent=balanced?"画质：流畅 · 切换标准":"画质：标准 · 切换流畅";
    quality.title="切换后重新载入；流畅模式降低阴影和渲染分辨率";
    Object.assign(quality.style,{pointerEvents:"auto",marginTop:"8px",padding:"5px 9px",border:"1px solid #a8b8ab",borderRadius:"6px",background:"#f7f7ed",color:"#294f53",cursor:"pointer",font:"12px system-ui"});
    quality.onclick=()=>{const url=new URL(window.location.href);if(balanced)url.searchParams.delete("quality");else url.searchParams.set("quality","balanced");window.location.assign(url.toString());};
    hud.appendChild(quality);
    parent.appendChild(hud);
    this.hud = hud;
    this.status = status;
  }
}
