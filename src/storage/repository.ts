import type { Card, Deck, Language, LearningSessionState, ReviewReceipt, SrsItem } from "../domain/model.ts";
import { INITIAL_CATALOG, createInitialSrsItem, getInitialSrsItems } from "../data/initial.ts";

const DB_NAME = "mr_dau_language_foundation";
const DB_VERSION = 1;

export interface AppRepository {
  /**
   * "indexeddb": dữ liệu được lưu bền trên thiết bị.
   * "memory": không mở được IndexedDB (ví dụ chế độ riêng tư) nên dữ liệu sẽ mất khi đóng trang;
   * giao diện phải cảnh báo người học.
   */
  readonly storageMode: "indexeddb" | "memory";
  init(): Promise<void>;
  getDecks(): Promise<Deck[]>;
  getCards(): Promise<Card[]>;
  getSrsItems(): Promise<SrsItem[]>;
  getReceipts(): Promise<ReviewReceipt[]>;
  getActiveSession(deckId: string): Promise<LearningSessionState | null>;
  getAllSessions(): Promise<LearningSessionState[]>;
  saveSession(session: LearningSessionState): Promise<void>;
  /**
   * Ghi biên nhận + lịch ôn + trạng thái phiên trong MỘT giao dịch.
   * Trả về false nếu biên nhận của (phiên, thẻ) này đã được ghi trước đó
   * (bấm trùng, hai tab): khi đó chỉ cập nhật trạng thái phiên, không ghi lại lịch ôn.
   */
  commitCardReview(
    receipt: ReviewReceipt,
    srsUpdate: SrsItem,
    sessionState: LearningSessionState
  ): Promise<boolean>;
  /**
   * Nhập bộ/thẻ trong MỘT giao dịch. Thẻ mới được tạo lịch ôn; thẻ đã có chỉ được cập nhật nội dung,
   * lịch ôn và biên nhận cũ giữ nguyên.
   */
  applyImport(decks: Deck[], cards: Card[]): Promise<{ addedCards: number; updatedCards: number }>;
  /** Xóa một bộ do người dùng nhập (cùng thẻ, lịch ôn, biên nhận và phiên dở dang của bộ đó). */
  removeImportedDeck(deckId: string): Promise<void>;
  /** Bỏ các phiên dở dang của một ngôn ngữ (trừ phiên đang giữ). Biên nhận và lịch ôn đã ghi không bị ảnh hưởng. */
  abandonIncompleteSessions(language: Language, keepSessionId: string): Promise<void>;
  resetToInitial(): Promise<void>;
  restoreAll(data: {
    cards: Card[];
    decks: Deck[];
    srs: SrsItem[];
    receipts: ReviewReceipt[];
    sessions: LearningSessionState[];
  }): Promise<void>;
}

class IndexedDbRepository implements AppRepository {
  private db: IDBDatabase | null = null;
  private isMemoryFallback = false;

  get storageMode(): "indexeddb" | "memory" {
    return this.isMemoryFallback ? "memory" : "indexeddb";
  }

  private memoryStore = {
    decks: new Map<string, Deck>(),
    cards: new Map<string, Card>(),
    srs: new Map<string, SrsItem>(),
    receipts: new Map<string, ReviewReceipt>(),
    sessions: new Map<string, LearningSessionState>(),
  };

  async init(): Promise<void> {
    if (typeof indexedDB === "undefined") {
      this.isMemoryFallback = true;
      this.seedMemory();
      return;
    }

    try {
      this.db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);

        req.onupgradeneeded = (event) => {
          const db = (event.target as IDBOpenDBRequest).result;
          if (!db.objectStoreNames.contains("decks")) {
            db.createObjectStore("decks", { keyPath: "id" });
          }
          if (!db.objectStoreNames.contains("cards")) {
            db.createObjectStore("cards", { keyPath: "id" });
          }
          if (!db.objectStoreNames.contains("srs")) {
            db.createObjectStore("srs", { keyPath: "cardId" });
          }
          if (!db.objectStoreNames.contains("receipts")) {
            db.createObjectStore("receipts", { keyPath: "id" });
          }
          if (!db.objectStoreNames.contains("sessions")) {
            db.createObjectStore("sessions", { keyPath: "id" });
          }
        };

        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });

      await this.ensureSeedData();
    } catch {
      this.isMemoryFallback = true;
      this.seedMemory();
    }
  }

  private seedMemory(): void {
    for (const d of INITIAL_CATALOG.decks) this.memoryStore.decks.set(d.id, d);
    for (const c of INITIAL_CATALOG.cards) this.memoryStore.cards.set(c.id, c);
    for (const s of getInitialSrsItems()) {
      if (!this.memoryStore.srs.has(s.cardId)) this.memoryStore.srs.set(s.cardId, s);
    }
  }

  /**
   * Đồng bộ nội dung đóng gói sẵn với kho: thêm/cập nhật bộ và thẻ theo mã ổn định,
   * chỉ tạo lịch ôn cho thẻ chưa có. Không xóa gì và không đụng tới tiến độ học,
   * nên khi bản mới có thêm từ thì người dùng cũ cũng nhận được (trước đây chỉ seed khi kho trống).
   */
  private async ensureSeedData(): Promise<void> {
    const db = this.db;
    if (!db) return;

    const existingSrsIds = new Set(await this.getAllKeys("srs"));

    const tx = db.transaction(["decks", "cards", "srs"], "readwrite");
    const deckStore = tx.objectStore("decks");
    const cardStore = tx.objectStore("cards");
    const srsStore = tx.objectStore("srs");

    for (const d of INITIAL_CATALOG.decks) deckStore.put(d);
    for (const c of INITIAL_CATALOG.cards) cardStore.put(c);
    for (const c of INITIAL_CATALOG.cards) {
      if (!existingSrsIds.has(c.id)) srsStore.put(createInitialSrsItem(c.id));
    }

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  private async getAllKeys(storeName: string): Promise<string[]> {
    if (!this.db) return [];
    const db = this.db;
    return new Promise<string[]>((resolve, reject) => {
      const req = db.transaction(storeName, "readonly").objectStore(storeName).getAllKeys();
      req.onsuccess = () => resolve(req.result as string[]);
      req.onerror = () => reject(req.error);
    });
  }

  async getDecks(): Promise<Deck[]> {
    if (this.isMemoryFallback) {
      return Array.from(this.memoryStore.decks.values());
    }
    return this.getAll<Deck>("decks");
  }

  async getCards(): Promise<Card[]> {
    if (this.isMemoryFallback) {
      return Array.from(this.memoryStore.cards.values());
    }
    return this.getAll<Card>("cards");
  }

  async getSrsItems(): Promise<SrsItem[]> {
    if (this.isMemoryFallback) {
      return Array.from(this.memoryStore.srs.values());
    }
    return this.getAll<SrsItem>("srs");
  }

  async getReceipts(): Promise<ReviewReceipt[]> {
    if (this.isMemoryFallback) {
      return Array.from(this.memoryStore.receipts.values());
    }
    return this.getAll<ReviewReceipt>("receipts");
  }

  async getActiveSession(deckId: string): Promise<LearningSessionState | null> {
    if (this.isMemoryFallback) {
      for (const session of this.memoryStore.sessions.values()) {
        if (session.deckId === deckId && !session.isComplete) {
          return session;
        }
      }
      return null;
    }

    const allSessions = await this.getAll<LearningSessionState>("sessions");
    const active = allSessions.find((s) => s.deckId === deckId && !s.isComplete);
    return active ?? null;
  }

  async getAllSessions(): Promise<LearningSessionState[]> {
    if (this.isMemoryFallback) {
      return Array.from(this.memoryStore.sessions.values());
    }
    return this.getAll<LearningSessionState>("sessions");
  }

  async saveSession(session: LearningSessionState): Promise<void> {
    if (this.isMemoryFallback) {
      this.memoryStore.sessions.set(session.id, session);
      return;
    }
    await this.putOne("sessions", session);
  }

  /**
   * Atomic commit of review receipt, SRS item, and session state in ONE transaction.
   * Receipt id is deterministic per (session, card): an existing receipt means "already committed".
   */
  async commitCardReview(
    receipt: ReviewReceipt,
    srsUpdate: SrsItem,
    sessionState: LearningSessionState
  ): Promise<boolean> {
    if (this.isMemoryFallback) {
      const alreadyCommitted = this.memoryStore.receipts.has(receipt.id);
      if (!alreadyCommitted) {
        this.memoryStore.receipts.set(receipt.id, receipt);
        this.memoryStore.srs.set(srsUpdate.cardId, srsUpdate);
      }
      this.memoryStore.sessions.set(sessionState.id, sessionState);
      return !alreadyCommitted;
    }

    const db = this.db;
    if (!db) throw new Error("IndexedDB not initialized");

    return new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(["receipts", "srs", "sessions"], "readwrite");
      let committed = false;

      const lookup = tx.objectStore("receipts").get(receipt.id);
      lookup.onsuccess = () => {
        if (!lookup.result) {
          committed = true;
          tx.objectStore("receipts").put(receipt);
          tx.objectStore("srs").put(srsUpdate);
        }
        tx.objectStore("sessions").put(sessionState);
      };

      tx.oncomplete = () => resolve(committed);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  async applyImport(decks: Deck[], cards: Card[]): Promise<{ addedCards: number; updatedCards: number }> {
    if (this.isMemoryFallback) {
      let added = 0;
      let updated = 0;
      for (const d of decks) this.memoryStore.decks.set(d.id, d);
      for (const c of cards) {
        if (this.memoryStore.cards.has(c.id)) updated += 1;
        else added += 1;
        this.memoryStore.cards.set(c.id, c);
        if (!this.memoryStore.srs.has(c.id)) this.memoryStore.srs.set(c.id, createInitialSrsItem(c.id));
      }
      return { addedCards: added, updatedCards: updated };
    }

    const db = this.db;
    if (!db) throw new Error("IndexedDB not initialized");

    const existingCardIds = new Set(await this.getAllKeys("cards"));
    const existingSrsIds = new Set(await this.getAllKeys("srs"));

    return new Promise((resolve, reject) => {
      const tx = db.transaction(["decks", "cards", "srs"], "readwrite");
      let added = 0;
      let updated = 0;
      for (const d of decks) tx.objectStore("decks").put(d);
      for (const c of cards) {
        if (existingCardIds.has(c.id)) updated += 1;
        else added += 1;
        tx.objectStore("cards").put(c);
        if (!existingSrsIds.has(c.id)) tx.objectStore("srs").put(createInitialSrsItem(c.id));
      }
      tx.oncomplete = () => resolve({ addedCards: added, updatedCards: updated });
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  async abandonIncompleteSessions(language: Language, keepSessionId: string): Promise<void> {
    const stale = (await this.getAllSessions())
      .filter((x) => x.language === language && !x.isComplete && x.id !== keepSessionId)
      .map((x) => x.id);
    if (stale.length === 0) return;
    if (this.isMemoryFallback) {
      for (const id of stale) this.memoryStore.sessions.delete(id);
      return;
    }
    const db = this.db;
    if (!db) throw new Error("IndexedDB not initialized");
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction("sessions", "readwrite");
      for (const id of stale) tx.objectStore("sessions").delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  async removeImportedDeck(deckId: string): Promise<void> {
    const decks = await this.getDecks();
    const deck = decks.find((d) => d.id === deckId);
    if (!deck) return;
    if (deck.source !== "import") {
      throw new Error("Chỉ được xóa bộ do bạn nhập từ tệp; bộ có sẵn không thể xóa.");
    }

    const cardIds = new Set((await this.getCards()).filter((c) => c.deckId === deckId).map((c) => c.id));
    const sessions = await this.getAllSessions();
    const sessionIds = sessions
      .filter((s) => s.deckId === deckId || s.cardIds.some((id) => cardIds.has(id)))
      .map((s) => s.id);
    const receiptIds = (await this.getReceipts()).filter((r) => cardIds.has(r.cardId)).map((r) => r.id);

    if (this.isMemoryFallback) {
      this.memoryStore.decks.delete(deckId);
      for (const id of cardIds) {
        this.memoryStore.cards.delete(id);
        this.memoryStore.srs.delete(id);
      }
      for (const id of receiptIds) this.memoryStore.receipts.delete(id);
      for (const id of sessionIds) this.memoryStore.sessions.delete(id);
      return;
    }

    const db = this.db;
    if (!db) throw new Error("IndexedDB not initialized");
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["decks", "cards", "srs", "receipts", "sessions"], "readwrite");
      tx.objectStore("decks").delete(deckId);
      for (const id of cardIds) {
        tx.objectStore("cards").delete(id);
        tx.objectStore("srs").delete(id);
      }
      for (const id of receiptIds) tx.objectStore("receipts").delete(id);
      for (const id of sessionIds) tx.objectStore("sessions").delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  async resetToInitial(): Promise<void> {
    if (this.isMemoryFallback) {
      this.memoryStore.decks.clear();
      this.memoryStore.cards.clear();
      this.memoryStore.srs.clear();
      this.memoryStore.receipts.clear();
      this.memoryStore.sessions.clear();
      this.seedMemory();
      return;
    }

    if (!this.db) return;
    const tx = this.db.transaction(["decks", "cards", "srs", "receipts", "sessions"], "readwrite");
    tx.objectStore("decks").clear();
    tx.objectStore("cards").clear();
    tx.objectStore("srs").clear();
    tx.objectStore("receipts").clear();
    tx.objectStore("sessions").clear();

    const deckStore = tx.objectStore("decks");
    const cardStore = tx.objectStore("cards");
    const srsStore = tx.objectStore("srs");

    for (const d of INITIAL_CATALOG.decks) deckStore.put(d);
    for (const c of INITIAL_CATALOG.cards) cardStore.put(c);
    for (const s of getInitialSrsItems()) srsStore.put(s);

    return new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async restoreAll(data: {
    cards: Card[];
    decks: Deck[];
    srs: SrsItem[];
    receipts: ReviewReceipt[];
    sessions: LearningSessionState[];
  }): Promise<void> {
    if (this.isMemoryFallback) {
      this.memoryStore.cards.clear();
      this.memoryStore.decks.clear();
      this.memoryStore.srs.clear();
      this.memoryStore.receipts.clear();
      this.memoryStore.sessions.clear();

      for (const c of data.cards) this.memoryStore.cards.set(c.id, c);
      for (const d of data.decks) this.memoryStore.decks.set(d.id, d);
      for (const s of data.srs) this.memoryStore.srs.set(s.cardId, s);
      for (const r of data.receipts) this.memoryStore.receipts.set(r.id, r);
      for (const sess of data.sessions) this.memoryStore.sessions.set(sess.id, sess);
      return;
    }

    if (!this.db) throw new Error("Database not initialized");

    return new Promise<void>((resolve, reject) => {
      const tx = this.db!.transaction(
        ["decks", "cards", "srs", "receipts", "sessions"],
        "readwrite"
      );

      tx.objectStore("decks").clear();
      tx.objectStore("cards").clear();
      tx.objectStore("srs").clear();
      tx.objectStore("receipts").clear();
      tx.objectStore("sessions").clear();

      const dStore = tx.objectStore("decks");
      const cStore = tx.objectStore("cards");
      const sStore = tx.objectStore("srs");
      const rStore = tx.objectStore("receipts");
      const sessStore = tx.objectStore("sessions");

      for (const d of data.decks) dStore.put(d);
      for (const c of data.cards) cStore.put(c);
      for (const s of data.srs) sStore.put(s);
      for (const r of data.receipts) rStore.put(r);
      for (const sess of data.sessions) sessStore.put(sess);

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  private async getAll<T>(storeName: string): Promise<T[]> {
    if (!this.db) return [];
    return new Promise<T[]>((resolve, reject) => {
      const tx = this.db!.transaction(storeName, "readonly");
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result as T[]);
      req.onerror = () => reject(req.error);
    });
  }

  private async putOne<T>(storeName: string, item: T): Promise<void> {
    if (!this.db) return;
    return new Promise<void>((resolve, reject) => {
      const tx = this.db!.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      const req = store.put(item);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
}

export const repository: AppRepository = new IndexedDbRepository();
