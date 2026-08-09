import { QueueItem, ParsedTrack, QueueStatus } from './types.js';

export type QueueChangeListener = (items: QueueItem[]) => void;

export class BatchQueue {
  private items: QueueItem[] = [];
  private listeners: QueueChangeListener[] = [];

  constructor(initialTracks: ParsedTrack[] = []) {
    if (initialTracks.length > 0) {
      this.addTracks(initialTracks);
    }
  }

  public subscribe(listener: QueueChangeListener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify(): void {
    const copy = this.getItems();
    this.listeners.forEach((listener) => listener(copy));
  }

  public addTracks(tracks: ParsedTrack[]): void {
    for (const track of tracks) {
      const item: QueueItem = {
        id: track.id,
        track,
        status: 'IDLE',
        progress: 0,
        attempts: 0
      };
      this.items.push(item);
    }
    this.notify();
  }

  public getItems(): QueueItem[] {
    return [...this.items];
  }

  public getItem(id: string): QueueItem | undefined {
    return this.items.find((item) => item.id === id);
  }

  public updateStatus(
    id: string,
    status: QueueStatus,
    extra?: { progress?: number; audioUrl?: string; errorMessage?: string }
  ): void {
    const item = this.items.find((i) => i.id === id);
    if (!item) return;

    item.status = status;
    if (status === 'GENERATING' && !item.startedAt) {
      item.startedAt = Date.now();
      item.attempts += 1;
    }
    if (status === 'SUCCESS' || status === 'FAILED' || status === 'SKIPPED') {
      item.completedAt = Date.now();
    }

    if (extra) {
      if (extra.progress !== undefined) item.progress = extra.progress;
      if (extra.audioUrl !== undefined) item.audioUrl = extra.audioUrl;
      if (extra.errorMessage !== undefined) item.errorMessage = extra.errorMessage;
    }

    this.notify();
  }

  public getNextPending(): QueueItem | undefined {
    return this.items.find((item) => item.status === 'IDLE' || item.status === 'QUEUED');
  }

  public clear(): void {
    this.items = [];
    this.notify();
  }

  public removeItem(id: string): void {
    this.items = this.items.filter((item) => item.id !== id);
    this.notify();
  }

  public reorder(fromIndex: number, toIndex: number): void {
    if (
      fromIndex < 0 ||
      fromIndex >= this.items.length ||
      toIndex < 0 ||
      toIndex >= this.items.length
    ) {
      return;
    }
    const [moved] = this.items.splice(fromIndex, 1);
    this.items.splice(toIndex, 0, moved);
    this.notify();
  }

  public exportJSON(): string {
    return JSON.stringify(this.items, null, 2);
  }

  public importJSON(jsonStr: string): void {
    try {
      const parsed = JSON.parse(jsonStr) as QueueItem[];
      if (Array.isArray(parsed)) {
        this.items = parsed;
        this.notify();
      }
    } catch (e) {
      console.error('Failed to import queue JSON:', e);
    }
  }
}
