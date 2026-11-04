import { type CourtLayoutModel } from "../world/CourtLayout";
import { createCampusMapSvg, escapeMapText } from "../world/CampusMapDrawing";
import { createMapDestinations, MAP_GROUPS, MAP_BODY_OFFSET_M, type MapDestination } from "../world/CampusMapModel";
import { PHYSICAL_DIMENSIONS } from "../world/PhysicalDimensions";
import { type MapIssueCapture, type MapIssueRecord } from "../world/MapIssueRecord";
import { MapIssuePanel } from "./MapIssuePanel";
import { MapIssueStore } from "./MapIssueStore";

interface MapActions {
  open(): void;
  close(): void;
  jump(destination: MapDestination): boolean;
  capture(): Promise<MapIssueCapture | null>;
  jumpIssue(issue: MapIssueRecord): boolean;
}

export class CampusMapOverlay {
  private readonly root: HTMLDivElement;
  private readonly dialog: HTMLDivElement;
  private readonly mini: HTMLButtonElement;
  private readonly coordinates: HTMLDivElement;
  private readonly selection: HTMLDivElement;
  private readonly feedback: HTMLDivElement;
  private readonly jumpButton: HTMLButtonElement;
  private readonly destinations: readonly MapDestination[];
  private selected: MapDestination | null = null;
  private previousFocus: HTMLElement | null = null;
  private readonly issues: MapIssuePanel;
  public isOpen = false;

  public constructor(parent: HTMLElement, court: CourtLayoutModel, private readonly actions: MapActions, issueStoreName = "campus-map-issues-v1") {
    this.destinations = createMapDestinations(court);
    const root = document.createElement("div");
    root.id = "campus-map-root";
    root.innerHTML = `<style>
      #campus-map-root{font:13px/1.5 system-ui,sans-serif;color:#294f53}
      #campus-map-root button{font:inherit;cursor:pointer;border:1px solid #ced8cf;border-radius:8px;background:#fffdf6;color:#294f53;padding:8px 12px}
      #campus-map-root button:hover{background:#eef4e9}#campus-map-root button:focus-visible,#campus-map-root .map-pin:focus-visible{outline:3px solid #d8952c;outline-offset:2px}
      #campus-map-root .mini{position:absolute;right:14px;bottom:14px;z-index:11;width:156px;padding:5px;background:rgba(255,253,246,.94);box-shadow:0 6px 20px #294f5320}
      #campus-map-root .mini-stage{height:82px;pointer-events:none}#campus-map-root .mini-label{display:flex;justify-content:space-between;padding:2px 5px;font-size:11px}
      #campus-map-root .map-backdrop{position:fixed;inset:0;background:#193d4566;z-index:100;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;backdrop-filter:blur(5px)}
      #campus-map-root .map-backdrop[hidden]{display:none}
      #campus-map-root .map-dialog{width:min(1100px,100%);max-height:calc(100dvh - 32px);overflow:auto;background:#faf8ef;border:1px solid #fff;border-radius:16px;box-shadow:0 20px 60px #183c4540;padding:18px;box-sizing:border-box}
      #campus-map-root .map-header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
      #campus-map-root h2{font-size:19px;line-height:1.4;margin:0}#campus-map-root .muted{color:#627778;font-size:12px}
      #campus-map-root .map-body{display:flex;gap:16px;align-items:flex-start}#campus-map-root .map-main{flex:1;min-width:0}
      #campus-map-root .map-stage{aspect-ratio:1.87;border:1px solid #ced8cf;border-radius:10px;overflow:hidden}
      #campus-map-root .map-pin{cursor:pointer}#campus-map-root .map-pin:hover circle,#campus-map-root .map-pin[data-selected] circle{fill:#f4cf86;stroke:#9a6321}
      #campus-map-root .map-options{display:flex;flex-wrap:wrap;gap:8px 16px;margin:10px 0;font-size:12px}#campus-map-root label{cursor:pointer;display:flex;align-items:center;gap:4px}
      #campus-map-root .map-sidebar{width:226px;flex-shrink:0}#campus-map-root .map-list{max-height:360px;overflow:auto;padding:0 5px 0 0}
      #campus-map-root h3{font-size:12px;color:#6b7c76;margin:12px 0 5px}#campus-map-root h3:first-child{margin-top:0}
      #campus-map-root .map-list button{width:100%;text-align:left;margin-bottom:4px;padding:6px 9px;font-size:12px}
      #campus-map-root .map-list button[aria-pressed=true]{background:#efdfb9;border-color:#c7984e}
      #campus-map-root .map-selection{border-top:1px solid #d9e0d3;margin-top:12px;padding-top:10px;min-height:42px}
      #campus-map-root .map-jump{width:100%;background:#315e50;color:#fff;border-color:#315e50;font-weight:600;margin-top:6px}
      #campus-map-root .map-jump:hover{background:#3e7161}#campus-map-root .map-jump:disabled{opacity:.45;cursor:default}
      #campus-map-root .map-feedback{font-size:12px;color:#8b4c21;min-height:18px;margin-top:5px}
      #campus-map-root .map-tabs{display:flex;gap:8px;align-items:center;margin:0 0 12px;flex-wrap:wrap}
      #campus-map-root .map-tabs button[aria-pressed=true]{background:#dce9d9;border-color:#96b096}
      #campus-map-root .map-sidebar[hidden]{display:none}
      #campus-map-root .map-coordinates{font-variant-numeric:tabular-nums;font-size:12px;margin:8px 0;color:#4e6666}
      @media(max-width:740px){#campus-map-root .map-body{flex-direction:column}#campus-map-root .map-main,#campus-map-root .map-sidebar{width:100%}#campus-map-root .map-list{max-height:155px;display:grid;grid-template-columns:1fr 1fr;gap:2px 6px}#campus-map-root h3{grid-column:1/-1}#campus-map-root .map-dialog{padding:14px}#campus-map-root .map-selection{min-height:0}}
      @media(max-height:580px){#campus-map-root .map-backdrop{align-items:flex-start}#campus-map-root .map-list{max-height:180px}}
    </style>
    <button class="mini" type="button" aria-label="打开地图（M）" data-testid="open-campus-map"><div class="mini-stage">${createCampusMapSvg(court, [], true)}</div><span class="mini-label"><strong>校园地图</strong><span>M 打开</span></span></button>
    <div class="map-backdrop" hidden><div class="map-dialog" role="dialog" aria-modal="true" aria-labelledby="campus-map-title">
      <div class="map-header"><div><h2 id="campus-map-title">校园地图</h2><div class="muted">北朝上 · 跳转查看，记录需要修改的地方</div></div><button type="button" data-map-close aria-label="关闭地图">关闭 ×</button></div>
      <div class="map-tabs"><button type="button" data-map-locations aria-pressed="true">地点跳转</button><button type="button" data-testid="map-issues-tab" aria-pressed="false">问题标注 <span data-issue-count>0</span></button><span class="muted">在场景中按 P 标记此处</span></div>
      <div class="map-body"><div class="map-main"><div class="map-stage">${createCampusMapSvg(court, this.destinations)}</div>
        <div class="map-options"><label><input type="checkbox" data-map-grid-toggle>10 米网格</label><label><input type="checkbox" data-map-collision-toggle>碰撞轮廓</label><span>▲ 当前位置与朝向</span></div>
        <div class="map-coordinates" data-map-coordinates></div><div class="muted">地图与当前场景共用布局。跳转点位于空地、平台或房间内；地图打开时暂停移动。</div>
      </div><div class="map-sidebar"><div class="map-list">${MAP_GROUPS.map(group => `<h3>${group}</h3>${this.destinations.map((d, i) => d.group === group ? `<button type="button" data-map-item="${d.id}" aria-pressed="false">${`${i + 1 < 10 ? "0" : ""}${i + 1}`} ${escapeMapText(d.label)}</button>` : "").join("")}`).join("")}</div>
        <div class="map-selection" data-map-selection-text>选择地图标记或列表中的地点</div><button class="map-jump" type="button" disabled data-testid="map-jump">跳转并继续</button><div class="map-feedback" role="status" aria-live="polite"></div>
      </div></div></div></div>`;
    parent.appendChild(root);
    this.root = root;
    this.dialog = root.querySelector<HTMLDivElement>(".map-backdrop")!;
    this.mini = root.querySelector<HTMLButtonElement>(".mini")!;
    this.coordinates = root.querySelector<HTMLDivElement>("[data-map-coordinates]")!;
    this.selection = root.querySelector<HTMLDivElement>("[data-map-selection-text]")!;
    this.feedback = root.querySelector<HTMLDivElement>(".map-feedback")!;
    this.jumpButton = root.querySelector<HTMLButtonElement>(".map-jump")!;
    this.issues = new MapIssuePanel({
      capture: () => actions.capture(),
      jump: issue => actions.jumpIssue(issue),
      changed: records => this.updateIssuePins(records),
    }, new MapIssueStore(issueStoreName));
    root.querySelector(".map-main")!.appendChild(this.issues.element);
    root.querySelector("[data-map-locations]")!.addEventListener("click", () => this.showIssueTab(false));
    root.querySelector("[data-testid='map-issues-tab']")!.addEventListener("click", () => this.showIssueTab(true));
    this.mini.addEventListener("click", () => actions.open());
    root.querySelector("[data-map-close]")!.addEventListener("click", () => actions.close());
    this.dialog.addEventListener("pointerdown", e => e.stopPropagation());
    this.dialog.addEventListener("mousedown", e => e.stopPropagation());
    this.dialog.addEventListener("wheel", e => e.stopPropagation());
    this.dialog.addEventListener("click", e => {
      e.stopPropagation();
      if (!(e.target instanceof Element)) return;
      const pin = e.target.closest("[data-destination],[data-map-item]");
      const id = pin?.getAttribute("data-destination") ?? pin?.getAttribute("data-map-item");
      if (id) this.select(id);
      const issueId = e.target.closest("[data-map-issue]")?.getAttribute("data-map-issue");
      if (issueId) {this.showIssueTab(true); this.issues.select(issueId);}
    });
    this.dialog.addEventListener("keydown", e => this.handleKey(e));
    root.querySelector("[data-map-grid-toggle]")!.addEventListener("change", e => {
      this.dialog.querySelector<SVGGElement>("[data-map-grid]")!.style.display = (e.target as HTMLInputElement).checked ? "" : "none";
    });
    root.querySelector("[data-map-collision-toggle]")!.addEventListener("change", e => {
      this.dialog.querySelector<SVGGElement>("[data-map-collisions]")!.style.display = (e.target as HTMLInputElement).checked ? "" : "none";
    });
    this.jumpButton.addEventListener("click", () => {
      if (this.selected && !actions.jump(this.selected)) this.feedback.textContent = "这个落脚点暂时不可用，请选择其他地点。";
    });
  }

  public show(): void {
    this.previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.isOpen = true;
    this.dialog.hidden = false;
    this.feedback.textContent = "";
    this.dialog.querySelector<HTMLButtonElement>("[data-map-close]")!.focus();
  }

  public hide(): void {
    this.isOpen = false;
    this.dialog.hidden = true;
    if (this.previousFocus?.isConnected) this.previousFocus.focus();
    else this.mini.focus();
  }

  public beginIssue(): void {
    this.showIssueTab(true);
    void this.issues.begin();
  }

  public updatePosition(x: number, y: number, z: number, yawDeg: number): void {
    this.root.querySelectorAll<SVGGElement>("[data-map-player]").forEach(p => {
      p.setAttribute("transform", `translate(${x},${z}) rotate(${yawDeg})`);
      p.dataset.worldX = x.toFixed(2);
      p.dataset.worldZ = z.toFixed(2);
    });
    this.coordinates.textContent = `当前位置　X ${x.toFixed(1)} m　Z ${z.toFixed(1)} m　脚下高度 ${(y - PHYSICAL_DIMENSIONS.playerHeightM / 2).toFixed(1)} m`;
  }

  public destroy(): void {
    this.issues.destroy();
    this.root.remove();
  }

  private showIssueTab(show: boolean): void {
    this.issues.element.hidden = !show;
    this.dialog.querySelector<HTMLElement>(".map-sidebar")!.hidden = show;
    this.dialog.querySelector("[data-map-locations]")!.setAttribute("aria-pressed", String(!show));
    this.dialog.querySelector("[data-testid='map-issues-tab']")!.setAttribute("aria-pressed", String(show));
  }

  private updateIssuePins(records: readonly MapIssueRecord[]): void {
    this.root.querySelector("[data-issue-count]")!.textContent = String(records.filter(i => i.status === "open").length);
    this.root.querySelectorAll<SVGSVGElement>("svg").forEach(svg => {
      svg.querySelector("[data-map-issue-layer]")?.remove();
      const layer = document.createElementNS("http://www.w3.org/2000/svg", "g");
      layer.setAttribute("data-map-issue-layer", "");
      for (const record of records) {
        const g = document.createElementNS(svg.namespaceURI, "g");
        g.setAttribute("transform", `translate(${record.position.x},${record.position.z})`);
        g.setAttribute("data-map-issue", record.id);
        if (!svg.closest(".mini")) {
          g.setAttribute("role", "button"); g.setAttribute("tabindex", "0");
          g.setAttribute("aria-label", `问题：${record.note.slice(0, 80)}`);
          g.setAttribute("class", "map-pin");
        }
        const title = document.createElementNS(svg.namespaceURI, "title");
        title.textContent = record.note;
        const shape = document.createElementNS(svg.namespaceURI, "path");
        shape.setAttribute("d", "M0,-2.5 L2.5,0 L0,2.5 L-2.5,0Z");
        shape.setAttribute("fill", record.status === "open" ? "#b65c30" : "#688870");
        shape.setAttribute("stroke", "#fffdf4"); shape.setAttribute("stroke-width", ".4");
        g.appendChild(title); g.appendChild(shape); layer.appendChild(g);
      }
      svg.appendChild(layer);
    });
  }

  private select(id: string): void {
    const destination = this.destinations.find(d => d.id === id);
    if (!destination) return;
    this.selected = destination;
    this.feedback.textContent = "";
    this.jumpButton.disabled = false;
    const p = destination.position;
    this.selection.textContent = `${destination.label} · X ${p.x.toFixed(1)} / Z ${p.z.toFixed(1)} · 高度 ${(p.y - MAP_BODY_OFFSET_M).toFixed(1)} m`;
    const ring = this.dialog.querySelector<SVGGElement>("[data-map-selection]")!;
    ring.setAttribute("visibility", "visible");
    ring.setAttribute("transform", `translate(${p.x},${p.z})`);
    this.dialog.querySelectorAll("[data-destination]").forEach(pin => pin.toggleAttribute("data-selected", pin.getAttribute("data-destination") === id));
    this.dialog.querySelectorAll("[data-map-item]").forEach(button => button.setAttribute("aria-pressed", String(button.getAttribute("data-map-item") === id)));
  }

  private handleKey(event: KeyboardEvent): void {
    event.stopPropagation();
    const typing = event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement;
    if ((event.code === "KeyM" && !typing || event.code === "Escape") && !event.repeat) {
      event.preventDefault();
      this.actions.close();
      return;
    }
    if ((event.key === "Enter" || event.key === " ") && event.target instanceof Element) {
      const pin = event.target.closest("[data-destination]");
      if (pin) {
        event.preventDefault();
        this.select(pin.getAttribute("data-destination")!);
      }
      const issue = event.target.closest("[data-map-issue]");
      if (issue) {event.preventDefault(); this.showIssueTab(true); this.issues.select(issue.getAttribute("data-map-issue")!);}
    }
    if (event.key === "Tab") {
      const controls = Array.from(this.dialog.querySelectorAll<HTMLElement>("button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex='0']")).filter(el => el.getClientRects().length > 0);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {event.preventDefault(); last?.focus();}
      else if (!event.shiftKey && document.activeElement === last) {event.preventDefault(); first?.focus();}
    }
  }
}
