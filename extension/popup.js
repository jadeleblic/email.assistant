// popup.js — saves the backend URL so the content script knows where to send emails.
const urlInput = document.getElementById("url");
const status = document.getElementById("status");

chrome.storage.sync.get({ backendUrl: "" }, (cfg) => {
  urlInput.value = cfg.backendUrl;
});

document.getElementById("save").addEventListener("click", () => {
  let url = urlInput.value.trim().replace(/\/$/, "");
  chrome.storage.sync.set({ backendUrl: url }, () => {
    status.textContent = "Saved ✓";
    status.className = "status ok";
  });
});
