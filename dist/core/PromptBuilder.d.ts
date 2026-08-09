import { ParsedTrack, BatchConfig } from './types.js';
export declare class PromptBuilder {
    /**
     * Compiles track metadata and lyrics into a complete prompt payload for Flow Music.
     */
    static compilePrompt(track: ParsedTrack, config?: Partial<BatchConfig>): string;
}
