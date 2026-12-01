const SERVER_URL = "https://fintogissuetracker.vercel.app";

function isScriptableUrl(url) {
  if (!url || !url.startsWith("http")) return false;
  if (
    url.startsWith("https://chrome.google.com/webstore") ||
    url.startsWith("https://chromewebstore.google.com") ||
    url.startsWith("https://microsoftedge.microsoft.com/addons")
  ) {
    return false;
  }
  return true;
}

// Auto-inject content.js when switching to any already-open tab
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (!isScriptableUrl(tab.url)) return;
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"],
    });
  } catch {
    // Ignore restricted pages
  }
});

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id || !isScriptableUrl(tab.url)) return;
  try {
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format: "png",
    });
    try {
      await chrome.tabs.sendMessage(tab.id, {
        type: "OPEN_ANNOTATOR",
        dataUrl,
      });
    } catch {
      // Tab was already open before extension loaded — inject content.js first
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"],
      });
      await chrome.tabs.sendMessage(tab.id, {
        type: "OPEN_ANNOTATOR",
        dataUrl,
      });
    }
  } catch {
    // Ignore restricted tabs
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "CAPTURE_VISIBLE_TAB") {
    const windowId = sender.tab?.windowId;
    chrome.tabs
      .captureVisibleTab(windowId, { format: "png" })
      .then((dataUrl) => sendResponse({ ok: true, dataUrl }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (msg.type === "EXTENSION_LOGIN") {
    fetch(`${SERVER_URL}/api/widget/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(msg.payload),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Invalid email or password.");
        }
        return data;
      })
      .then((data) => sendResponse({ ok: true, user: data.user }))
      .catch((err) => sendResponse({ ok: false, error: err.message || String(err) }));
    return true;
  }

  if (msg.type === "GET_COMPANIES") {
    fetch(`${SERVER_URL}/api/widget/companies`)
      .then((res) => res.json())
      .then((data) => sendResponse({ ok: true, companies: data.companies || [] }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (msg.type === "GET_TEAM_USERS") {
    fetch(`${SERVER_URL}/api/widget/users`)
      .then((res) => res.json())
      .then((data) => sendResponse({ ok: true, users: data.users || [] }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (msg.type === "SUBMIT_REPORT") {
    fetch(`${SERVER_URL}/api/widget/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(msg.payload),
    })
      .then(async (res) => {
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || "Submit failed");
        }
        return res.json();
      })
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }
});
