// Isolated world content script.
// Role: read the quality preference from chrome.storage and forward it
// to the script injected into the MAIN world (inject.js) via
// window.postMessage, since the MAIN world has no access to chrome.storage.

const CHANNEL = "PVQ";

function sendQualityToPage(quality) {
  window.postMessage({ channel: CHANNEL, type: "SET_QUALITY", quality }, "*");
}

// Send the preference as soon as possible, and again once the DOM is ready
// (in case inject.js isn't listening yet).
chrome.storage.sync.get({ quality: "auto" }, ({ quality }) => {
  sendQualityToPage(quality);
});

// Also respond if inject.js explicitly asks for the current value
// (useful since document_start can run before storage has responded).
window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  const data = event.data;
  if (!data || data.channel !== CHANNEL) return;

  if (data.type === "REQUEST_QUALITY") {
    chrome.storage.sync.get({ quality: "auto" }, ({ quality }) => {
      sendQualityToPage(quality);
    });
  }
});

// If the user changes the quality in the popup while the page is open,
// reload automatically so the new HLS manifest is picked up on the next
// video load.
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "sync" || !changes.quality) return;
  sendQualityToPage(changes.quality.newValue);
  if (changes.quality.reload) {
    location.reload();
  }
});
