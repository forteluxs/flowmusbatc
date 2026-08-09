export class TrackParser {
    /**
     * Parses raw text content from album/track .txt files.
     * Can handle files with single track or multiple tracks separated by markdown headers or hr dividers.
     */
    static parseFile(rawContent, defaultFileName = 'Album') {
        if (!rawContent || rawContent.trim().length === 0) {
            return [];
        }
        // Determine album name from main header # Title or fallback to filename
        let albumName = defaultFileName.replace(/\.(txt|md)$/i, '').trim();
        const albumMatch = rawContent.match(/^#\s+(.+)$/m);
        if (albumMatch && albumMatch[1]) {
            albumName = albumMatch[1].replace(/\(FlowMusic\.app\)/i, '').replace(/\(Combined\)/i, '').trim();
        }
        // Split raw text into track sections
        // Splits on '---' or '## Track'
        const trackSections = TrackParser.splitTrackSections(rawContent);
        const parsedTracks = [];
        let trackCounter = 1;
        for (const section of trackSections) {
            const trimmed = section.trim();
            if (!trimmed)
                continue;
            // Skip pure header lines if split created a standalone album header section
            if (trimmed.startsWith('# ') && !trimmed.includes('## Track')) {
                continue;
            }
            const track = TrackParser.parseSingleTrackSection(trimmed, albumName, trackCounter);
            if (track) {
                parsedTracks.push(track);
                trackCounter++;
            }
        }
        return parsedTracks;
    }
    static splitTrackSections(rawContent) {
        // If the file contains explicit '---' dividers
        if (rawContent.includes('---')) {
            return rawContent.split(/\n\s*---\s*\n/);
        }
        // Otherwise split by '## Track' headers
        const lines = rawContent.split('\n');
        const sections = [];
        let currentSection = [];
        for (const line of lines) {
            if (line.match(/^##\s+Track\s+\d+/i) && currentSection.length > 0) {
                sections.push(currentSection.join('\n'));
                currentSection = [];
            }
            currentSection.push(line);
        }
        if (currentSection.length > 0) {
            sections.push(currentSection.join('\n'));
        }
        return sections;
    }
    static parseSingleTrackSection(sectionText, albumName, fallbackTrackNumber) {
        const lines = sectionText.split('\n');
        let trackNumber = fallbackTrackNumber;
        let title = `Track ${fallbackTrackNumber}`;
        let subtitle = '';
        // Extract Track Number and Header
        const trackHeaderMatch = sectionText.match(/^##\s+Track\s+(\d+)\s*(?:[—\-]\s*(.+))?$/m);
        if (trackHeaderMatch) {
            if (trackHeaderMatch[1]) {
                trackNumber = parseInt(trackHeaderMatch[1], 10);
            }
            if (trackHeaderMatch[2]) {
                subtitle = trackHeaderMatch[2].trim();
            }
        }
        // Extract Title Header ### Title
        const titleMatch = sectionText.match(/^###\s+(.+)$/m);
        if (titleMatch && titleMatch[1]) {
            title = titleMatch[1].trim();
        }
        else if (subtitle) {
            title = subtitle;
        }
        // Extract Metadata block (FlowMusic Prompt / Suno Prompt)
        const metadata = TrackParser.extractMetadata(sectionText);
        // Extract Lyrics (Everything between track header and prompt metadata)
        const lyrics = TrackParser.extractLyrics(lines);
        if (!lyrics && !title) {
            return null;
        }
        const id = `${albumName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-t${trackNumber}-${title.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
        return {
            id,
            albumName,
            trackNumber,
            title,
            subtitle,
            lyrics,
            metadata,
            rawContent: sectionText
        };
    }
    static extractMetadata(sectionText) {
        const metadata = {};
        // Find starting point of **FlowMusic Prompt:** or **Suno Prompt:**
        const promptBlockMatch = sectionText.match(/\*\*(?:FlowMusic|Suno)\s+Prompt:\*\*\s*([\s\S]*)$/i);
        if (!promptBlockMatch || !promptBlockMatch[1]) {
            return metadata;
        }
        const promptBlock = promptBlockMatch[1];
        const lines = promptBlock.split('\n');
        for (const line of lines) {
            const kvMatch = line.match(/^\s*([\w\s]+):\s*(.+)$/);
            if (kvMatch && kvMatch[1] && kvMatch[2]) {
                const key = kvMatch[1].trim().toLowerCase();
                const value = kvMatch[2].trim();
                if (key === 'genre')
                    metadata.genre = value;
                else if (key === 'mood')
                    metadata.mood = value;
                else if (key === 'tempo')
                    metadata.tempo = value;
                else if (key === 'instruments')
                    metadata.instruments = value;
                else if (key === 'structure')
                    metadata.structure = value;
                else {
                    if (!metadata.customFields)
                        metadata.customFields = {};
                    metadata.customFields[key] = value;
                }
            }
            else if (line.trim() && !line.includes('---')) {
                // If single line prompt (e.g. Suno prompt style)
                if (!metadata.sunoPrompt) {
                    metadata.sunoPrompt = line.trim();
                }
            }
        }
        return metadata;
    }
    static extractLyrics(lines) {
        const lyricLines = [];
        let isLyricsSection = false;
        for (const line of lines) {
            // Ignore main album headers
            if (line.match(/^#\s+/) || line.match(/^##\s+Track/) || line.match(/^###\s+/)) {
                isLyricsSection = true;
                continue;
            }
            // Stop at metadata block start
            if (line.match(/\*\*(?:FlowMusic|Suno)\s+Prompt:\*\*/i)) {
                break;
            }
            if (isLyricsSection) {
                lyricLines.push(line);
            }
        }
        return lyricLines.join('\n').trim();
    }
}
