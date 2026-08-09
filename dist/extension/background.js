// FlowMusic Batch Monitor - log receiver (service worker)
// Forwards logs from content script to local monitor server.
const MONITOR_URL = 'http://127.0.0.1:43123/log';

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message && message.type === 'FM_LOG') {
    const payload = encodeURIComponent(
      `${new Date().toLocaleTimeString()} ${message.level}: ${message.msg}`
    );
    fetch(`${MONITOR_URL}?line=${payload}`).catch(() => {});
  }
  return false;
});
