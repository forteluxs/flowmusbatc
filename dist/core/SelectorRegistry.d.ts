import { SelectorMap } from './types.js';
export declare class SelectorRegistry {
    private static defaultSelectors;
    private currentSelectors;
    constructor(customMap?: Partial<SelectorMap>);
    getSelectors(key: keyof SelectorMap): string[];
    updateSelector(key: keyof SelectorMap, newSelectors: string[]): void;
    /**
     * Resilient DOM query strategy that tries primary selector first, then iterates fallbacks.
     */
    queryElement(doc: Document | Element, key: keyof SelectorMap): {
        element: HTMLElement | null;
        selectorUsed: string | null;
    };
    private isElementVisible;
}
