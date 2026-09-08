/**
 * MemoryManager provides persistent memory for Ritu AI Assistant.
 * Implements:
 * 1. Working Memory: Short-term active task & conversation context.
 * 2. Episodic Memory: Past interaction events with timestamps.
 * 3. Semantic Memory: Enduring facts, user preferences, names, habits, and knowledge.
 *
 * Persistence:
 * - Desktop EXE Mode: Uses Electron IPC to store in native userData database/JSON file (survives PC restarts).
 * - Web Preview Mode: Uses browser localStorage / IndexedDB.
 * - Never fabricates memories.
 */

import { MemoryItem, MemoryType } from '../types';

const STORAGE_MEMORY_KEY = 'ritu_persistent_memory_store_v1';

export class MemoryManager {
  private static instance: MemoryManager;
  private memories: Map<string, MemoryItem> = new Map();
  private isLoaded = false;

  private constructor() {
    this.init();
  }

  public static getInstance(): MemoryManager {
    if (!MemoryManager.instance) {
      MemoryManager.instance = new MemoryManager();
    }
    return MemoryManager.instance;
  }

  /**
   * Initialize memory store from Electron storage or local storage
   */
  public async init(): Promise<void> {
    if (this.isLoaded) return;

    try {
      // 1. Try Desktop IPC bridge if available
      const electron = typeof window !== 'undefined' ? (window as any).electronAPI : null;
      if (electron?.getMemories) {
        const res = await electron.getMemories();
        if (res?.success && Array.isArray(res.data)) {
          this.memories.clear();
          res.data.forEach((item: MemoryItem) => {
            this.memories.set(item.id, item);
          });
          this.isLoaded = true;
          return;
        }
      }

      // 2. Fallback to browser persistence
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = localStorage.getItem(STORAGE_MEMORY_KEY);
        if (raw) {
          const parsed: MemoryItem[] = JSON.parse(raw);
          parsed.forEach((item) => {
            this.memories.set(item.id, item);
          });
        }
      }
    } catch (err) {
      console.warn('[MemoryManager] Memory load error:', err);
    } finally {
      this.isLoaded = true;
    }
  }

  /**
   * Persist current memories to Electron storage or localStorage
   */
  private async persist(): Promise<void> {
    const list = Array.from(this.memories.values());

    try {
      // 1. Desktop IPC bridge
      const electron = typeof window !== 'undefined' ? (window as any).electronAPI : null;
      if (electron?.saveMemories) {
        await electron.saveMemories(list);
        return;
      }

      // 2. Browser localStorage fallback
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(STORAGE_MEMORY_KEY, JSON.stringify(list));
      }
    } catch (err) {
      console.warn('[MemoryManager] Memory persist error:', err);
    }
  }

  /**
   * Store or update a memory item
   */
  public async remember(params: {
    key: string;
    value: string;
    category?: string;
    type?: MemoryType;
  }): Promise<MemoryItem> {
    await this.init();

    const normalizedKey = params.key.trim().toLowerCase();
    const existing = Array.from(this.memories.values()).find(
      (m) => m.key.toLowerCase() === normalizedKey
    );

    const now = Date.now();
    const memoryItem: MemoryItem = {
      id: existing ? existing.id : 'mem_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      key: params.key.trim(),
      value: params.value.trim(),
      category: params.category || 'general',
      type: params.type || 'semantic',
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
      accessCount: existing ? (existing.accessCount || 0) + 1 : 1,
    };

    this.memories.set(memoryItem.id, memoryItem);
    await this.persist();
    return memoryItem;
  }

  /**
   * Recall / Search memories based on query or category
   */
  public async recall(query?: string, category?: string): Promise<MemoryItem[]> {
    await this.init();
    const all = Array.from(this.memories.values());

    if (!query && !category) {
      return all.sort((a, b) => b.updatedAt - a.updatedAt);
    }

    const q = (query || '').toLowerCase().trim();
    const cat = (category || '').toLowerCase().trim();

    return all
      .filter((m) => {
        const matchesCat = !cat || m.category.toLowerCase().includes(cat);
        const matchesQuery =
          !q ||
          m.key.toLowerCase().includes(q) ||
          m.value.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q);
        return matchesCat && matchesQuery;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  /**
   * Forget / delete a specific memory
   */
  public async forget(params: { key?: string; memoryId?: string }): Promise<boolean> {
    await this.init();

    if (params.memoryId && this.memories.has(params.memoryId)) {
      this.memories.delete(params.memoryId);
      await this.persist();
      return true;
    }

    if (params.key) {
      const normalizedKey = params.key.trim().toLowerCase();
      let foundId: string | null = null;
      for (const [id, m] of this.memories.entries()) {
        if (m.key.toLowerCase() === normalizedKey) {
          foundId = id;
          break;
        }
      }

      if (foundId) {
        this.memories.delete(foundId);
        await this.persist();
        return true;
      }
    }

    return false;
  }

  /**
   * Get all active memories
   */
  public async getAllMemories(): Promise<MemoryItem[]> {
    await this.init();
    return Array.from(this.memories.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  /**
   * Clear all memories
   */
  public async clearAllMemories(): Promise<void> {
    this.memories.clear();
    await this.persist();
  }
}
