const select = document.getElementById("quality");
const button = document.getElementById("save");
const status = document.getElementById("status");

chrome.storage.sync.get({ quality: "auto" }, ({ quality }) => {
  select.value = quality;
});

button.addEventListener("click", () => {
  const quality = select.value;
  chrome.storage.sync.set({ quality, reload: true }, () => {
    chrome.tabs.query({ active: true, currentWindow: true, url: "*://*.patreon.com/*" }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.reload(tabs[0].id);
        window.close();
      } else {
        status.textContent = "Saved. Open a Patreon tab to see it applied.";
      }
    });
  });
});
