// background.js
// Handles context menus, note saving, and simulated summarization (mock mode).

console.log("✅ Background service worker loaded");
console.log("chrome.contextMenus available?", !!chrome.contextMenus);

// ---------- Register Context Menus ----------
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "summarize-selection",
    title: "Summarize selection (Gemini Assistant)",
    contexts: ["selection"],
  });

  chrome.contextMenus.create({
    id: "save-selection",
    title: "Save selection to notes",
    contexts: ["selection"],
  });

  console.log("📋 Context menus registered");
});

// ---------- Context Menu Handlers ----------
/*chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const settings = await chrome.storage.sync.get({
    tone: "neutral",
    summaryLength: "medium",
    language: "en",
    offlineMode: true, // force mock mode for Step 1
  });

  if (info.menuItemId === "summarize-selection") {
    // Always use mock summary for Step 1
    chrome.tabs.sendMessage(tab.id, {
      type: "LOCAL_SUMMARY",
      text: info.selectionText,
      summary: `**Mock Summary:** "${info.selectionText.slice(0, 80)}..." (tone: ${settings.tone}, length: ${settings.summaryLength}, lang: ${settings.language})`
    });
  }

  else if (info.menuItemId === "save-selection") {
    const now = new Date().toISOString();
    const note = { text: info.selectionText, url: tab.url, created: now };
    const { notes } = await chrome.storage.local.get({ notes: [] });
    notes.unshift(note);
    await chrome.storage.local.set({ notes });
    chrome.notifications?.create({
      type: "basic",
      iconUrl: "icons/icon48.png",
      title: "Gemini Research Assistant",
      message: "✅ Saved selection to notes.",
    });
  }
});*/

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "summarize-selection") {
    // Send mock summary to content (which will forward to the panel iframe if present)
    chrome.tabs.sendMessage(tab.id, {
      type: "LOCAL_SUMMARY",
      text: info.selectionText,
      summary: `**Mock Summary:** ${info.selectionText.slice(0, 140)}...`,
    });
  }

  if (info.menuItemId === "save-selection") {
    const now = new Date().toISOString();
    const note = { text: info.selectionText, url: tab.url, created: now };
    const { notes = [] } = await chrome.storage.local.get({ notes: [] });
    notes.unshift(note);
    await chrome.storage.local.set({ notes });
    chrome.notifications?.create({
      type: "basic",
      iconUrl: "icons/icon48.png",
      title: "Gemini Research Assistant",
      message: "Saved selection to notes.",
    });
  }
});

// ---------- Side Panel (for Chrome 116+) ----------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "OPEN_SIDE_PANEL") {
    if (chrome.sidePanel?.open) {
      const windowId =
        sender?.tab?.windowId || chrome.windows.WINDOW_ID_CURRENT;
      chrome.sidePanel
        .open({ windowId })
        .then(() => {
          console.log("🪟 Side panel opened for window:", windowId);
          sendResponse({ success: true });
        })
        .catch((err) => {
          console.warn("❌ Failed to open side panel:", err);
          sendResponse({ success: false, error: String(err) });
        });
      return true;
    } else {
      console.warn("⚠️ chrome.sidePanel API unavailable");
      sendResponse({ success: false, error: "sidePanel API unavailable" });
    }
  }
});

// ---------- Mock summary handler (Popup → Background) ----------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "FETCH_SUMMARY") {
    // Simulate async delay and fake AI response
    setTimeout(() => {
      sendResponse({
        ok: true,
        summary: `**Mock Summary:** ${msg.text.slice(0, 120)}... (simulated by background.js)`,
      });
    }, 800);
    return true;
  }
});
