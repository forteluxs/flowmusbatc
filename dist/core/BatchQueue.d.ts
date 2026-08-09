import { QueueItem, ParsedTrack, QueueStatus } from './types.js';
export type QueueChangeListener = (items: QueueItem[]) => void;
export declare class BatchQueue {
    private items;
    private listeners;
    constructor(initialTracks?: ParsedTrack[]);
    subscribe(listener: QueueChangeListener): () => void;
    private notify;
    addTracks(tracks: ParsedTrack[]): void;
    getItems(): QueueItem[];
    getItem(id: string): QueueItem | undefined;
    updateStatus(id: string, status: QueueStatus, extra?: {
        progress?: number;
        audioUrl?: string;
        errorMessage?: string;
    }): void;
    getNextPending(): QueueItem | undefined;
    clear(): void;
    removeItem(id: string): void;
    reorder(fromIndex: number, toIndex: number): void;
    exportJSON(): string;
    importJSON(jsonStr: string): void;
}
