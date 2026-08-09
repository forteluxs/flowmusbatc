import { SelectorMap } from './types.js';

export class SelectorRegistry {
  private static defaultSelectors: SelectorMap = {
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

  private currentSelectors: SelectorMap;

  constructor(customMap?: Partial<SelectorMap>) {
    this.currentSelectors = {
      ...SelectorRegistry.defaultSelectors,
      ...customMap
    };
  }

  public getSelectors(key: keyof SelectorMap): string[] {
    return this.currentSelectors[key] || [];
  }

  public updateSelector(key: keyof SelectorMap, newSelectors: string[]): void {
    this.currentSelectors[key] = newSelectors;
  }

  /**
   * Resilient DOM query strategy that tries primary selector first, then iterates fallbacks.
   */
  public queryElement(
    doc: Document | Element,
    key: keyof SelectorMap
  ): { element: HTMLElement | null; selectorUsed: string | null } {
    const selectorList = this.getSelectors(key);

    for (const selector of selectorList) {
      try {
        const el = doc.querySelector(selector) as HTMLElement | null;
        if (el && this.isElementVisible(el)) {
          return { element: el, selectorUsed: selector };
        }
      } catch (err) {
        console.warn(`Selector parse error for "${selector}":`, err);
      }
    }

    return { element: null, selectorUsed: null };
  }

  private isElementVisible(el: HTMLElement): boolean {
    const style = window.getComputedStyle(el);
    return (
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      style.opacity !== '0' &&
      el.offsetWidth > 0 &&
      el.offsetHeight > 0
    );
  }
}
