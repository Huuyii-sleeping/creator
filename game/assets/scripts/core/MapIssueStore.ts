import { isMapIssueRecord, type MapIssueRecord } from "../world/MapIssueRecord";

export class MapIssueStore {
  private database: IDBDatabase | null = null;
  private pendingOpen: Promise<IDBDatabase> | null = null;
  private closed = false;

  public constructor(private readonly name = "campus-map-issues-v1") {}

  public async list(): Promise<{records: MapIssueRecord[]; unreadableCount: number}> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction("issues", "readonly");
      const request = transaction.objectStore("issues").getAll();
      let values: unknown[] = [];
      request.onsuccess = () => { values = request.result as unknown[]; };
      transaction.oncomplete = () => {
        const records = values.filter(isMapIssueRecord).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        resolve({records, unreadableCount: values.length - records.length});
      };
      transaction.onerror = () => reject(new Error("无法读取已保存的标注。"));
      transaction.onabort = () => reject(new Error("读取标注被中断。"));
    });
  }

  public async save(record: MapIssueRecord): Promise<void> {
    if (!isMapIssueRecord(record)) throw new Error("标注信息不完整，请检查说明和位置。" );
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction("issues", "readwrite");
      transaction.objectStore("issues").put(record);
      // Only report success once the transaction has actually committed.
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new Error("保存失败，请检查浏览器可用空间后重试。"));
      transaction.onabort = () => reject(new Error("保存未完成，原记录仍保留。"));
    });
  }

  public close(): void {
    this.closed = true;
    this.database?.close();
    this.database = null;
  }

  private open(): Promise<IDBDatabase> {
    if (this.closed) return Promise.reject(new Error("标注已关闭。"));
    if (this.database) return Promise.resolve(this.database);
    if (this.pendingOpen) return this.pendingOpen;
    this.pendingOpen = new Promise((resolve, reject) => {
      let abandoned = false;
      const request = indexedDB.open(this.name, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains("issues")) request.result.createObjectStore("issues", {keyPath: "id"});
      };
      request.onsuccess = () => {
        if (this.closed || abandoned) {request.result.close(); reject(new Error("标注已关闭。")); return;}
        this.database = request.result;
        this.database.onversionchange = () => { this.database?.close(); this.database = null; };
        resolve(request.result);
      };
      request.onerror = () => reject(new Error("浏览器暂时无法保存标注。"));
      request.onblocked = () => {abandoned = true; reject(new Error("请关闭其他版本的游戏页面后重试。"));};
    });
    this.pendingOpen = this.pendingOpen.then(database => {this.pendingOpen = null; return database;}, error => {this.pendingOpen = null; throw error;});
    return this.pendingOpen;
  }
}
