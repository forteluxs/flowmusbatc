import { BatchQueue } from './BatchQueue.js';
import { IDriver } from './types.js';
import { BatchConfig } from './types.js';
export declare class BatchEngine {
    private queue;
    private driver;
    private config;
    private isRunning;
    private isPaused;
    constructor(queue: BatchQueue, driver: IDriver, config?: Partial<BatchConfig>);
    updateConfig(newConfig: Partial<BatchConfig>): void;
    getConfig(): BatchConfig;
    start(): Promise<void>;
    pause(): void;
    resume(): void;
    stop(): void;
    isActive(): boolean;
    private processItem;
    private sleep;
}
