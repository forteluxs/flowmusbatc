import fs from 'node:fs';
import path from 'node:path';
import { TrackParser } from '../core/TrackParser.js';
import { PromptBuilder } from '../core/PromptBuilder.js';
import { BatchQueue } from '../core/BatchQueue.js';
import { BatchEngine } from '../core/BatchEngine.js';
import { FlowMusicPlaywrightDriver } from '../drivers/FlowMusicPlaywrightDriver.js';
async function main() {
    const args = process.argv.slice(2);
    const isRunMode = args.includes('--run');
    const filteredArgs = args.filter((a) => a !== '--run');
    const targetPath = filteredArgs[0] || '/home/aaa/flowmusicba/uraklining/A Place to Remain_flow.txt';
    const outputDir = '/home/aaa/flowmusicba/output';
    console.log(`\n======================================================`);
    console.log(`🎵 FlowMusic Batch Song Generator CLI`);
    console.log(`Mode: ${isRunMode ? '🚀 AUTOMATED GENERATION (--run)' : '🔍 PARSER INSPECTION'}`);
    console.log(`Target File/Folder: ${targetPath}`);
    console.log(`Output Directory: ${outputDir}`);
    console.log(`======================================================\n`);
    if (!fs.existsSync(targetPath)) {
        console.error(`Error: Target path "${targetPath}" does not exist.`);
        process.exit(1);
    }
    const stat = fs.statSync(targetPath);
    const filesToParse = [];
    if (stat.isDirectory()) {
        const files = fs.readdirSync(targetPath);
        for (const file of files) {
            if (file.endsWith('.txt') || file.endsWith('.md')) {
                filesToParse.push(path.join(targetPath, file));
            }
        }
    }
    else {
        filesToParse.push(targetPath);
    }
    const allTracks = [];
    for (const filePath of filesToParse) {
        const filename = path.basename(filePath);
        const content = fs.readFileSync(filePath, 'utf-8');
        const tracks = TrackParser.parseFile(content, filename);
        allTracks.push(...tracks);
        console.log(`📁 File: ${filename} -> Parsed ${tracks.length} track(s):`);
        tracks.forEach((t) => {
            console.log(`   ├─ Track #${t.trackNumber}: "${t.title}" (${t.metadata.genre || 'Folk/Pop'})`);
        });
        console.log('');
    }
    console.log(`Total parsed tracks ready: ${allTracks.length}\n`);
    if (!isRunMode) {
        console.log(`--- Sample Compiled Prompt Preview (Track 1) ---`);
        if (allTracks.length > 0) {
            console.log(PromptBuilder.compilePrompt(allTracks[0]));
        }
        console.log(`-----------------------------------------------\n`);
        console.log(`💡 To execute automated batch generation directly from CLI & save MP3 files to:`);
        console.log(`   ${outputDir}`);
        console.log(`   Run the following command:\n`);
        console.log(`   npm run generate:cli "${targetPath}"\n`);
        return;
    }
    // --- AUTOMATED BATCH GENERATION VIA PLAYWRIGHT ---
    console.log(`🚀 Starting Playwright Driver for automated generation...\n`);
    const queue = new BatchQueue(allTracks);
    const driver = new FlowMusicPlaywrightDriver(outputDir);
    const engine = new BatchEngine(queue, driver, {
        delayBetweenTracksMs: 15000,
        maxRetries: 3
    });
    queue.subscribe((items) => {
        const generating = items.filter((i) => i.status === 'GENERATING').length;
        const success = items.filter((i) => i.status === 'SUCCESS').length;
        const failed = items.filter((i) => i.status === 'FAILED').length;
        console.log(`📊 Progress Status | Success: ${success} | Generating: ${generating} | Failed: ${failed} | Total: ${items.length}`);
    });
    await engine.start();
    console.log(`\n======================================================`);
    console.log(`🎉 Batch Generation Complete!`);
    console.log(`📁 Audio Files saved to: ${outputDir}`);
    console.log(`======================================================\n`);
}
main().catch((err) => {
    console.error('Unhandled CLI Error:', err);
    process.exit(1);
});
