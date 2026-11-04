import { MAP_ISSUE_CATEGORIES, exportMapIssues, formatMapIssueTitle, type MapIssueCapture, type MapIssueRecord } from "../world/MapIssueRecord";
import { MAP_BODY_OFFSET_M } from "../world/CampusMapModel";
import { CAMPUS_MAP_REFERENCE } from "../world/CampusMapReference";
import { MapIssueStore } from "./MapIssueStore";

interface IssueActions {
  capture(): Promise<MapIssueCapture | null>;
  jump(issue: MapIssueRecord): boolean;
  changed(records: readonly MapIssueRecord[]): void;
}

export class MapIssuePanel {
  public readonly element: HTMLDivElement;
  private readonly list: HTMLDivElement;
  private readonly editor: HTMLFormElement;
  private readonly note: HTMLTextAreaElement;
  private readonly category: HTMLSelectElement;
  private readonly status: HTMLDivElement;
  private readonly message: HTMLDivElement;
  private readonly screenshot: HTMLImageElement;
  private readonly screenshotMessage: HTMLDivElement;
  private readonly capturePosition: HTMLDivElement;
  private readonly saveButton: HTMLButtonElement;
  private readonly resolveButton: HTMLButtonElement;
  private readonly jumpButton: HTMLButtonElement;
  private records: MapIssueRecord[] = [];
  private capture: MapIssueCapture | null = null;
  private editingId: string | null = null;
  private busy = false;
  private destroyed = false;
  private loaded = false;

  public constructor(private readonly actions: IssueActions, private readonly store = new MapIssueStore()) {
    const root = document.createElement("div");
    root.className = "issue-panel";
    root.hidden = true;
    root.innerHTML = `<style>
      #campus-map-root .issue-panel[hidden],#campus-map-root .issue-editor[hidden]{display:none}
      #campus-map-root .issue-toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:12px 0 8px}
      #campus-map-root .issue-status{font-size:12px;color:#627778;flex:1}
      #campus-map-root .issue-layout{display:flex;gap:14px;align-items:flex-start}
      #campus-map-root .issue-list{width:210px;flex-shrink:0;max-height:310px;overflow:auto}
      #campus-map-root .issue-list button{display:block;text-align:left;width:100%;margin:0 0 6px;padding:8px;font-size:12px}
      #campus-map-root .issue-list button[aria-pressed=true]{background:#efdfb9;border-color:#c7984e}
      #campus-map-root .issue-list small{display:block;color:#697d78;margin-top:3px}
      #campus-map-root .issue-editor{flex:1;min-width:0}
      #campus-map-root .issue-editor label{display:block;font-size:12px;margin:0 0 8px}
      #campus-map-root textarea,#campus-map-root select{display:block;width:100%;font:inherit;box-sizing:border-box;border:1px solid #bdcdc4;border-radius:7px;background:#fffef9;color:#294f53;padding:8px;margin-top:4px;user-select:text}
      #campus-map-root textarea{resize:vertical;min-height:76px}
      #campus-map-root .issue-image{display:block;max-width:100%;width:280px;max-height:210px;object-fit:contain;background:#e3e9de;border-radius:7px;margin:8px 0}
      #campus-map-root .issue-image[hidden]{display:none}#campus-map-root .issue-actions{display:flex;gap:7px;flex-wrap:wrap}
      #campus-map-root .issue-actions button{font-size:12px;padding:7px 10px}
      #campus-map-root .issue-message{font-size:12px;color:#8b4c21;min-height:18px;margin-top:6px}
      #campus-map-root .issue-save{background:#315e50;color:#fff;border-color:#315e50}
      #campus-map-root .issue-draft{margin-bottom:8px;font-weight:600}
      @media(max-width:740px){#campus-map-root .issue-layout{flex-direction:column}#campus-map-root .issue-list{width:100%;max-height:125px}#campus-map-root .issue-editor{width:100%}}
    </style><div class="issue-toolbar"><button type="button" data-testid="new-map-issue">标记当前位置</button><span class="issue-status" role="status">正在读取标注…</span><button type="button" data-testid="export-map-issues">导出记录</button><button type="button" data-issue-retry hidden>重试读取</button></div>
      <div class="issue-layout"><div class="issue-list" aria-label="问题标注列表"></div>
      <form class="issue-editor" hidden><div class="issue-draft">新标注</div>
        <div class="issue-position muted"></div><img class="issue-image" alt="标注时的游戏画面" hidden><div class="issue-image-message muted"></div>
        <label>问题类型<select aria-label="问题类型">${MAP_ISSUE_CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join("")}</select></label>
        <label>问题说明<textarea aria-label="问题说明" maxlength="1000" required placeholder="例如：这个门口的位置应当再向东一点"></textarea></label>
        <div class="issue-actions"><button class="issue-save" type="submit">保存标注</button><button type="button" data-issue-jump hidden>跳回现场</button><button type="button" data-issue-resolve hidden>标为已处理</button></div>
      </form></div><div class="issue-message" role="status" aria-live="polite"></div><div class="muted" style="margin-top:8px">标注保存在当前浏览器；导出文件包含位置、说明和截图，方便备份和交给我处理。</div>`;
    this.element = root;
    this.list = root.querySelector<HTMLDivElement>(".issue-list")!;
    this.editor = root.querySelector<HTMLFormElement>("form")!;
    this.note = root.querySelector<HTMLTextAreaElement>("textarea")!;
    this.category = root.querySelector<HTMLSelectElement>("select")!;
    this.status = root.querySelector<HTMLDivElement>(".issue-status")!;
    this.message = root.querySelector<HTMLDivElement>(".issue-message")!;
    this.screenshot = root.querySelector<HTMLImageElement>("img")!;
    this.screenshotMessage = root.querySelector<HTMLDivElement>(".issue-image-message")!;
    this.capturePosition = root.querySelector<HTMLDivElement>(".issue-position")!;
    this.saveButton = root.querySelector<HTMLButtonElement>(".issue-save")!;
    this.resolveButton = root.querySelector<HTMLButtonElement>("[data-issue-resolve]")!;
    this.jumpButton = root.querySelector<HTMLButtonElement>("[data-issue-jump]")!;
    root.querySelector("[data-testid='new-map-issue']")!.addEventListener("click", () => {void this.begin();});
    root.querySelector("[data-testid='export-map-issues']")!.addEventListener("click", () => this.export());
    root.querySelector("[data-issue-retry]")!.addEventListener("click", () => {void this.load();});
    this.editor.addEventListener("submit", e => {e.preventDefault(); void this.save();});
    this.resolveButton.addEventListener("click", () => {
      const record = this.records.find(i => i.id === this.editingId);
      if (record) void this.save(record.status === "open" ? "resolved" : "open");
    });
    this.jumpButton.addEventListener("click", () => {
      const record = this.records.find(i => i.id === this.editingId);
      if (record && !actions.jump(record)) this.message.textContent = "这个落脚点现在无法通行，请从附近的地点跳转后步行过去。";
    });
    void this.load();
  }

  public async begin(): Promise<void> {
    if (this.busy) return;
    if (this.hasUnsavedEdits()) {this.message.textContent = "请先保存当前说明，再标记新的位置。"; return;}
    this.setBusy(true);
    this.message.textContent = "正在记录当前位置和画面…";
    let focusNote = false;
    try {
      const captured = await this.actions.capture();
      if (this.destroyed) return;
      if (!captured) {this.message.textContent = "暂时无法记录位置，请回到场景后重试。"; return;}
      this.capture = captured;
      this.editingId = null;
      this.editor.hidden = false;
      this.note.value = "";
      this.category.value = MAP_ISSUE_CATEGORIES[0];
      this.showCapture(captured);
      this.updateEditor();
      this.message.textContent = "位置已记录，写下说明后保存。";
      focusNote = true;
    } catch {
      this.message.textContent = "记录画面失败，请重试。";
    } finally {
      if (!this.destroyed) {this.setBusy(false); if (focusNote) this.note.focus();}
    }
  }

  public select(id: string): void {
    if (this.busy || this.editingId === id) return;
    if (this.hasUnsavedEdits()) {this.message.textContent = "请先保存当前说明，再切换标注。"; return;}
    const record = this.records.find(i => i.id === id);
    if (!record) return;
    this.capture = record;
    this.editingId = id;
    this.note.value = record.note;
    this.category.value = record.category;
    this.editor.hidden = false;
    this.showCapture(record);
    this.updateEditor();
    this.renderList();
    this.message.textContent = "";
  }

  public destroy(): void {
    this.destroyed = true;
    this.store.close();
    this.element.remove();
  }

  private async load(): Promise<void> {
    if (this.busy) return;
    this.setBusy(true);
    try {
      const result = await this.store.list();
      if (this.destroyed) return;
      this.records = result.records;
      this.loaded = true;
      this.renderList();
      this.actions.changed(this.records);
      this.element.querySelector<HTMLButtonElement>("[data-issue-retry]")!.hidden = true;
      if (result.unreadableCount) this.message.textContent = `有 ${result.unreadableCount} 条记录无法读取，原数据仍保留。`;
    } catch (error) {
      if (this.destroyed) return;
      this.message.textContent = error instanceof Error ? error.message : "无法读取标注，请重试。";
      this.status.textContent = "标注读取失败";
      this.element.querySelector<HTMLButtonElement>("[data-issue-retry]")!.hidden = false;
    } finally {
      if (!this.destroyed) this.setBusy(false);
    }
  }

  private async save(nextStatus?: "open" | "resolved"): Promise<void> {
    if (this.busy || !this.capture) return;
    const note = this.note.value.trim();
    if (!note) {this.message.textContent = "请写一句问题说明。"; this.note.focus(); return;}
    const existing = this.records.find(i => i.id === this.editingId);
    const now = new Date().toISOString();
    const record: MapIssueRecord = {
      ...this.capture, id: existing?.id ?? `issue-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      note, category: MAP_ISSUE_CATEGORIES.find(c => c === this.category.value) ?? "其他",
      status: nextStatus ?? existing?.status ?? "open", createdAt: existing?.createdAt ?? now, updatedAt: now,
      referenceVersion: existing?.referenceVersion ?? CAMPUS_MAP_REFERENCE.version,
    };
    this.setBusy(true);
    try {
      await this.store.save(record);
      if (this.destroyed) return;
      this.records = [record, ...this.records.filter(i => i.id !== record.id)];
      this.editingId = record.id;
      this.capture = record;
      this.note.value = record.note;
      this.renderList();
      this.updateEditor();
      this.actions.changed(this.records);
      this.message.textContent = nextStatus ? (nextStatus === "resolved" ? "已标为已处理，记录和截图仍保留。" : "已重新标为待处理。") : "已保存在当前浏览器。";
    } catch (error) {
      this.message.textContent = error instanceof Error ? error.message : "保存失败，说明仍留在输入框里，请重试。";
    } finally {
      if (!this.destroyed) this.setBusy(false);
    }
  }

  private renderList(): void {
    this.list.replaceChildren();
    if (!this.records.length) {this.list.textContent = "还没有标注，发现问题时点击“标记当前位置”。";}
    for (const record of this.records) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.issueId = record.id;
      button.setAttribute("aria-pressed", String(record.id === this.editingId));
      button.textContent = formatMapIssueTitle(record);
      const detail = document.createElement("small");
      detail.textContent = `${record.status === "open" ? "待处理" : "已处理"} · ${record.category}`;
      button.appendChild(detail);
      button.addEventListener("click", () => this.select(record.id));
      this.list.appendChild(button);
    }
    this.status.textContent = `${this.records.filter(i => i.status === "open").length} 待处理 · ${this.records.length} 条记录`;
  }

  private showCapture(capture: MapIssueCapture): void {
    const p = capture.position;
    this.capturePosition.textContent = `X ${p.x.toFixed(1)} m · Z ${p.z.toFixed(1)} m · 脚下高度 ${(p.y - MAP_BODY_OFFSET_M).toFixed(1)} m`;
    this.screenshot.hidden = !capture.screenshot;
    if (capture.screenshot) this.screenshot.src = capture.screenshot;
    else this.screenshot.removeAttribute("src");
    this.screenshotMessage.textContent = capture.screenshot ? "标记时的游戏画面" : "本次截图未能生成，位置和说明仍可以保存。";
  }

  private updateEditor(): void {
    const record = this.records.find(i => i.id === this.editingId);
    this.element.querySelector<HTMLDivElement>(".issue-draft")!.textContent = record ? `${record.status === "open" ? "待处理" : "已处理"}标注` : "新标注";
    this.saveButton.textContent = record ? "保存修改" : "保存标注";
    this.resolveButton.hidden = !record;
    this.jumpButton.hidden = !record;
    this.resolveButton.textContent = record?.status === "resolved" ? "重新打开" : "标为已处理";
  }

  private hasUnsavedEdits(): boolean {
    const record = this.records.find(i => i.id === this.editingId);
    return record ? this.note.value.trim() !== record.note || this.category.value !== record.category : this.note.value.trim().length > 0;
  }

  private setBusy(busy: boolean): void {
    this.busy = busy;
    this.element.querySelectorAll<HTMLButtonElement>("button").forEach(button => {button.disabled = busy;});
    this.note.disabled = busy;
    this.category.disabled = busy;
    this.element.querySelector<HTMLButtonElement>("[data-testid='export-map-issues']")!.disabled = busy || !this.loaded || !this.records.length;
  }

  private export(): void {
    if (this.busy || !this.loaded || !this.records.length) return;
    const blob = new Blob([exportMapIssues(this.records)], {type: "application/json"});
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    const now = new Date();
    const pad = (n: number): string => `${n < 10 ? "0" : ""}${n}`;
    anchor.download = `campus-map-issues-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
    this.element.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    this.message.textContent = "已开始导出，文件包含所有已保存记录和截图。";
  }
}
