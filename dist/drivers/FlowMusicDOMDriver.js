import { SelectorRegistry } from '../core/SelectorRegistry.js';
export class FlowMusicDOMDriver {
    name = 'FlowMusicDOMDriver';
    selectorRegistry;
    constructor(selectorRegistry) {
        this.selectorRegistry = selectorRegistry || new SelectorRegistry();
    }
    async initialize() {
        console.log('[FlowMusicDOMDriver] Initialized DOM Driver');
        return true;
    }
    async isReady() {
        const { element } = this.selectorRegistry.queryElement(document, 'promptInput');
        return element !== null;
    }
    async submitTrackPrompt(track, compiledPrompt) {
        try {
            const { element: inputEl, selectorUsed: inputSelector } = this.selectorRegistry.queryElement(document, 'promptInput');
            if (!inputEl) {
                return {
                    success: false,
                    errorMessage: 'Prompt input element not found on page. (UI may have changed)'
                };
            }
            console.log(`[FlowMusicDOMDriver] Found input using selector: ${inputSelector}`);
            // Fill Input Element safely
            if (inputEl instanceof HTMLTextAreaElement || inputEl instanceof HTMLInputElement) {
                inputEl.value = compiledPrompt;
                inputEl.dispatchEvent(new Event('input', { bubbles: true }));
                inputEl.dispatchEvent(new Event('change', { bubbles: true }));
            }
            else if (inputEl.isContentEditable) {
                inputEl.innerText = compiledPrompt;
                inputEl.dispatchEvent(new Event('input', { bubbles: true }));
            }
            await this.sleep(800);
            // Locate and click Generate Button
            const { element: btnEl, selectorUsed: btnSelector } = this.selectorRegistry.queryElement(document, 'generateButton');
            if (!btnEl) {
                return {
                    success: false,
                    errorMessage: 'Generate button element not found on page.'
                };
            }
            console.log(`[FlowMusicDOMDriver] Clicking Generate Button via: ${btnSelector}`);
            btnEl.click();
            return {
                success: true
            };
        }
        catch (err) {
            return {
                success: false,
                errorMessage: err.message || 'Unknown error submitting prompt'
            };
        }
    }
    async waitForCompletion(timeoutMs = 180000) {
        const startTime = Date.now();
        while (Date.now() - startTime < timeoutMs) {
            const { element: indicator } = this.selectorRegistry.queryElement(document, 'statusIndicator');
            // If indicator is gone or audio element appeared
            const audioUrl = await this.extractAudioUrl();
            if (audioUrl) {
                return true;
            }
            if (!indicator && (Date.now() - startTime > 10000)) {
                // Generation likely complete
                return true;
            }
            await this.sleep(3000);
        }
        return false;
    }
    async extractAudioUrl() {
        const { element: audioEl } = this.selectorRegistry.queryElement(document, 'audioElement');
        if (audioEl instanceof HTMLAudioElement && audioEl.src) {
            return audioEl.src;
        }
        const { element: downloadBtn } = this.selectorRegistry.queryElement(document, 'downloadButton');
        if (downloadBtn instanceof HTMLAnchorElement && downloadBtn.href) {
            return downloadBtn.href;
        }
        return null;
    }
    sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
}
