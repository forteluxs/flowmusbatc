export class SelectorRegistry {
    static defaultSelectors = {
        promptInput: [
            'textarea[placeholder*="Ask Producer" i]',
            'textarea[placeholder*="Describe" i]',
            'textarea[placeholder*="prompt" i]',
            'textarea[placeholder*="music" i]',
            'div[contenteditable="true"]',
            'textarea',
            'input[type="text"][placeholder*="song" i]'
        ],
        generateButton: [
            'button[aria-label*="Generate" i]',
            'button[aria-label*="Create" i]',
            'button[aria-label*="Send" i]',
            'button[type="submit"]',
            'button:has(svg)',
            'form button'
        ],
        statusIndicator: [
            '[aria-label*="Generating" i]',
            '.loading-spinner',
            '.generating-indicator',
            '[data-status="generating"]'
        ],
        audioElement: [
            'audio',
            'audio source',
            '[data-testid="audio-player"] audio'
        ],
        downloadButton: [
            'a[download]',
            'button[aria-label*="Download" i]',
            'a[href*=".mp3"]',
            'a[href*=".wav"]'
        ]
    };
    currentSelectors;
    constructor(customMap) {
        this.currentSelectors = {
            ...SelectorRegistry.defaultSelectors,
            ...customMap
        };
    }
    getSelectors(key) {
        return this.currentSelectors[key] || [];
    }
    updateSelector(key, newSelectors) {
        this.currentSelectors[key] = newSelectors;
    }
    /**
     * Resilient DOM query strategy that tries primary selector first, then iterates fallbacks.
     */
    queryElement(doc, key) {
        const selectorList = this.getSelectors(key);
        for (const selector of selectorList) {
            try {
                const el = doc.querySelector(selector);
                if (el && this.isElementVisible(el)) {
                    return { element: el, selectorUsed: selector };
                }
            }
            catch (err) {
                console.warn(`Selector parse error for "${selector}":`, err);
            }
        }
        return { element: null, selectorUsed: null };
    }
    isElementVisible(el) {
        const style = window.getComputedStyle(el);
        return (style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            style.opacity !== '0' &&
            el.offsetWidth > 0 &&
            el.offsetHeight > 0);
    }
}
