import { IDriver, DriverResult, ParsedTrack } from '../core/types.js';
import { SelectorRegistry } from '../core/SelectorRegistry.js';
export declare class FlowMusicDOMDriver implements IDriver {
    readonly name = "FlowMusicDOMDriver";
    private selectorRegistry;
    constructor(selectorRegistry?: SelectorRegistry);
    initialize(): Promise<boolean>;
    isReady(): Promise<boolean>;
    submitTrackPrompt(track: ParsedTrack, compiledPrompt: string): Promise<DriverResult>;
    waitForCompletion(timeoutMs?: number): Promise<boolean>;
    extractAudioUrl(): Promise<string | null>;
    private sleep;
}
