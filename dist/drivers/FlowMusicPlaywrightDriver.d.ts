import { IDriver, DriverResult, ParsedTrack } from '../core/types.js';
import { SelectorRegistry } from '../core/SelectorRegistry.js';
export declare class FlowMusicPlaywrightDriver implements IDriver {
    readonly name = "FlowMusicPlaywrightDriver";
    private selectorRegistry;
    private outputDir;
    private browser;
    private page;
    constructor(outputDir?: string, selectorRegistry?: SelectorRegistry);
    initialize(): Promise<boolean>;
    isReady(): Promise<boolean>;
    submitTrackPrompt(track: ParsedTrack, compiledPrompt: string): Promise<DriverResult>;
    waitForCompletion(timeoutMs?: number): Promise<boolean>;
    extractAudioUrl(): Promise<string | null>;
    saveAudioFile(track: ParsedTrack, audioUrl: string): Promise<string>;
    close(): Promise<void>;
}
