import { ParsedTrack, BatchConfig } from './types.js';

export class PromptBuilder {
  /**
   * Compiles track metadata and lyrics into a complete prompt payload for Flow Music.
   */
  public static compilePrompt(track: ParsedTrack, config?: Partial<BatchConfig>): string {
    const meta = track.metadata;
    const parts: string[] = [];

    // Optional user prefix
    if (config?.customPromptPrefix && config.customPromptPrefix.trim()) {
      parts.push(config.customPromptPrefix.trim());
    }

    // Title instruction
    parts.push(`Title: "${track.title}"`);

    // Music Attributes
    const attrParts: string[] = [];
    if (meta.genre) attrParts.push(`Genre: ${meta.genre}`);
    if (meta.mood) attrParts.push(`Mood: ${meta.mood}`);
    if (meta.tempo) attrParts.push(`Tempo: ${meta.tempo}`);
    if (meta.instruments) attrParts.push(`Instruments: ${meta.instruments}`);
    if (meta.structure) attrParts.push(`Structure: ${meta.structure}`);

    if (attrParts.length > 0) {
      parts.push(`[Style & Production Details]\n${attrParts.join('\n')}`);
    }

    // Lyrics
    if (track.lyrics && track.lyrics.trim()) {
      parts.push(`[Lyrics]\n${track.lyrics.trim()}`);
    }

    return parts.join('\n\n');
  }
}
