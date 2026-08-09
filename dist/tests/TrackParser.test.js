import assert from 'node:assert';
import test from 'node:test';
import { TrackParser } from '../core/TrackParser.js';
test('TrackParser parses multi-track album file accurately', () => {
    const sampleContent = `# A Place to Remain (FlowMusic.app)

## Track 1 — Pembuka / Overture
### The Unfolding Road

[Verse 1]
Dust motes dancing in the afternoon sun
Through the window pane, where our days begun

[Chorus]
This unfolding road, where do we all go?

**FlowMusic Prompt:**
Genre: Indie Folk Pop
Mood: Nostalgic, Hopeful
Tempo: 90 BPM
Instruments: Acoustic guitar fingerpicking, piano
Structure: Verse 1, Chorus

---

## Track 2 — First Glimpse
### Childhood Echoes

[Verse 1]
Dust motes dancing in the slanted sunbeam

**FlowMusic Prompt:**
Genre: Acoustic Folk
Mood: Warm
Tempo: 85 BPM
`;
    const tracks = TrackParser.parseFile(sampleContent, 'A Place to Remain_flow.txt');
    assert.strictEqual(tracks.length, 2);
    // Track 1 checks
    assert.strictEqual(tracks[0].trackNumber, 1);
    assert.strictEqual(tracks[0].title, 'The Unfolding Road');
    assert.strictEqual(tracks[0].metadata.genre, 'Indie Folk Pop');
    assert.strictEqual(tracks[0].metadata.tempo, '90 BPM');
    assert.ok(tracks[0].lyrics.includes('Dust motes dancing'));
    // Track 2 checks
    assert.strictEqual(tracks[1].trackNumber, 2);
    assert.strictEqual(tracks[1].title, 'Childhood Echoes');
    assert.strictEqual(tracks[1].metadata.genre, 'Acoustic Folk');
});
