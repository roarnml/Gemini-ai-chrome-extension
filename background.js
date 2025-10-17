// background.js
// Handles context menus, summarization (Gemini default), note saving, and user settings.

console.log("Background service worker loaded");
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

  console.log("Context menus registered");
});

// ---------- Context Menu Handlers ----------
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const settings = await chrome.storage.sync.get({
    model: "summarizer",
    tone: "neutral",
    summaryLength: "medium",
    language: "en",
    offlineMode: false,
  });

  if (info.menuItemId === "summarize-selection") {
    if (settings.offlineMode) {
      chrome.tabs.sendMessage(tab.id, {
        type: "LOCAL_SUMMARY",
        text: info.selectionText,
      });
    } else {
      chrome.runtime.sendMessage({
        type: "FETCH_SUMMARY",
        text: info.selectionText,
        model: settings.model,
        tone: settings.tone,
        length: settings.summaryLength,
        lang: settings.language,
      });
    }
  } else if (info.menuItemId === "save-selection") {
    const now = new Date().toISOString();
    const note = { text: info.selectionText, url: tab.url, created: now };
    const { notes } = await chrome.storage.local.get({ notes: [] });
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
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "OPEN_SIDE_PANEL") {
    // Check if API exists (Chrome 116+)
    if (chrome.sidePanel?.open) {
      const windowId = sender?.tab?.windowId || chrome.windows.WINDOW_ID_CURRENT;

      chrome.sidePanel
        .open({ windowId })
        .then(() => {
          console.log("Side panel opened for window:", windowId);
          sendResponse({ success: true });
        })
        .catch((err) => {
          console.warn("Failed to open side panel:", err);
          sendResponse({ success: false, error: String(err) });
        });

      return true; // Keep the message channel open
    } else {
      console.warn("chrome.sidePanel API unavailable in this environment");
      sendResponse({ success: false, error: "sidePanel API unavailable" });
    }
  }
});

// ---------- Message Handler (Popup → Background) ----------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "FETCH_SUMMARY") {
    (async () => {
      const {
        geminiKey = "",
        openaiKey = "",
        provider = "gemini", // default provider
        model = "summarizer",
        tone = "neutral",
        summaryLength = "medium",
        language = "en",
        offlineMode = false,
      } = await chrome.storage.sync.get({
        geminiKey: "",
        openaiKey: "",
        provider: "gemini",
        model: "summarizer",
        tone: "neutral",
        summaryLength: "medium",
        language: "en",
        offlineMode: false,
      });

      // ---------- Offline Mode ----------
      if (offlineMode) {
        sendResponse({
          ok: true,
          summary: `🔒 Offline summary (simulated): ${msg.text.slice(0, 150)}...`,
        });
        return;
      }

      // ---------- Provider Selection ----------
      let activeProvider = provider;
      let apiKey = activeProvider === "openai" ? openaiKey : geminiKey;

      if (activeProvider === "gemini" && !geminiKey && openaiKey) {
        activeProvider = "openai";
        apiKey = openaiKey;
      }

      if (!apiKey) {
        sendResponse({
          ok: false,
          error: "No valid API key found. Please set your Gemini or OpenAI key in Options.",
        });
        return;
      }

      try {
        let summary = "";

        // ---------- Gemini Provider ----------
        if (activeProvider === "gemini") {
          const GEMINI_MODEL = "gemini-2.0-flash"; // Updated model
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

          const resp = await fetch(`${endpoint}?key=${apiKey}`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: `Summarize the following text (tone: ${tone}, length: ${summaryLength}, language: ${language}):\n\n${msg.text}`,
                    },
                  ],
                },
              ],
            }),
          });

          const data = await resp.json();
          summary =
            data?.candidates?.[0]?.content?.parts?.[0]?.text ||
            data?.error?.message ||
            "Unknown Gemini response.";
        }

        // ---------- OpenAI Provider ----------
        else {
          const resp = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model: "gpt-4o-mini",
              messages: [
                {
                  role: "system",
                  content: `You are a concise ${model}. Tone: ${tone}. Language: ${language}. Summary length: ${summaryLength}.`,
                },
                {
                  role: "user",
                  content: `Summarize the following text:\n\n${msg.text}`,
                },
              ],
              max_tokens: 300,
            }),
          });

          const data = await resp.json();
          summary =
            data?.choices?.[0]?.message?.content ||
            data?.error?.message ||
            "Unknown OpenAI response.";
        }

        // ---------- Return Result ----------
        sendResponse({ ok: true, summary });
      } catch (err) {
        console.error("Summary fetch failed:", err);
        sendResponse({ ok: false, error: String(err) });
      }
    })();

    return true; // Keeps message channel open for async sendResponse
  }
});
