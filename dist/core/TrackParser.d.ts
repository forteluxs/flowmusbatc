import { ParsedTrack } from './types.js';
export declare class TrackParser {
    /**
     * Parses raw text content from album/track .txt files.
     * Can handle files with single track or multiple tracks separated by markdown headers or hr dividers.
     */
    static parseFile(rawContent: string, defaultFileName?: string): ParsedTrack[];
    private static splitTrackSections;
    private static parseSingleTrackSection;
    private static extractMetadata;
    private static extractLyrics;
}
