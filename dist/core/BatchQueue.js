export class BatchQueue {
    items = [];
    listeners = [];
    constructor(initialTracks = []) {
        if (initialTracks.length > 0) {
            this.addTracks(initialTracks);
        }
    }
    subscribe(listener) {
        this.listeners.push(listener);
        return () => {
            this.listeners = this.listeners.filter((l) => l !== listener);
        };
    }
    notify() {
        const copy = this.getItems();
        this.listeners.forEach((listener) => listener(copy));
    }
    addTracks(tracks) {
        for (const track of tracks) {
            const item = {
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
    getItems() {
        return [...this.items];
    }
    getItem(id) {
        return this.items.find((item) => item.id === id);
    }
    updateStatus(id, status, extra) {
        const item = this.items.find((i) => i.id === id);
        if (!item)
            return;
        item.status = status;
        if (status === 'GENERATING' && !item.startedAt) {
            item.startedAt = Date.now();
            item.attempts += 1;
        }
        if (status === 'SUCCESS' || status === 'FAILED' || status === 'SKIPPED') {
            item.completedAt = Date.now();
        }
        if (extra) {
            if (extra.progress !== undefined)
                item.progress = extra.progress;
            if (extra.audioUrl !== undefined)
                item.audioUrl = extra.audioUrl;
            if (extra.errorMessage !== undefined)
                item.errorMessage = extra.errorMessage;
        }
        this.notify();
    }
    getNextPending() {
        return this.items.find((item) => item.status === 'IDLE' || item.status === 'QUEUED');
    }
    clear() {
        this.items = [];
        this.notify();
    }
    removeItem(id) {
        this.items = this.items.filter((item) => item.id !== id);
        this.notify();
    }
    reorder(fromIndex, toIndex) {
        if (fromIndex < 0 ||
            fromIndex >= this.items.length ||
            toIndex < 0 ||
            toIndex >= this.items.length) {
            return;
        }
        const [moved] = this.items.splice(fromIndex, 1);
        this.items.splice(toIndex, 0, moved);
        this.notify();
    }
    exportJSON() {
        return JSON.stringify(this.items, null, 2);
    }
    importJSON(jsonStr) {
        try {
            const parsed = JSON.parse(jsonStr);
            if (Array.isArray(parsed)) {
                this.items = parsed;
                this.notify();
            }
        }
        catch (e) {
            console.error('Failed to import queue JSON:', e);
        }
    }
}
