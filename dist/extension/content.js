// @ts-nocheck
/* FlowMusic Batch Generator Pro - Deep Shadow-DOM & Detailed Error Inspector Script */
(function () {
    // --- Version marker: bump in sync with manifest.json ---
    const FM_EXT_VERSION = '1.0.20';
    // --- Remote Log Forwarding (monitor server at 127.0.0.1:43123) ---
    function forwardLog(level, msg) {
        try {
            chrome.runtime.sendMessage({ type: 'FM_LOG', level, msg: String(msg) });
        }
        catch (e) { }
    }
    const _origLog = console.log.bind(console);
    const _origWarn = console.warn.bind(console);
    const _origError = console.error.bind(console);
    console.log = (...args) => { _origLog(...args); forwardLog('log', args.join(' ')); };
    console.warn = (...args) => { _origWarn(...args); forwardLog('warn', args.join(' ')); };
    console.error = (...args) => { _origError(...args); forwardLog('error', args.join(' ')); };
    window.addEventListener('error', (ev) => forwardLog('error', `[window.onerror] ${ev.message} @ ${ev.filename}:${ev.lineno}`));
    window.addEventListener('unhandledrejection', (ev) => forwardLog('error', `[unhandledrejection] ${ev.reason && ev.reason.message ? ev.reason.message : ev.reason}`));
    console.log(`[FlowMusic Batch Generator Pro v${FM_EXT_VERSION}] Deep Inspector Script loaded`);
    window.__fm_custom_input_selector = null;
    window.__fm_custom_btn_selector = null;
    // --- Recursive Shadow DOM Query Helper ---
    function queryDeepAll(selector, root = document) {
        const results = [];
        try {
            const elements = root.querySelectorAll(selector);
            results.push(...Array.from(elements));
        }
        catch (e) { }
        try {
            const allElements = root.querySelectorAll('*');
            for (const el of Array.from(allElements)) {
                if (el.shadowRoot) {
                    results.push(...queryDeepAll(selector, el.shadowRoot));
                }
            }
        }
        catch (e) { }
        return results;
    }
    // --- 1. TrackParser ---
    class TrackParser {
        static parseFile(rawContent, defaultFileName = 'Album') {
            if (!rawContent || rawContent.trim().length === 0)
                return [];
            let albumName = defaultFileName.replace(/\.(txt|md)$/i, '').trim();
            const albumMatch = rawContent.match(/^#\s+(.+)$/m);
            if (albumMatch && albumMatch[1]) {
                albumName = albumMatch[1].replace(/\(FlowMusic\.app\)/i, '').replace(/\(Combined\)/i, '').trim();
            }
            const trackSections = TrackParser.splitTrackSections(rawContent);
            const parsedTracks = [];
            let trackCounter = 1;
            for (const section of trackSections) {
                const trimmed = section.trim();
                if (!trimmed)
                    continue;
                if (trimmed.startsWith('# ') && !trimmed.includes('## Track'))
                    continue;
                const track = TrackParser.parseSingleTrackSection(trimmed, albumName, trackCounter);
                if (track) {
                    parsedTracks.push(track);
                    trackCounter++;
                }
            }
            return parsedTracks;
        }
        static splitTrackSections(rawContent) {
            if (rawContent.includes('---')) {
                return rawContent.split(/\n\s*---\s*\n/);
            }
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
            if (currentSection.length > 0)
                sections.push(currentSection.join('\n'));
            return sections;
        }
        static parseSingleTrackSection(sectionText, albumName, fallbackTrackNumber) {
            const lines = sectionText.split('\n');
            let trackNumber = fallbackTrackNumber;
            let title = `Track ${fallbackTrackNumber}`;
            let subtitle = '';
            const trackHeaderMatch = sectionText.match(/^##\s+Track\s+(\d+)\s*(?:[—\-]\s*(.+))?$/m);
            if (trackHeaderMatch) {
                if (trackHeaderMatch[1])
                    trackNumber = parseInt(trackHeaderMatch[1], 10);
                if (trackHeaderMatch[2])
                    subtitle = trackHeaderMatch[2].trim();
            }
            const titleMatch = sectionText.match(/^###\s+(.+)$/m);
            if (titleMatch && titleMatch[1]) {
                title = titleMatch[1].trim();
            }
            else if (subtitle) {
                title = subtitle;
            }
            const metadata = TrackParser.extractMetadata(sectionText);
            const lyrics = TrackParser.extractLyrics(lines);
            if (!lyrics && !title)
                return null;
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
            const promptBlockMatch = sectionText.match(/\*\*(?:FlowMusic|Suno)\s+Prompt:\*\*\s*([\s\S]*)$/i);
            if (!promptBlockMatch || !promptBlockMatch[1])
                return metadata;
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
                    if (!metadata.sunoPrompt)
                        metadata.sunoPrompt = line.trim();
                }
            }
            return metadata;
        }
        static extractLyrics(lines) {
            const lyricLines = [];
            let isLyricsSection = false;
            for (const line of lines) {
                if (line.match(/^#\s+/) || line.match(/^##\s+Track/) || line.match(/^###\s+/)) {
                    isLyricsSection = true;
                    continue;
                }
                if (line.match(/\*\*(?:FlowMusic|Suno)\s+Prompt:\*\*/i))
                    break;
                if (isLyricsSection) {
                    lyricLines.push(line);
                }
            }
            return lyricLines.join('\n').trim();
        }
    }
    // --- 2. PromptBuilder ---
    class PromptBuilder {
        static compilePrompt(track, config) {
            const meta = track.metadata;
            const parts = [];
            if (config?.customPromptPrefix && config.customPromptPrefix.trim()) {
                parts.push(config.customPromptPrefix.trim());
            }
            parts.push(`Title: "${track.title}"`);
            const attrParts = [];
            if (meta.genre)
                attrParts.push(`Genre: ${meta.genre}`);
            if (meta.mood)
                attrParts.push(`Mood: ${meta.mood}`);
            if (meta.tempo)
                attrParts.push(`Tempo: ${meta.tempo}`);
            if (meta.instruments)
                attrParts.push(`Instruments: ${meta.instruments}`);
            if (meta.structure)
                attrParts.push(`Structure: ${meta.structure}`);
            if (attrParts.length > 0) {
                parts.push(`[Style & Production Details]\n${attrParts.join('\n')}`);
            }
            if (track.lyrics && track.lyrics.trim()) {
                parts.push(`[Lyrics]\n${track.lyrics.trim()}`);
            }
            return parts.join('\n\n');
        }
    }
    // --- 3. BatchQueue ---
    class BatchQueue {
        constructor(initialTracks = []) {
            this.items = [];
            this.listeners = [];
            if (initialTracks.length > 0)
                this.addTracks(initialTracks);
        }
        subscribe(listener) {
            this.listeners.push(listener);
            return () => {
                this.listeners = this.listeners.filter((l) => l !== listener);
            };
        }
        notify() {
            const copy = this.getItems();
            this.listeners.forEach((listener) => listener(copy));
        }
        addTracks(tracks) {
            const existingKeys = new Set(this.items.map((i) => `${i.track.albumName}|${i.track.title}`.toLowerCase()));
            for (const track of tracks) {
                const key = `${track.albumName}|${track.title}`.toLowerCase();
                if (existingKeys.has(key)) {
                    console.warn(`[FlowMusic Batch] Skipping duplicate track: "${track.title}"`);
                    continue;
                }
                existingKeys.add(key);
                const item = {
                    id: track.id,
                    track,
                    status: 'IDLE',
                    progress: 0,
                    attempts: 0
                };
                this.items.push(item);
            }
            this.notify();
        }
        getItems() { return [...this.items]; }
        getItem(id) { return this.items.find((item) => item.id === id); }
        updateStatus(id, status, extra) {
            const item = this.items.find((i) => i.id === id);
            if (!item)
                return;
            item.status = status;
            if (status === 'GENERATING' && !item.startedAt) {
                item.startedAt = Date.now();
                item.attempts += 1;
            }
            if (status === 'SUCCESS' || status === 'FAILED' || status === 'SKIPPED') {
                item.completedAt = Date.now();
            }
            if (extra) {
                if (extra.progress !== undefined)
                    item.progress = extra.progress;
                if (extra.audioUrl !== undefined)
                    item.audioUrl = extra.audioUrl;
                if (extra.errorMessage !== undefined)
                    item.errorMessage = extra.errorMessage;
            }
            this.notify();
        }
        resetFailedOrSkipped() {
            for (const item of this.items) {
                if (item.status === 'FAILED' || item.status === 'SKIPPED') {
                    item.status = 'IDLE';
                    item.errorMessage = undefined;
                    item.progress = 0;
                }
            }
            this.notify();
        }
        resetAll() {
            for (const item of this.items) {
                item.status = 'IDLE';
                item.errorMessage = undefined;
                item.progress = 0;
                item.audioUrl = undefined;
            }
            this.notify();
        }
        getNextPending() {
            return this.items.find((item) => item.status === 'IDLE' || item.status === 'QUEUED');
        }
        clear() {
            this.items = [];
            this.notify();
        }
    }
    // --- 4. Deep FlowMusicDOMDriver ---
    class FlowMusicDOMDriver {
        constructor() {
            this.name = 'FlowMusicDOMDriver';
            this.seenAudioUrls = new Set();
            this.clickedSaveButtons = new Set();
            this.clickedSaveSelectors = new Set();
            this.networkClipUrls = new Set();
            // URLs of carousel/preview clips. These repeat across every track (e.g. the site
            // plays a demo sample right after Generate is clicked). We must never treat them
            // as completed songs. Learned lazily: any candidate that appears within ~10s of a
            // Generate click is assumed to be a preview.
            this.previewClipUrls = new Set();
            this.lastSubmitTime = 0;
            this.seedExistingAudioUrls();
            this.installNetworkProbe();
        }
        installNetworkProbe() {
            // Hook page-level fetch/XHR so we see clip URLs even if no <audio> element is
            // ever created in the DOM. FlowMusic.app's CSP rejects INLINE scripts, but it
            // explicitly whitelists chrome-extension:// origins — so we load probe.js as an
            // external script (declared in web_accessible_resources) instead.
            try {
                if (window.__fm_network_probe_injected)
                    return;
                window.__fm_network_probe_injected = true;
                const script = document.createElement('script');
                script.src = chrome.runtime.getURL('dist/extension/probe.js');
                script.onload = () => console.log('[FlowMusicDOMDriver] Network probe script loaded (external, CSP-safe)');
                script.onerror = (e) => console.log('[FlowMusicDOMDriver] Network probe script failed to load:', e);
                (document.documentElement || document.body).appendChild(script);
                window.addEventListener('message', (ev) => {
                    if (ev.data && ev.data.type === 'FM_NETWORK_CLIP' && ev.data.url) {
                        this.networkClipUrls.add(ev.data.url);
                    }
                });
            }
            catch (e) {
                console.log('[Network probe install failed (falling back to DOM-only detection):]', e);
            }
        }
        seedExistingAudioUrls() {
            // Pre-mark any audio/download links already present on the page so the
            // batch does NOT treat old songs (from previous runs) as newly generated.
            try {
                const audioEls = queryDeepAll('audio, audio source, a[download], a[href*=".mp3"], a[href*=".wav"]');
                for (const el of Array.from(audioEls)) {
                    if (el.closest('#fm-batch-panel'))
                        continue;
                    let src = '';
                    if (el instanceof HTMLAudioElement)
                        src = el.src;
                    else if (el instanceof HTMLSourceElement)
                        src = el.src;
                    else if (el instanceof HTMLAnchorElement)
                        src = el.href;
                    if (src && (src.startsWith('http') || src.startsWith('blob:'))) {
                        this.seenAudioUrls.add(src);
                    }
                }
                console.log(`[FlowMusicDOMDriver] Seeded ${this.seenAudioUrls.size} existing audio URL(s) as seen (won't be re-detected).`);
            }
            catch (e) { }
        }
        async initialize() { return true; }
        async findPromptInputWithRetry(timeoutMs = 5000) {
            const startTime = Date.now();
            while (Date.now() - startTime < timeoutMs) {
                const el = this.findPromptInput();
                if (el)
                    return el;
                await this.sleep(500);
            }
            return null;
        }
        findPromptInput() {
            // 0. User custom picked selector
            if (window.__fm_custom_input_selector) {
                try {
                    const el = document.querySelector(window.__fm_custom_input_selector);
                    if (el)
                        return el;
                }
                catch (e) { }
            }
            // 1. Currently focused active element
            if (document.activeElement && !document.activeElement.closest('#fm-batch-panel') && !document.activeElement.closest('#fm-batch-toggle-btn')) {
                const tag = document.activeElement.tagName.toLowerCase();
                if (tag === 'textarea' || tag === 'input' || document.activeElement.isContentEditable || document.activeElement.getAttribute('contenteditable') === 'true') {
                    return document.activeElement;
                }
            }
            // 2. Search Textareas (including inside Shadow DOM)
            const textareas = queryDeepAll('textarea').filter((ta) => !ta.closest('#fm-batch-panel'));
            if (textareas.length > 0)
                return textareas[0];
            // 3. Search Contenteditables
            const editables = queryDeepAll('[contenteditable="true"], [contenteditable], [role="textbox"]').filter((ed) => !ed.closest('#fm-batch-panel'));
            if (editables.length > 0)
                return editables[0];
            // 4. Search inputs
            const inputs = queryDeepAll('input[type="text"], [placeholder]').filter((inp) => !inp.closest('#fm-batch-panel') && !inp.closest('#fm-batch-toggle-btn'));
            if (inputs.length > 0)
                return inputs[0];
            return null;
        }
        findGenerateButton(inputEl) {
            if (window.__fm_custom_btn_selector) {
                try {
                    const el = document.querySelector(window.__fm_custom_btn_selector);
                    if (el)
                        return el;
                }
                catch (e) { }
            }
            if (inputEl) {
                const container = inputEl.closest('form') || inputEl.parentElement?.parentElement || inputEl.parentElement;
                if (container) {
                    const btns = Array.from(container.querySelectorAll('button, [role="button"]')).filter((b) => !b.closest('#fm-batch-panel'));
                    if (btns.length > 0)
                        return btns[btns.length - 1];
                }
            }
            const allBtns = queryDeepAll('button, [role="button"]').filter((b) => !b.closest('#fm-batch-panel') && !b.closest('#fm-batch-toggle-btn'));
            for (const btn of allBtns) {
                const txt = (btn.innerText || btn.getAttribute('aria-label') || '').toLowerCase();
                if (txt.includes('generate') || txt.includes('create') || txt.includes('send') || txt.includes('run') || btn.querySelector('svg')) {
                    return btn;
                }
            }
            return allBtns.length > 0 ? allBtns[0] : null;
        }
        setReactInputValue(el, value) {
            el.focus();
            el.click();
            el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
            el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
            el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            if (el.isContentEditable || el.getAttribute('contenteditable') === 'true') {
                el.innerText = '';
                document.execCommand('insertText', false, value);
                el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
            }
            else {
                const prototype = Object.getPrototypeOf(el);
                const valueSetter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set ||
                    Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set ||
                    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
                if (valueSetter) {
                    valueSetter.call(el, value);
                }
                else {
                    el.value = value;
                }
                el.dispatchEvent(new Event('input', { bubbles: true }));
                el.dispatchEvent(new Event('change', { bubbles: true }));
            }
        }
        async submitTrackPrompt(track, compiledPrompt, isDryRun = false) {
            if (isDryRun) {
                console.log(`[DRY RUN] Simulating prompt submission for "${track.title}"...`);
                await this.sleep(1000);
                return { success: true };
            }
            try {
                const inputEl = await this.findPromptInputWithRetry(5000);
                if (!inputEl) {
                    return {
                        success: false,
                        errorMessage: 'Prompt input box not found on DOM. Click "🎯 Pick Input Box" in Settings to lock it.'
                    };
                }
                console.log('[FlowMusicDOMDriver] Filling input for:', track.title);
                this.setReactInputValue(inputEl, compiledPrompt);
                this.lastSubmitTime = Date.now();
                try {
                    await navigator.clipboard.writeText(compiledPrompt);
                    console.log('[FlowMusicDOMDriver] Prompt copied to clipboard');
                }
                catch (e) { }
                await this.sleep(1000);
                const btnEl = this.findGenerateButton(inputEl);
                if (btnEl) {
                    console.log('[FlowMusicDOMDriver] Triggering click on Generate button');
                    btnEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
                    btnEl.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
                    btnEl.click();
                }
                console.log('[FlowMusicDOMDriver] Dispatching Enter key event on input element');
                inputEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
                inputEl.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
                return { success: true };
            }
            catch (err) {
                return { success: false, errorMessage: err.message || 'Unknown DOM submission error' };
            }
        }
        async waitForCompletion(timeoutMs = 180000, isDryRun = false, abortCtl = null) {
            if (isDryRun) {
                console.log(`[DRY RUN] Simulating AI song generation (3s)...`);
                await this.sleep(3000);
                return { success: true, audioUrl: null };
            }
            const startTime = Date.now();
            const candidates = [];
            while (Date.now() - startTime < timeoutMs) {
                if (abortCtl && (abortCtl.paused || abortCtl.stopped)) {
                    console.log('[FlowMusicDOMDriver] waitForCompletion interrupted by user (pause/stop)');
                    return { success: false, audioUrl: null, interrupted: true };
                }
                // 0. Check if AI Producer returned a system issue/rate-limit chat response
                if (Date.now() - startTime > 5000) {
                    const producerErr = this.checkForProducerError();
                    if (producerErr) {
                        console.log(`[FlowMusicDOMDriver] Producer AI error detected: "${producerErr.slice(0, 100)}..."`);
                        return { success: false, audioUrl: null, isSystemIssue: true, systemErrorMessage: producerErr };
                    }
                }
                // 1. Collect new audio URLs that appear (candidates)
                const audioEls = queryDeepAll('audio, audio source, a[download], a[href*=".mp3"], a[href*=".wav"]');
                for (const el of Array.from(audioEls)) {
                    if (el.closest('#fm-batch-panel'))
                        continue;
                    let src = '';
                    if (el instanceof HTMLAudioElement)
                        src = el.src;
                    else if (el instanceof HTMLSourceElement)
                        src = el.src;
                    else if (el instanceof HTMLAnchorElement)
                        src = el.href;
                    if (!src || !(src.startsWith('http') || src.startsWith('blob:')))
                        continue;
                    if (this.seenAudioUrls.has(src))
                        continue;
                    if (!candidates.some((c) => c.url === src)) {
                        const isPreview = this.isLikelyPreview(src);
                        if (isPreview)
                            this.previewClipUrls.add(src);
                        candidates.push({ url: src, firstSeen: Date.now(), source: 'dom', preview: isPreview });
                        console.log(`[FlowMusicDOMDriver] Candidate audio appeared (dom)${isPreview ? ' [PREVIEW]' : ''}: ${src.slice(0, 90)}`);
                    }
                }
                // 1b. Also treat clip URLs seen in page network traffic as candidates.
                for (const url of Array.from(this.networkClipUrls)) {
                    if (this.seenAudioUrls.has(url))
                        continue;
                    if (!candidates.some((c) => c.url === url)) {
                        const isPreview = this.isLikelyPreview(url);
                        if (isPreview)
                            this.previewClipUrls.add(url);
                        candidates.push({ url, firstSeen: Date.now(), source: 'network', preview: isPreview });
                        console.log(`[FlowMusicDOMDriver] Candidate audio appeared (network)${isPreview ? ' [PREVIEW]' : ''}: ${url.slice(0, 90)}`);
                    }
                }
                // 2. A generated song is COMPLETE when its Save button shows up on the card.
                //    Iterate NEWEST candidate first: the real song clip always appears AFTER
                //    the ~1s preview carousel clips, so the newest matching candidate wins.
                const sortedCandidates = [...candidates].sort((a, b) => b.firstSeen - a.firstSeen);
                for (const candidate of sortedCandidates) {
                    // NEVER complete on preview clips (they repeat every track).
                    if (candidate.preview) {
                        this.discardCandidate(candidate, candidates);
                        continue;
                    }
                    const ageMs = Date.now() - candidate.firstSeen;
                    const saveBtn = this.findSaveButtonNear(candidate.url, ageMs);
                    if (saveBtn) {
                        console.log(`[FlowMusicDOMDriver] Song complete (Save button found): ${candidate.url.slice(0, 90)}`);
                        this.seenAudioUrls.add(candidate.url);
                        return { success: true, audioUrl: candidate.url };
                    }
                    // Fallback: If candidate audio has been present for >= 15s (and not a preview clip), accept it as complete song
                    if (ageMs >= 15000) {
                        console.log(`[FlowMusicDOMDriver] Song complete (Accepted candidate after 15s): ${candidate.url.slice(0, 90)}`);
                        this.seenAudioUrls.add(candidate.url);
                        return { success: true, audioUrl: candidate.url };
                    }
                    // Discard candidates that linger too long without completing
                    if (Date.now() - candidate.firstSeen > 90000) {
                        console.log(`[FlowMusicDOMDriver] Discarding stale candidate: ${candidate.url.slice(0, 60)}`);
                        this.discardCandidate(candidate, candidates);
                    }
                }
                // Remove discarded candidates
                for (let i = candidates.length - 1; i >= 0; i--) {
                    if (this.seenAudioUrls.has(candidates[i].url))
                        candidates.splice(i, 1);
                }
                await this.sleep(3000);
            }
            return { success: false, audioUrl: null };
        }
        checkForProducerError() {
            try {
                const textElements = queryDeepAll('p, div, span').filter(el => !el.closest('#fm-batch-panel') && !el.closest('#fm-batch-toggle-btn'));
                for (const el of Array.from(textElements)) {
                    const txt = (el.innerText || '').toLowerCase();
                    if (txt.includes('technical issue with song creation') ||
                        txt.includes('system issue with creating new songs') ||
                        txt.includes('song generator service is temporarily offline') ||
                        txt.includes('song generator takes a breather') ||
                        txt.includes('taking a quick breather') ||
                        txt.includes('while we wait for song generation to reset') ||
                        txt.includes('direct audio generation is taking a quick breather')) {
                        return (el.innerText || '').trim();
                    }
                }
            }
            catch (e) { }
            return null;
        }
        isLikelyPreview(url) {
            if (this.previewClipUrls.has(url))
                return true;
            // A clip that appeared within ~10 seconds of a Generate click is a preview/demo
            // carousel clip — the real generated song takes 30-120s to render.
            if (this.lastSubmitTime > 0 && Date.now() - this.lastSubmitTime < 10000)
                return true;
            return false;
        }
        discardCandidate(candidate, candidates) {
            this.seenAudioUrls.add(candidate.url);
            const idx = candidates.indexOf(candidate);
            if (idx >= 0)
                candidates.splice(idx, 1);
            if (candidate.preview) {
                console.log(`[FlowMusicDOMDriver] Discarded preview candidate (never completes): ${candidate.url.slice(0, 60)}`);
            }
        }
        findSaveButtonNear(audioUrl, minAgeMs = 0) {
            const matchEls = queryDeepAll('audio, audio source, a[href*=".mp3"], a[href*=".wav"], a[download]').filter((el) => {
                if (el.closest('#fm-batch-panel'))
                    return false;
                let src = '';
                if (el instanceof HTMLAudioElement)
                    src = el.src;
                else if (el instanceof HTMLSourceElement)
                    src = el.src;
                else if (el instanceof HTMLAnchorElement)
                    src = el.href;
                if (!src)
                    return false;
                if (src === audioUrl)
                    return true;
                if (audioUrl.startsWith('blob:') && src.startsWith('blob:'))
                    return true;
                return false;
            });
            for (const a of matchEls) {
                let node = a;
                while (node && node !== document.body) {
                    const buttons = node.querySelectorAll
                        ? Array.from(node.querySelectorAll('button, [role="button"]')).filter((b) => !b.closest('#fm-batch-panel'))
                        : [];
                    // 1. Explicit Save-labeled buttons
                    for (const btn of buttons) {
                        const label = ((btn.getAttribute('aria-label') || '') + ' ' + (btn.getAttribute('title') || '') + ' ' + (btn.innerText || '')).toLowerCase();
                        if (label.includes('to my flows'))
                            continue;
                        if (label.includes('save') || label.includes('bookmark')) {
                            return btn;
                        }
                    }
                    // 2. Icon-only buttons sitting right next to a Dislike button
                    //    (flowmusic card row: Save | Dislike | Remix | Detail | Download)
                    const dislikeBtn = buttons.find((b) => {
                        const label = ((b.getAttribute('aria-label') || '') + ' ' + (b.innerText || '')).toLowerCase();
                        return label.includes('dislike') || label.includes('thumb down') || label.includes('not interested');
                    });
                    if (dislikeBtn) {
                        const row = dislikeBtn.parentElement;
                        if (row) {
                            const rowBtns = Array.from(row.querySelectorAll('button')).filter((b) => !b.closest('#fm-batch-panel'));
                            const idx = rowBtns.indexOf(dislikeBtn);
                            if (idx > 0) {
                                return rowBtns[idx - 1];
                            }
                        }
                    }
                    // 3. Small icon-only buttons (svg, no text) inside the card
                    const iconBtns = buttons.filter((b) => {
                        const r = b.getBoundingClientRect();
                        if (r.width === 0 || r.height === 0)
                            return false;
                        const txt = (b.innerText || '').trim();
                        return !txt && b.querySelector('svg') && r.width <= 48 && r.height <= 48;
                    });
                    if (iconBtns.length > 0) {
                        return iconBtns[0];
                    }
                    node = node.parentElement;
                }
            }
            // 4. Page-wide fallback: song card action rows are clusters of small icon-only
            //    buttons in the CHAT area. MUST be anchored by a "Dislike" button so we never
            //    pick rows from the top toolbar or sidebar.
            //    Only applied to candidates that have lingered (>= 20s) so 1s previews don't
            //    falsely complete.
            if (minAgeMs < 20000)
                return null;
            try {
                const smallBtns = queryDeepAll('button, [role="button"]').filter((b) => {
                    if (b.closest('#fm-batch-panel') || b.closest('#fm-batch-toggle-btn'))
                        return false;
                    const r = b.getBoundingClientRect();
                    if (r.width === 0 || r.height === 0 || r.width > 48 || r.height > 48)
                        return false;
                    // Exclude sidebar nav icons (left edge) AND the top toolbar (y < 120) —
                    // the compose panel toggle / toolbar sits at the very top of the viewport.
                    if (r.left < 250 || r.top < 120)
                        return false;
                    return !(b.innerText || '').trim() && b.querySelector('svg');
                });
                // Group by nearest common row (same y-center, within 8px)
                const rows = new Map();
                for (const b of smallBtns) {
                    const r = b.getBoundingClientRect();
                    const y = Math.round(r.top + r.height / 2);
                    let placed = false;
                    for (const [key, list] of rows) {
                        if (Math.abs(parseFloat(key) - y) <= 8) {
                            list.push(b);
                            placed = true;
                            break;
                        }
                    }
                    if (!placed) {
                        rows.set(String(y), [b]);
                    }
                }
                for (const [y, list] of rows) {
                    if (list.length < 2)
                        continue;
                    // Sort left-to-right
                    list.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
                    // Prefer rows where one button is the Dislike (thumb-down) — Save sits left of it.
                    const dislikeIdx = list.findIndex((b) => {
                        const label = ((b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '')).toLowerCase();
                        return label.includes('dislike') || label.includes('thumb down') || label.includes('not interested') || label.includes('vote down');
                    });
                    const save = dislikeIdx > 0 && dislikeIdx - 1 < list.length ? list[dislikeIdx - 1] : list[0];
                    if (save) {
                        console.log(`[FlowMusicDOMDriver] Save candidate via action-row scan (row y=${y}, ${list.length} buttons, dislikeIdx=${dislikeIdx}): ${save.getAttribute('aria-label') || save.className}`);
                        return save;
                    }
                }
            }
            catch (e) { }
            return null;
        }
        async extractNewAudioUrl() {
            const audioEls = queryDeepAll('audio, audio source, a[download], a[href*=".mp3"], a[href*=".wav"]');
            for (const el of Array.from(audioEls)) {
                if (el.closest('#fm-batch-panel'))
                    continue;
                let src = '';
                if (el instanceof HTMLAudioElement)
                    src = el.src;
                else if (el instanceof HTMLSourceElement)
                    src = el.src;
                else if (el instanceof HTMLAnchorElement)
                    src = el.href;
                if (src && (src.startsWith('http') || src.startsWith('blob:')) && !this.seenAudioUrls.has(src)) {
                    this.seenAudioUrls.add(src);
                    return src;
                }
            }
            return null;
        }
        async extractAudioUrl(isDryRun = false) {
            if (isDryRun) {
                return `https://example.com/simulated_${Date.now()}.mp3`;
            }
            const audioEls = queryDeepAll('audio, audio source, a[download], a[href*=".mp3"], a[href*=".wav"]');
            for (const el of Array.from(audioEls)) {
                if (el.closest('#fm-batch-panel'))
                    continue;
                let src = '';
                if (el instanceof HTMLAudioElement)
                    src = el.src;
                else if (el instanceof HTMLSourceElement)
                    src = el.src;
                else if (el instanceof HTMLAnchorElement)
                    src = el.href;
                if (src && (src.startsWith('http') || src.startsWith('blob:'))) {
                    return src;
                }
            }
            return null;
        }
        async clickSaveButtonForSong(audioUrl) {
            // 1. User-locked custom save selector
            if (window.__fm_custom_save_selector) {
                try {
                    const btn = document.querySelector(window.__fm_custom_save_selector);
                    if (btn && !this.clickedSaveSelectors.has(window.__fm_custom_save_selector)) {
                        this.clickedSaveSelectors.add(window.__fm_custom_save_selector);
                        btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
                        btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
                        btn.click();
                        console.log('[FlowMusicDOMDriver] Clicked custom Save button:', window.__fm_custom_save_selector);
                        return true;
                    }
                }
                catch (e) { }
            }
            // 2. Find the element matching the new song (anchor href or audio src), then climb to its card and click Save
            //    Pass a large minAgeMs so the page-wide action-row scan (rule 4) also runs here.
            const btn = this.findSaveButtonNear(audioUrl, 999999);
            if (btn && !this.clickedSaveButtons.has(btn)) {
                this.clickedSaveButtons.add(btn);
                btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
                btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
                btn.click();
                console.log('[FlowMusicDOMDriver] Auto-clicked Save button near new song:', btn.getAttribute('aria-label') || btn.innerText);
                return true;
            }
            // 3. Fallback: click the LAST visible Save button that hasn't been clicked yet
            const allBtns = queryDeepAll('button, [role="button"]').filter((b) => !b.closest('#fm-batch-panel') && !b.closest('#fm-batch-toggle-btn'));
            const saveBtns = allBtns.filter((b) => {
                const label = ((b.getAttribute('aria-label') || '') + ' ' + (b.innerText || '')).toLowerCase();
                return /save/.test(label) && !this.clickedSaveButtons.has(b);
            });
            for (let i = saveBtns.length - 1; i >= 0; i--) {
                const btn = saveBtns[i];
                const r = btn.getBoundingClientRect();
                if (r.width === 0 || r.height === 0)
                    continue;
                const text = (btn.innerText || '').toLowerCase();
                // Avoid clicking "Save flow starter" cards on the landing page
                if (text.includes('to my flows'))
                    continue;
                this.clickedSaveButtons.add(btn);
                btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
                btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
                btn.click();
                console.log('[FlowMusicDOMDriver] Auto-clicked fallback Save button:', btn.getAttribute('aria-label') || btn.innerText);
                return true;
            }
            return false;
        }
        async clickDownloadMenuForSong() {
            // Open the site's Download menu (vaul bottom-sheet drawer) for the completed song.
            // The Download button appears on the song card AFTER Save is clicked, next to
            // Remix/Detail. Strategy:
            //  1. User-locked download selector (🎯 Pick Download Button)
            //  2. Any button with aria-label/title/text containing "download"
            //  3. The right-most small icon button in the song card action row
            if (window.__fm_custom_download_selector) {
                try {
                    const btn = document.querySelector(window.__fm_custom_download_selector);
                    if (btn) {
                        btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
                        btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
                        btn.click();
                        console.log('[FlowMusicDOMDriver] Clicked custom Download button:', window.__fm_custom_download_selector);
                        return true;
                    }
                }
                catch (e) { }
            }
            const allBtns = queryDeepAll('button, [role="button"]').filter((b) => !b.closest('#fm-batch-panel') && !b.closest('#fm-batch-toggle-btn'));
            for (const btn of allBtns) {
                const label = ((btn.getAttribute('aria-label') || '') + ' ' + (btn.getAttribute('title') || '') + ' ' + (btn.innerText || '')).toLowerCase();
                if (label.includes('download') && !label.includes('all songs') && !label.includes('download all')) {
                    // The "Download video ..." action opens a video-template dialog, NOT the
                    // mp3/wav menu. Only accept audio download actions.
                    if (label.includes('video'))
                        continue;
                    btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
                    btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
                    btn.click();
                    console.log('[FlowMusicDOMDriver] Clicked Download button (label match):', btn.getAttribute('aria-label') || btn.innerText);
                    return true;
                }
            }
            // Last resort: right-most small icon-only button in the chat area (Download sits at the row end)
            const smallBtns = allBtns.filter((b) => {
                const r = b.getBoundingClientRect();
                if (r.width === 0 || r.height === 0 || r.width > 48 || r.height > 48 || r.left < 250 || r.top < 120)
                    return false;
                return !(b.innerText || '').trim() && b.querySelector('svg');
            });
            if (smallBtns.length > 0) {
                const rightMost = smallBtns.sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0];
                rightMost.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
                rightMost.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
                rightMost.click();
                console.log('[FlowMusicDOMDriver] Clicked right-most icon button as Download:', rightMost.getAttribute('aria-label') || rightMost.className);
                return true;
            }
            return false;
        }
        async clickDownloadOption(label) {
            // In the open vaul drawer, click the menu item whose text matches `label` (e.g. "MP3").
            // Structure (from user's F12): drawer dialog #radix-... > div:nth-child(6) > div > div.overflow-hidden > div.line-clamp-2[text]
            try {
                const tryIn = (root) => {
                    const nodes = Array.from(root.querySelectorAll('.line-clamp-2, button, a, [role="menuitem"], [role="option"]'));
                    for (const node of nodes) {
                        const text = (node.innerText || node.textContent || '').trim().toUpperCase();
                        if (text === label || text.startsWith(label)) {
                            const clickable = node.closest('button, a, [role="menuitem"], [role="option"]') || (node.parentElement && node.parentElement.closest('[class*="cursor-pointer"]')) || node;
                            clickable.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
                            clickable.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
                            clickable.click();
                            console.log(`[FlowMusicDOMDriver] Clicked "${label}" in download drawer (${clickable.tagName})`);
                            return true;
                        }
                    }
                    return false;
                };
                if (window.__fm_draw_root && tryIn(window.__fm_draw_root)) {
                    return true;
                }
                const candidates = queryDeepAll('[role="dialog"], [data-vaul-drawer], [data-radix-popper-content-wrapper]').filter((d) => {
                    const r = d.getBoundingClientRect();
                    return r.width > 0 && r.height > 0;
                });
                if (candidates.length === 0) {
                    console.log(`[FlowMusicDOMDriver] No open drawer found while looking for "${label}"`);
                    return false;
                }
                const root = candidates[candidates.length - 1];
                const nodes = Array.from(root.querySelectorAll('.line-clamp-2, button, a, [role="menuitem"], [role="option"]'));
                for (const node of nodes) {
                    const text = (node.innerText || node.textContent || '').trim().toUpperCase();
                    if (text === label || text.startsWith(label)) {
                        const clickable = node.closest('button, a, [role="menuitem"], [role="option"]') || node;
                        clickable.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
                        clickable.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
                        clickable.click();
                        console.log(`[FlowMusicDOMDriver] Clicked "${label}" in download drawer (${clickable.tagName})`);
                        return true;
                    }
                }
                console.log(`[FlowMusicDOMDriver] "${label}" not found in drawer; dump: ${root.outerHTML.slice(0, 1200)}`);
            }
            catch (e) {
                console.log('[FlowMusicDOMDriver] clickDownloadOption error:', e);
            }
            return false;
        }
        async triggerAutoDownload(track, audioUrl, isDryRun = false, abortCtl = null) {
            const safeTitle = `${track.albumName.replace(/[^a-zA-Z0-9_\-]/g, '_')}_Track_${track.trackNumber}_${track.title.replace(/[^a-zA-Z0-9_\-]/g, '_')}.mp3`;
            if (isDryRun) {
                console.log(`[DRY RUN] Simulated MP3 download for: ${safeTitle}`);
                return;
            }
            console.log(`[FlowMusicDOMDriver] Auto-downloading track "${track.title}" from: ${audioUrl}`);
            console.log(`[FlowMusicDOMDriver] chrome.downloads available: ${typeof chrome !== 'undefined' && !!(chrome.downloads && chrome.downloads.download)}`);
            const uuidMatch = audioUrl.match(/clips\/([0-9a-f-]+)/i);
            const uuid = uuidMatch ? uuidMatch[1] : null;
            // Candidate URLs, most reliable first:
            // 1. chrome.downloads API (native browser download manager — no CORS/cookie issues,
            //    handles HTTP/2 retries/behind-Chrome-downloader). Requires "downloads" permission.
            // 2. Site API endpoint (works with user session).
            // 3. Direct clip URL fetch (requires host_permission for the storage domain).
            const urls = [];
            if (uuid) {
                urls.push(`https://www.flowmusic.app/__api/download/audio/${uuid}?format=mp3`);
                urls.push(`https://www.flowmusic.app/__api/download/audio/${uuid}?format=wav`);
            }
            urls.push(audioUrl);
            // Try native browser download first (most robust against ERR_HTTP2_PING_FAILED / CORS).
            if (typeof chrome !== 'undefined' && chrome.downloads && chrome.downloads.download) {
                for (const url of urls) {
                    try {
                        const id = await new Promise((resolve, reject) => {
                            chrome.downloads.download({ url, filename: safeTitle, conflictAction: 'uniquify' }, (downloadId) => {
                                if (chrome.runtime.lastError)
                                    reject(new Error(chrome.runtime.lastError.message));
                                else
                                    resolve(downloadId);
                            });
                        });
                        console.log(`[FlowMusicDOMDriver] chrome.downloads OK (id=${id}) via ${url.split('/')[2]}`);
                        return;
                    }
                    catch (e) {
                        console.log(`[FlowMusicDOMDriver] chrome.downloads failed (${url.split('/')[2]}): ${e.message || e}`);
                    }
                }
            }
            // Fallback: fetch → blob (same-origin API or CORS-permitted clip, with retries).
            for (const src of urls) {
                for (let attempt = 1; attempt <= 3; attempt++) {
                    try {
                        const resp = await fetch(src, { credentials: 'include' });
                        if (!resp.ok)
                            throw new Error(`HTTP ${resp.status}`);
                        const blob = await resp.blob();
                        if (!blob || blob.size < 1000)
                            throw new Error('Empty/too-small response');
                        const blobUrl = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = blobUrl;
                        a.download = safeTitle;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
                        console.log(`[FlowMusicDOMDriver] Download OK via fetch ${src.split('/')[2]} (${blob.size} bytes)`);
                        return;
                    }
                    catch (e) {
                        if (abortCtl && (abortCtl.paused || abortCtl.stopped)) {
                            console.log('[FlowMusicDOMDriver] Download aborted by user');
                            return;
                        }
                        console.log(`[FlowMusicDOMDriver] Download attempt ${attempt}/3 failed (${src.split('/')[2]}): ${e.message || e}`);
                        await this.sleep(4000);
                    }
                }
            }
            // Final fallback: native anchor navigation (browser download manager handles it)
            try {
                const a = document.createElement('a');
                a.href = audioUrl;
                a.download = safeTitle;
                a.target = '_blank';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                console.log('[FlowMusicDOMDriver] Download fallback: opened clip URL in new tab');
            }
            catch (e) { }
        }
        sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
        getUniqueSelector(el) {
            if (!el || el.nodeType !== Node.ELEMENT_NODE)
                return null;
            if (el.id)
                return `#${el.id}`;
            if (el.tagName === 'HTML' || el.tagName === 'BODY')
                return null;
            // If the element lives inside a Radix drawer/popup (which has a stable id),
            // build the path anchored from that id so it stays unique per-drawer.
            const drawRoot = el.closest('[id^="radix-"], [data-vaul-drawer], [role="dialog"], [data-radix-popper-content-wrapper]');
            if (drawRoot && drawRoot.id) {
                const rel = [{ tag: `#${drawRoot.id}` }];
                let node = el;
                while (node && node !== drawRoot && node.nodeType === Node.ELEMENT_NODE) {
                    let sel = node.nodeName.toLowerCase();
                    if (node.className && typeof node.className === 'string') {
                        const classes = node.className.trim().split(/\s+/).filter(c => c && !c.startsWith('fm-')).join('.');
                        if (classes)
                            sel += `.${classes}`;
                    }
                    const parent = node.parentElement;
                    if (parent) {
                        const idx = Array.prototype.indexOf.call(parent.children, node) + 1;
                        sel += `:nth-child(${idx})`;
                    }
                    rel.unshift({ tag: sel });
                    if (!parent || parent === drawRoot)
                        break;
                    node = parent;
                }
                const full = rel.map(r => r.tag).join(' > ');
                try {
                    if (document.querySelectorAll(full).length === 1)
                        return full;
                }
                catch (e) { }
                return null;
            }
            const parts = [];
            let node = el;
            while (node && node.nodeType === Node.ELEMENT_NODE && node.tagName !== 'HTML' && node.tagName !== 'BODY') {
                let sel = node.nodeName.toLowerCase();
                if (node.id) {
                    parts.unshift(`#${node.id}`);
                    break;
                }
                if (node.className && typeof node.className === 'string') {
                    const classes = node.className.trim().split(/\s+/).filter(c => c && !c.startsWith('fm-')).join('.');
                    if (classes)
                        sel += `.${classes}`;
                }
                const parent = node.parentElement;
                if (parent) {
                    const idx = Array.prototype.indexOf.call(parent.children, node) + 1;
                    sel += `:nth-child(${idx})`;
                }
                parts.unshift(sel);
                node = parent;
            }
            const full = parts.join(' > ');
            try {
                if (document.querySelectorAll(full).length !== 1)
                    return null;
            }
            catch (e) {
                return null;
            }
            return full;
        }
        snapDrawer(root) {
            const lines = [];
            const walk = (el, depth) => {
                for (const n of el.children) {
                    const tag = n.tagName ? n.tagName.toLowerCase() : '';
                    const cls = n.className && typeof n.className === 'string' ? n.className.trim().split(/\s+/).filter(Boolean).sort().slice(0, 8).join('.') : '';
                    const txt = (n.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
                    const r = n.getBoundingClientRect();
                    const aria = n.getAttribute && n.getAttribute('aria-label');
                    const marker = txt && txt.length < 8 && (txt === 'WAV' || txt === 'MP3' || txt === 'MP 3') ? ' <== CANDIDATE' : '';
                    lines.push(`${'  '.repeat(depth)}${tag}${cls ? '.' + cls : ''}${aria ? `[aria="${aria}"]` : ''}[${Math.round(r.width)}x${Math.round(r.height)}] "${txt}"${marker}`);
                    walk(n, depth + 1);
                }
            };
            walk(root, 0);
            const out = lines.slice(0, 120).join('\n');
            return out || root.outerHTML.slice(0, 1500);
        }
        findDrawerItemSelector(root, label) {
            const nodes = Array.from(root.querySelectorAll('.line-clamp-2, button, a, [role="menuitem"], [role="option"]'));
            for (const node of nodes) {
                const text = (node.innerText || node.textContent || '').trim();
                if (text.toUpperCase() === label.toUpperCase()) {
                    const clickable = node.closest('button, a, [role="menuitem"], [role="option"]') || node.closest('[class*="cursor-pointer"]') || node;
                    let itemEl = clickable;
                    while (itemEl && itemEl.parentElement && itemEl.parentElement !== root)
                        itemEl = itemEl.parentElement;
                    if (itemEl && root) {
                        const idx = Array.prototype.indexOf.call(root.children, itemEl);
                        if (idx >= 0) {
                            const rootSel = this.getUniqueSelector(root);
                            if (rootSel) {
                                const cand = `${rootSel} > :nth-child(${idx + 1})`;
                                try {
                                    const el = document.querySelector(cand);
                                    if (el && (el.innerText || '').trim().toUpperCase().startsWith(label.toUpperCase()))
                                        return cand;
                                }
                                catch (e) { }
                            }
                        }
                    }
                    const full = this.getUniqueSelector(clickable);
                    if (full)
                        return full;
                    return null;
                }
            }
            return null;
        }
    }
    class BatchEngine {
        constructor(queue, driver, config) {
            this.queue = queue;
            this.driver = driver;
            this.isRunning = false;
            this.isPaused = false;
            this.config = {
                delayBetweenTracksMs: 120000,
                maxRetries: 3,
                isDryRun: false,
                downloadEnabled: false,
                ...config
            };
            this.onStatusChange = null;
            this.onProgressChange = null;
            this.abortCtl = { paused: false, stopped: false };
        }
        updateConfig(newConfig) { this.config = { ...this.config, ...newConfig }; }
        async start() {
            if (this.isRunning)
                return;
            this.resetAbort();
            this.queue.resetFailedOrSkipped();
            const pending = this.queue.getNextPending();
            if (!pending) {
                this.updateLiveStatus('⚠️ No pending tracks! Load a .txt file or click 🔄 Reset Queue.');
                return;
            }
            this.isRunning = true;
            this.isPaused = false;
            const itemsAll = this.queue.getItems();
            const totalItems = itemsAll.length;
            while (this.isRunning) {
                if (this.isPaused) {
                    await this.sleep(1000);
                    continue;
                }
                const item = this.queue.getNextPending();
                if (!item) {
                    this.updateLiveStatus('🎉 All batch tracks completed!');
                    this.notifyProgress(100, totalItems, totalItems, 'Done');
                    this.isRunning = false;
                    break;
                }
                await this.processItem(item);
                if (this.isRunning && this.queue.getNextPending()) {
                    const delaySec = Math.round(this.config.delayBetweenTracksMs / 1000);
                    for (let s = delaySec; s > 0; s--) {
                        if (!this.isRunning || this.isPaused)
                            break;
                        this.updateLiveStatus(`⏳ Safety delay: waiting ${s}s before next track...`);
                        await this.sleep(1000);
                    }
                }
            }
            this.isRunning = false;
        }
        pause() {
            this.isPaused = true;
            this.abortCtl.paused = true;
            this.updateLiveStatus('⏸ Engine Paused');
        }
        resume() {
            this.isPaused = false;
            this.abortCtl.paused = false;
            this.updateLiveStatus('▶ Engine Resumed');
        }
        stop() {
            this.isRunning = false;
            this.isPaused = false;
            this.abortCtl.paused = false;
            this.abortCtl.stopped = true;
            this.updateLiveStatus('🛑 Engine Stopped');
        }
        resetAbort() {
            this.abortCtl.paused = false;
            this.abortCtl.stopped = false;
        }
        isActive() { return this.isRunning; }
        updateLiveStatus(msg) {
            console.log(`[BatchEngine] ${msg}`);
            if (this.onStatusChange)
                this.onStatusChange(msg);
        }
        notifyProgress(percent, completed, total, currentTitle) {
            if (this.onProgressChange)
                this.onProgressChange(percent, completed, total, currentTitle);
        }
        async processItem(item) {
            const items = this.queue.getItems();
            const total = items.length;
            const completedCount = items.filter((i) => i.status === 'SUCCESS').length;
            const currentPercent = Math.round((completedCount / total) * 100);
            const modePrefix = this.config.isDryRun ? '[🧪 TEST MODE] ' : '';
            this.updateLiveStatus(`${modePrefix}🎵 Submitting Track #${item.track.trackNumber}: "${item.track.title}"...`);
            this.notifyProgress(currentPercent, completedCount, total, item.track.title);
            this.queue.updateStatus(item.id, 'GENERATING', { progress: 10 });
            const compiledPrompt = PromptBuilder.compilePrompt(item.track, this.config);
            let attempts = 0;
            let success = false;
            let audioUrl = undefined;
            while (attempts < this.config.maxRetries && !success && this.isRunning) {
                attempts++;
                const submitResult = await this.driver.submitTrackPrompt(item.track, compiledPrompt, this.config.isDryRun);
                if (!submitResult.success) {
                    const errDetail = submitResult.errorMessage || 'Prompt input box not found on page';
                    this.updateLiveStatus(`⚠️ Attempt ${attempts}/${this.config.maxRetries} failed: ${errDetail}`);
                    if (attempts < this.config.maxRetries) {
                        await this.sleep(4000);
                        continue;
                    }
                    this.queue.updateStatus(item.id, 'FAILED', { errorMessage: errDetail });
                    return;
                }
                this.queue.updateStatus(item.id, 'GENERATING', { progress: 50 });
                this.updateLiveStatus(`${modePrefix}⚡ Generating Track #${item.track.trackNumber}: "${item.track.title}"...`);
                const completed = await this.driver.waitForCompletion(240000, this.config.isDryRun, this.abortCtl);
                if (completed && completed.interrupted) {
                    this.updateLiveStatus(`⏸ Track #${item.track.trackNumber} interrupted by user.`);
                    this.queue.updateStatus(item.id, 'FAILED', { errorMessage: 'Interrupted by user' });
                    return;
                }
                if (completed && completed.isSystemIssue) {
                    const sysMsg = completed.systemErrorMessage || 'Producer AI rate-limited / taking a breather';
                    this.updateLiveStatus(`⚠️ Track #${item.track.trackNumber} AI System Issue: "${sysMsg.slice(0, 50)}...". Cooldown 180s...`);
                    for (let s = 180; s > 0; s--) {
                        if (!this.isRunning || this.isPaused)
                            break;
                        this.updateLiveStatus(`⏳ System Issue Cooldown: waiting ${s}s before retrying (Attempt ${attempts}/${this.config.maxRetries})...`);
                        await this.sleep(1000);
                    }
                    if (attempts >= this.config.maxRetries) {
                        this.queue.updateStatus(item.id, 'FAILED', { errorMessage: `AI System Issue: ${sysMsg}` });
                        return;
                    }
                    continue;
                }
                if (completed && completed.success) {
                    audioUrl = completed.audioUrl || (await this.driver.extractAudioUrl(this.config.isDryRun)) || undefined;
                    success = true;
                }
                else {
                    // IMPORTANT: Never re-submit an already-submitted prompt.
                    // Re-submitting creates DUPLICATE songs with the same lyrics (e.g. 5 tracks -> 8 songs).
                    this.updateLiveStatus(`⚠️ Track #${item.track.trackNumber} generation not detected. NOT re-submitting (avoids duplicate songs).`);
                    break;
                }
            }
            if (success) {
                this.updateLiveStatus(`${modePrefix}📥 Track #${item.track.trackNumber} finished! Saving & downloading...`);
                if (audioUrl) {
                    // 1. Click Save so the song card reveals Remix/Detail/Download buttons.
                    const saved = await this.driver.clickSaveButtonForSong(audioUrl);
                    if (this.config.downloadEnabled) {
                        await this.sleep(1500);
                        // 2. Open the Download menu (vaul drawer) and click MP3.
                        let dlViaUI = false;
                        if (saved) {
                            const dlOpened = await this.driver.clickDownloadMenuForSong();
                            if (dlOpened) {
                                await this.sleep(1200);
                                dlViaUI = await this.driver.clickDownloadOption('MP3');
                            }
                        }
                        // 3. Fallback: direct URL download if the UI menu route failed.
                        if (!dlViaUI) {
                            await this.driver.triggerAutoDownload(item.track, audioUrl, this.config.isDryRun, this.abortCtl);
                        }
                        this.updateLiveStatus(saved
                            ? `✅ Track #${item.track.trackNumber} Downloaded & Saved automatically!`
                            : `⬇️ Track #${item.track.trackNumber} Downloaded (Save button not found - check UI)`);
                    }
                    else {
                        this.updateLiveStatus(`✅ Track #${item.track.trackNumber} Finished & Saved (auto-download disabled)`);
                        await this.sleep(1200);
                    }
                }
                this.queue.updateStatus(item.id, 'SUCCESS', { progress: 100, audioUrl });
                const newCompleted = items.filter((i) => i.status === 'SUCCESS').length;
                const newPercent = Math.round((newCompleted / total) * 100);
                this.notifyProgress(newPercent, newCompleted, total, item.track.title);
            }
            else {
                this.queue.updateStatus(item.id, 'FAILED', { errorMessage: 'Generation timeout (No audio rendered)' });
                this.updateLiveStatus(`❌ Track #${item.track.trackNumber} Failed (Timeout)`);
            }
        }
        sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
    }
    // --- 6. Extension UI Controller ---
    class ExtensionController {
        constructor() {
            this.queue = new BatchQueue();
            this.driver = new FlowMusicDOMDriver();
            this.engine = new BatchEngine(this.queue, this.driver, { delayBetweenTracksMs: 15000, isDryRun: false });
            this.isPanelOpen = false;
        }
        init() {
            this.injectUI();
            this.bindEvents();
            this.installAutoDrawerLogger();
            this.installKeyboardShortcuts();
        }
        installAutoDrawerLogger() {
            let last = '';
            setInterval(() => {
                const drawers = queryDeepAll('[role="dialog"], [data-vaul-drawer], [data-radix-popper-content-wrapper], [data-state="open"], [id^="radix-"], [class*="max-h-96"]').filter((d) => {
                    const r = d.getBoundingClientRect();
                    return r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0;
                });
                for (const d of drawers) {
                    const text = (d.innerText || '').trim();
                    if (!text || text.length > 4000)
                        continue;
                    if (/WAV|MP3|MP 3|\.wav|\.mp3/i.test(text)) {
                        window.__fm_draw_root = d;
                        if (last !== text) {
                            last = text;
                            try {
                                const dump = this.driver.snapDrawer(d);
                                console.log(`[FlowMusicDOMDriver] [AUTO-DRAWER] Download drawer detected:\n${dump}`);
                                const wavSel = this.driver.findDrawerItemSelector(d, 'WAV');
                                const mp3Sel = this.driver.findDrawerItemSelector(d, 'MP3');
                                if (wavSel) {
                                    window.__fm_wav_selector = wavSel;
                                    console.log(`[FlowMusicDOMDriver] [AUTO-DRAWER] WAV item selector: ${wavSel}`);
                                }
                                if (mp3Sel) {
                                    window.__fm_mp3_selector = mp3Sel;
                                    console.log(`[FlowMusicDOMDriver] [AUTO-DRAWER] MP3 item selector: ${mp3Sel}`);
                                }
                            }
                            catch (e) {
                                console.log('[FlowMusicDOMDriver] auto drawer log error:', e);
                            }
                        }
                    }
                }
            }, 800);
        }
        installKeyboardShortcuts() {
            document.addEventListener('keydown', (ev) => {
                if (!(ev.ctrlKey && ev.shiftKey))
                    return;
                const liveStatus = document.getElementById('fm-progress-track-title');
                if (ev.key === 'D' || ev.key === 'd') {
                    ev.preventDefault();
                    ev.stopPropagation();
                    this.lockFixture('download', liveStatus, '2px solid #38bdf8');
                }
                else if (ev.key === 'S' || ev.key === 's') {
                    ev.preventDefault();
                    ev.stopPropagation();
                    this.lockFixture('save', liveStatus, '2px solid #f59e0b');
                }
            });
        }
        injectUI() {
            if (document.getElementById('fm-batch-toggle-btn'))
                return;
            const toggleBtn = document.createElement('button');
            toggleBtn.id = 'fm-batch-toggle-btn';
            toggleBtn.innerHTML = `<span>🎵</span> Flow Batch AI`;
            document.body.appendChild(toggleBtn);
            const panel = document.createElement('div');
            panel.id = 'fm-batch-panel';
            panel.className = 'fm-hidden';
            panel.innerHTML = `
        <div class="fm-header">
          <div class="fm-title">🎵 FlowMusic Batch Generator Pro <span style="font-size:10px;opacity:0.7">v${FM_EXT_VERSION}</span></div>
          <button class="fm-close-btn" id="fm-close-panel">✕</button>
        </div>

        <div class="fm-body">
          <div class="fm-dropzone" id="fm-dropzone">
            <p>📄 Drop <b>.txt</b> Album files here</p>
            <span>or click to browse your files</span>
            <input type="file" id="fm-file-input" accept=".txt,.md" style="display:none" multiple />
          </div>

          <div class="fm-progress-card">
            <div class="fm-progress-header">
              <span id="fm-progress-status-text">Batch Progress (0%)</span>
              <span id="fm-progress-ratio">0 / 0</span>
            </div>
            <div class="fm-progress-bar-bg">
              <div class="fm-progress-bar-fill" id="fm-progress-bar-fill"></div>
            </div>
            <div class="fm-progress-track-title" id="fm-progress-track-title">Ready. Drop a .txt file and click ▶ Start Batch.</div>
          </div>

          <div class="fm-controls">
            <button class="fm-btn fm-btn-primary" id="fm-btn-start">▶ Start Batch</button>
            <button class="fm-btn fm-btn-secondary" id="fm-btn-pause">⏸ Pause</button>
            <button class="fm-btn fm-btn-danger" id="fm-btn-stop">⏹ Stop</button>
            <button class="fm-btn fm-btn-danger" id="fm-btn-clear">🗑 Clear</button>
          </div>

          <div style="background: rgba(139, 92, 246, 0.1); border: 1px solid rgba(139, 92, 246, 0.3); border-radius: 8px; padding: 10px; font-size: 11px; color: #d8b4fe;" id="fm-live-status">
            💡 Status: Idle. Drop a .txt file and click ▶ Start Batch.
          </div>

          <div class="fm-settings-grid">
            <div class="fm-setting-item">
              <label>Delay (Sec)</label>
              <input type="number" id="fm-setting-delay" value="120" min="10" max="300" />
            </div>
            <div class="fm-setting-item">
              <label>Max Retries</label>
              <input type="number" id="fm-setting-retries" value="3" min="1" max="10" />
            </div>
          </div>

          <div class="fm-queue-header">
            <span>Track Queue & Downloads</span>
            <span id="fm-queue-count">0 items</span>
          </div>

          <div class="fm-queue-list" id="fm-queue-list">
            <div style="text-align:center; padding: 20px; color: var(--fm-text-muted); font-size: 12px;">
              No tracks in queue. Load a .txt file to begin.
            </div>
          </div>
        </div>
      `;
            document.body.appendChild(panel);
        }
        bindEvents() {
            const toggleBtn = document.getElementById('fm-batch-toggle-btn');
            const panel = document.getElementById('fm-batch-panel');
            const closeBtn = document.getElementById('fm-close-panel');
            const dropzone = document.getElementById('fm-dropzone');
            const fileInput = document.getElementById('fm-file-input');
            const startBtn = document.getElementById('fm-btn-start');
            const pauseBtn = document.getElementById('fm-btn-pause');
            const stopBtn = document.getElementById('fm-btn-stop');
            const clearBtn = document.getElementById('fm-btn-clear');
            const resetQueueBtn = document.getElementById('fm-btn-reset-queue');
            const delayInput = document.getElementById('fm-setting-delay');
            const retriesInput = document.getElementById('fm-setting-retries');
            const liveStatus = document.getElementById('fm-live-status');
            const pickInputBtn = document.getElementById('fm-btn-pick-input');
            const pickBtnBtn = document.getElementById('fm-btn-pick-btn');
            const pickSaveBtn = document.getElementById('fm-btn-pick-save');
            const progressFill = document.getElementById('fm-progress-bar-fill');
            const progressStatusText = document.getElementById('fm-progress-status-text');
            const progressRatio = document.getElementById('fm-progress-ratio');
            const progressTrackTitle = document.getElementById('fm-progress-track-title');
            this.engine.onStatusChange = (msg) => {
                if (liveStatus)
                    liveStatus.innerText = msg;
            };
            this.engine.onProgressChange = (percent, completed, total, currentTitle) => {
                if (progressFill)
                    progressFill.style.width = `${percent}%`;
                if (progressStatusText)
                    progressStatusText.innerText = `Batch Progress (${percent}%)`;
                if (progressRatio)
                    progressRatio.innerText = `${completed} / ${total}`;
                if (progressTrackTitle)
                    progressTrackTitle.innerText = `Active: ${currentTitle || 'Completed'}`;
            };
            toggleBtn?.addEventListener('click', () => {
                this.isPanelOpen = !this.isPanelOpen;
                panel?.classList.toggle('fm-hidden', !this.isPanelOpen);
            });
            closeBtn?.addEventListener('click', () => {
                this.isPanelOpen = false;
                panel?.classList.add('fm-hidden');
            });
            dropzone?.addEventListener('click', () => fileInput?.click());
            fileInput?.addEventListener('change', (e) => {
                const files = e.target.files;
                if (files)
                    this.handleFiles(files);
            });
            dropzone?.addEventListener('dragover', (e) => {
                e.preventDefault();
                dropzone.classList.add('drag-over');
            });
            dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
            dropzone?.addEventListener('drop', (e) => {
                e.preventDefault();
                dropzone.classList.remove('drag-over');
                if (e.dataTransfer?.files) {
                    this.handleFiles(e.dataTransfer.files);
                }
            });
            startBtn?.addEventListener('click', () => {
                if (!this.engine.isActive()) {
                    this.engine.start();
                }
                else {
                    this.engine.resume();
                }
            });
            pauseBtn?.addEventListener('click', () => this.engine.pause());
            stopBtn?.addEventListener('click', () => {
                this.engine.stop();
                if (liveStatus)
                    liveStatus.innerText = '🛑 Engine Stopped. Click ▶ Start Batch to restart remaining tracks.';
            });
            clearBtn?.addEventListener('click', () => this.queue.clear());
            delayInput?.addEventListener('change', () => {
                const sec = parseInt(delayInput.value, 10) || 15;
                this.engine.updateConfig({ delayBetweenTracksMs: sec * 1000 });
            });
            retriesInput?.addEventListener('change', () => {
                const retries = parseInt(retriesInput.value, 10) || 3;
                this.engine.updateConfig({ maxRetries: retries });
            });
            this.queue.subscribe((items) => this.renderQueue(items));
        }
        getUniqueSelector(el) {
            if (!el || el.nodeType !== Node.ELEMENT_NODE)
                return null;
            if (el.id)
                return `#${el.id}`;
            if (el.tagName === 'HTML' || el.tagName === 'BODY')
                return null;
            // If the element lives inside a Radix drawer/popup (which has a stable id),
            // build the path anchored from that id so it stays unique per-drawer.
            const drawRoot = el.closest('[id^="radix-"], [data-vaul-drawer], [role="dialog"], [data-radix-popper-content-wrapper]');
            if (drawRoot && drawRoot.id) {
                const rel = [{ tag: `#${drawRoot.id}` }];
                let node = el;
                while (node && node !== drawRoot && node.nodeType === Node.ELEMENT_NODE) {
                    let sel = node.nodeName.toLowerCase();
                    if (node.className && typeof node.className === 'string') {
                        const classes = node.className.trim().split(/\s+/).filter(c => c && !c.startsWith('fm-')).join('.');
                        if (classes)
                            sel += `.${classes}`;
                    }
                    const parent = node.parentElement;
                    if (parent) {
                        const idx = Array.prototype.indexOf.call(parent.children, node) + 1;
                        sel += `:nth-child(${idx})`;
                    }
                    rel.unshift({ tag: sel });
                    if (!parent || parent === drawRoot)
                        break;
                    node = parent;
                }
                const full = rel.map(r => r.tag).join(' > ');
                try {
                    if (document.querySelectorAll(full).length === 1)
                        return full;
                }
                catch (e) { }
                return null;
            }
            const parts = [];
            let node = el;
            while (node && node.nodeType === Node.ELEMENT_NODE && node.tagName !== 'HTML' && node.tagName !== 'BODY') {
                let sel = node.nodeName.toLowerCase();
                if (node.id) {
                    parts.unshift(`#${node.id}`);
                    break;
                }
                if (node.className && typeof node.className === 'string') {
                    const classes = node.className.trim().split(/\s+/).filter(c => c && !c.startsWith('fm-')).join('.');
                    if (classes)
                        sel += `.${classes}`;
                }
                const parent = node.parentElement;
                if (parent) {
                    const idx = Array.prototype.indexOf.call(parent.children, node) + 1;
                    sel += `:nth-child(${idx})`;
                }
                parts.unshift(sel);
                node = parent;
            }
            const full = parts.join(' > ');
            try {
                if (document.querySelectorAll(full).length !== 1)
                    return null;
            }
            catch (e) {
                return null;
            }
            return full;
        }
        lockFixture(fixture, liveStatus, outlineColor) {
            return new Promise((resolve) => {
                if (liveStatus)
                    liveStatus.innerText = `🎯 Click the ${fixture === 'save' ? 'Save' : 'Download'} button/item on FlowMusic... (Esc cancels)`;
                const onMove = (ev) => {
                    if (ev.target.closest('#fm-batch-panel') || ev.target.closest('#fm-batch-toggle-btn'))
                        return;
                    ev.target.style.outline = outlineColor;
                };
                const onOut = (ev) => {
                    ev.target.style.outline = '';
                };
                const onDown = (ev) => {
                    if (ev.target.closest('#fm-batch-panel') || ev.target.closest('#fm-batch-toggle-btn'))
                        return;
                    ev.stopPropagation();
                    ev.preventDefault();
                    ev.target.style.outline = '';
                    const target = ev.target;
                    setTimeout(() => {
                        const selector = this.getUniqueSelector(target);
                        if (!selector) {
                            console.log(`[FlowMusicDOMDriver] Picker ignored ${fixture} target (${target.tagName}) — selectors not unique/drawer away; keep picking...`);
                            return;
                        }
                        document.removeEventListener('pointerdown', onDown, true);
                        document.removeEventListener('pointermove', onMove);
                        document.removeEventListener('pointerout', onOut);
                        document.removeEventListener('keydown', onKey, true);
                        if (fixture === 'save') {
                            window.__fm_custom_save_selector = selector;
                        }
                        else {
                            window.__fm_custom_download_selector = selector;
                        }
                        if (liveStatus)
                            liveStatus.innerText = `✅ ${fixture === 'save' ? 'Save' : 'Download'} locked: ${selector}`;
                        console.log(`[FlowMusicDOMDriver] User locked ${fixture} selector: ${selector}`);
                        resolve(selector);
                    }, 120);
                };
                const onKey = (ev) => {
                    if (ev.key === 'Escape') {
                        document.removeEventListener('pointerdown', onDown, true);
                        document.removeEventListener('pointermove', onMove);
                        document.removeEventListener('pointerout', onOut);
                        document.removeEventListener('keydown', onKey, true);
                        if (liveStatus)
                            liveStatus.innerText = '❌ Picking cancelled';
                        console.log('[FirmMusicDOMDriver] Picking cancelled by user');
                        resolve(null);
                    }
                };
                document.addEventListener('pointermove', onMove, true);
                document.addEventListener('pointerout', onOut, true);
                document.addEventListener('pointerdown', onDown, true);
                document.addEventListener('keydown', onKey, true);
            });
        }
        handleFiles(files) {
            Array.from(files).forEach((file) => {
                const reader = new FileReader();
                reader.onload = (event) => {
                    const content = event.target?.result;
                    if (content) {
                        const parsedTracks = TrackParser.parseFile(content, file.name);
                        this.queue.addTracks(parsedTracks);
                    }
                };
                reader.readAsText(file);
            });
        }
        renderQueue(items) {
            const listEl = document.getElementById('fm-queue-list');
            const countEl = document.getElementById('fm-queue-count');
            if (countEl)
                countEl.innerText = `${items.length} items`;
            if (!listEl)
                return;
            if (items.length === 0) {
                listEl.innerHTML = `
          <div style="text-align:center; padding: 20px; color: var(--fm-text-muted); font-size: 12px;">
            No tracks in queue. Load a .txt file to begin.
          </div>
        `;
                return;
            }
            listEl.innerHTML = items
                .map((item) => `
        <div class="fm-queue-item">
          <div class="fm-queue-item-row">
            <div class="fm-track-info">
              <div class="fm-track-title">Track #${item.track.trackNumber}: ${item.track.title}</div>
              <div class="fm-track-meta">${item.track.metadata.genre || 'Folk/Pop'} | ${item.track.albumName}</div>
            </div>
            <span class="fm-status-badge fm-badge-${item.status}">${item.status}</span>
          </div>
          ${item.errorMessage
                ? `<div style="font-size: 10px; color: #fca5a5; background: rgba(239,68,68,0.1); padding: 4px; border-radius: 4px;">⚠️ Error: ${item.errorMessage}</div>`
                : ''}
          ${item.audioUrl
                ? `<a href="${item.audioUrl}" download="Track_${item.track.trackNumber}_${item.track.title}.mp3" target="_blank" class="fm-dl-link">📥 Re-download MP3</a>`
                : ''}
        </div>
      `)
                .join('');
        }
    }
    const controller = new ExtensionController();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => controller.init());
    }
    else {
        controller.init();
    }
})();
