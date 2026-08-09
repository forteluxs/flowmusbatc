// FlowMusic network clip probe — runs in the PAGE world (not isolated).
// Loaded via <script src="chrome-extension://..."> so the page CSP allows it.
// Intercepts fetch/XHR for /clips/ URLs and reports them to the content script
// via window.postMessage, so we see generated-song clips even if no <audio> DOM node.
(function () {
  try {
    if (window.__fm_network_probe_hooked) return;
    window.__fm_network_probe_hooked = true;

    const seen = new Set();
    const report = (url) => {
      try {
        if (!url || seen.has(url)) return;
        if (!url.includes('/clips/')) return;
        seen.add(url);
        window.postMessage({ type: 'FM_NETWORK_CLIP', url: String(url) }, '*');
      } catch (e) {}
    };

    const origFetch = window.fetch;
    window.fetch = function (...args) {
      try { report(typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url) || ''); } catch (e) {}
      return origFetch.apply(this, args);
    };

    const origOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url, ...rest) {
      try { report(String(url)); } catch (e) {}
      return origOpen.call(this, method, url, ...rest);
    };
  } catch (e) {}
})();