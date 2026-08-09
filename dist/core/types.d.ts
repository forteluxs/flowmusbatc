/**
 * Core Data Models & Interfaces for FlowMusic Batch Generator
 * Designed adhering to Separation of Concerns & Dependency Inversion Principle.
 */
export interface TrackPromptMetadata {
    genre?: string;
    mood?: string;
    tempo?: string;
    instruments?: string;
    structure?: string;
    sunoPrompt?: string;
    customFields?: Record<string, string>;
}
export interface ParsedTrack {
    id: string;
    albumName: string;
    trackNumber: number;
    title: string;
    subtitle: string;
    lyrics: string;
    metadata: TrackPromptMetadata;
    rawContent: string;
}
export type QueueStatus = 'IDLE' | 'QUEUED' | 'GENERATING' | 'SUCCESS' | 'FAILED' | 'SKIPPED';
export interface QueueItem {
    id: string;
    track: ParsedTrack;
    status: QueueStatus;
    progress: number;
    audioUrl?: string;
    errorMessage?: string;
    attempts: number;
    startedAt?: number;
    completedAt?: number;
}
export interface BatchConfig {
    delayBetweenTracksMs: number;
    maxRetries: number;
    autoDownloadAudio: boolean;
    soundAlertOnComplete: boolean;
    customPromptPrefix: string;
    driverType: 'dom' | 'playwright' | 'mock';
}
export interface DriverResult {
    success: boolean;
    audioUrl?: string;
    trackId?: string;
    errorMessage?: string;
}
export interface SelectorMap {
    promptInput: string[];
    generateButton: string[];
    statusIndicator: string[];
    audioElement: string[];
    downloadButton: string[];
}
export interface IDriver {
    readonly name: string;
    initialize(): Promise<boolean>;
    isReady(): Promise<boolean>;
    submitTrackPrompt(track: ParsedTrack, compiledPrompt: string): Promise<DriverResult>;
    waitForCompletion(timeoutMs?: number): Promise<boolean>;
    extractAudioUrl(): Promise<string | null>;
}
