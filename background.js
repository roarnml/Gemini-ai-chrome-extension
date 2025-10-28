// background.js
// Central service worker for Gemini Research Assistant
// Handles context menus, side panel, and AI tool routing.

import { runTool } from "./tools/index.js"; // Unified tool runner

import { runWriter }        from "./tools/writer.js";
import { runRewriter }      from "./tools/rewriter.js";
import { runProofreader }   from "./tools/proofreader.js";
import { refinePrompt }     from "./tools/promptRefiner.js";
import { runSummarizer }    from "./tools/summarizer.js";
import { runTranslator }    from "./tools/translator.js";
import { runLanguageDetect } from "./tools/languageDetector.js";

console.log("✅ Gemini Background Service Worker Loaded");

// ===================================================================
// 📋 Context Menus
// ===================================================================
chrome.runtime.onInstalled.addListener(() => {
  try {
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

    console.log("📜 Context menus registered successfully");
  } catch (err) {
    console.error("❌ Context menu registration failed:", err);
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  try {
    if (info.menuItemId === "summarize-selection") {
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
        message: "Saved selection to notes ✅",
      });
    }
  } catch (err) {
    console.error("❌ Context menu handler error:", err);
  }
});

// ===================================================================
// 🪟 Side Panel Open Handler
// ===================================================================
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "OPEN_SIDE_PANEL") {
    const windowId = sender?.tab?.windowId || chrome.windows.WINDOW_ID_CURRENT;
    chrome.sidePanel?.open({ windowId })
      .then(() => {
        console.log("🪟 Side panel opened:", windowId);
        sendResponse({ success: true });
      })
      .catch(err => {
        console.warn("❌ Failed to open side panel:", err);
        sendResponse({ success: false, error: String(err) });
      });
    return true; // async
  }
});

// ===================================================================
// ⚙️ Explicit Tool Dispatcher (used for manual tool calls)
// ===================================================================
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "runTool") {
    const { tool, input } = msg;
    console.log(`⚙️ Running tool manually: ${tool}`);

    const toolMap = {
      writer: runWriter,
      rewriter: runRewriter,
      proofreader: runProofreader,
      promptRefiner: refinePrompt,
      summarizer: runSummarizer,
      translator: runTranslator,
      languageDetector: runLanguageDetect
    };

    const fn = toolMap[tool];
    if (!fn) {
      sendResponse({ ok: false, output: `❌ Unknown tool: ${tool}` });
      return false;
    }

    fn(input)
      .then(result => sendResponse({ ok: true, tool, output: result.output || result }))
      .catch(err => {
        console.error(`❌ ${tool} error:`, err);
        sendResponse({ ok: false, output: err.message });
      });

    return true; // keep channel open
  }
});

// ===================================================================
// 🧠 Smart Intent-Based Tool Runner (for panel & chat UI)
// ===================================================================
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "run-ai-tool") {
    const { text, intent } = message;
    console.log("🧠 AI Request:", { intent, text });

    runTool(intent || "auto", text)
      .then((result) => {
        console.log("✅ AI Response:", result);
        sendResponse({ ok: true, tool: intent, output: result.output || result });
      })
      .catch((err) => {
        console.error("❌ AI Processing Error:", err);
        sendResponse({ ok: false, error: err.message });
      });

    return true;
  }
});

// ===================================================================
// 🧩 Legacy Mock Summary Support
// ===================================================================
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "FETCH_SUMMARY") {
    setTimeout(() => {
      sendResponse({
        ok: true,
        summary: `**Mock Summary:** ${msg.text.slice(0, 120)}... (simulated)`,
      });
    }, 800);
    return true;
  }
});
