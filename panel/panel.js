/*// === UI ELEMENTS ===
const toggle = document.getElementById("toggle-button");
const panel = document.getElementById("ai-panel");
const modeButtons = document.querySelectorAll(".modes .mode");
const messages = document.getElementById("messages");
const prompt = document.getElementById("prompt");
const sendBtn = document.getElementById("sendBtn");
const clearBtn = document.getElementById("clearBtn");
const attachBtn = document.getElementById("attachBtn");
const fileInput = document.getElementById("fileInput");
const providerSelect = document.getElementById("provider-select");
const toneSelect = document.getElementById("tone-select");
const lengthSelect = document.getElementById("length-select");

// === Toolbar buttons (for quick actions) ===
const btnSummarize = document.getElementById("summarize");
const btnRewrite = document.getElementById("rewrite");
const btnTranslate = document.getElementById("translate");
const btnGenerate = document.getElementById("generate");
const btnSave = document.getElementById("save");

let currentMode = "summarize";
const PROXY_BASE = "http://localhost:8080";
console.log({
  toggle,
  panel,
  sendBtn,
  clearBtn,
  attachBtn,
  fileInput,
  btnSummarize,
  btnRewrite,
  btnTranslate,
  btnGenerate,
  btnSave
});


// === PANEL TOGGLE ===
toggle.addEventListener("click", () => {
  const active = panel.classList.toggle("active");
  toggle.textContent = active ? "‹" : "›";
  panel.setAttribute("aria-hidden", !active);
});

// === MODE SWITCH ===
modeButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    modeButtons.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentMode = btn.dataset.mode;
    prompt.placeholder = ({
      summarize: "Paste or select text to summarize...",
      rewrite: "Paste text to rewrite...",
      translate: "Paste text to translate...",
      code: "Describe code to generate or explain...",
      image: "Describe image to generate...",
      check: "Paste text to analyze (AI detection)..."
    })[currentMode];
  });
});

// === FILE ATTACHMENT ===
attachBtn.addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.type.startsWith("image/")) {
    appendMessage("user", `[📷 Image attached: ${file.name}]`);
  } else {
    const reader = new FileReader();
    reader.onload = () => {
      prompt.value = reader.result;
      appendMessage("user", `[📄 File loaded: ${file.name}]`);
    };
    reader.readAsText(file);
  }
});

// === MESSAGE UTILITIES ===
function appendMessage(role, text) {
  const div = document.createElement("div");
  div.className = `msg ${role === "user" ? "user" : "ai"}`;
  div.innerHTML = text.replace(/\n/g, "<br>");
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
  return div;
}

function escapeHtml(str) {
  return ("" + str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}
function escapeHtmlShort(s, n = 100) {
  const t = s.length > n ? s.slice(0, n) + "..." : s;
  return escapeHtml(t);
}

// === PAGE CONTEXT FETCH ===
async function getPageContext() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url) return null;
    if (tab.url.startsWith("chrome://") || tab.url.includes("chrome.google.com/webstore")) return null;
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        try {
          const sel = window.getSelection().toString() || "";
          let surrounding = "";
          if (sel) {
            let node = window.getSelection().anchorNode;
            while (node && node.nodeType !== Node.ELEMENT_NODE) node = node.parentElement;
            const p = node ? (node.closest("p") || node.closest("div") || node) : null;
            surrounding = p ? p.innerText : "";
          } else {
            const p = document.querySelector("p");
            surrounding = p ? p.innerText : "";
          }
          return { selection: sel, surrounding, title: document.title, url: window.location.href };
        } catch {
          return { selection: "", surrounding: "", title: document.title, url: window.location.href };
        }
      }
    });
    return results?.[0]?.result || null;
  } catch (err) {
    console.warn("Context fetch failed:", err);
    return null;
  }
}

// === STREAMING SUPPORT ===
async function streamWrite(el, text) {
  el.textContent = "";
  for (let i = 0; i < text.length; i++) {
    el.textContent += text[i];
    if (i % 6 === 0) await new Promise(r => setTimeout(r, 10));
  }
}

// === CALL PROXY (with streaming if available) ===
async function callProxy(mode, payload, aiEl) {
  const url = `${PROXY_BASE}/api/${mode}`;
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  // --- Streaming (OpenAI only)
  if (payload.options.provider === "openai" && resp.body) {
    const reader = resp.body.getReader();
    const decoder = new TextDecoder("utf-8");
    aiEl.textContent = "";
    let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const chunks = buffer.split("\n\n");
      buffer = chunks.pop();
      for (const chunk of chunks) {
        if (chunk.startsWith("data: ")) {
          const dataStr = chunk.replace("data: ", "").trim();
          if (dataStr === "[DONE]") break;
          try {
            const data = JSON.parse(dataStr);
            const token = data?.choices?.[0]?.delta?.content;
            if (token) aiEl.textContent += token;
          } catch {}
        }
      }
      messages.scrollTop = messages.scrollHeight;
    }
    return;
  }

  // --- Non-streaming fallback
  const j = await resp.json();
  return j;
}

// === HANDLER (shared for toolbar + send) ===
async function handleAI(mode, textInput) {
  const ctx = await getPageContext();
  const text = textInput || ctx?.selection || ctx?.surrounding || "";
  if (!text) return appendMessage("ai", "⚠️ No text provided or selected.");

  appendMessage("user", `<strong>${mode}:</strong> ${escapeHtmlShort(text, 200)}`);
  const aiEl = appendMessage("ai", "Thinking...");

  const stored = await chrome.storage.sync.get({
    provider: providerSelect.value,
    geminiKey: "",
    openaiKey: ""
  });
  const options = {
    provider: stored.provider || providerSelect.value,
    tone: toneSelect.value,
    length: lengthSelect.value,
    stream: true
  };

  const payload = { text, options };
  const result = await callProxy(mode, payload, aiEl);
  if (!result) return;

  let out = "";
  if (options.provider === "openai" && result?.choices) {
    out = result.choices?.[0]?.message?.content || "";
  } else {
    out = result?.summary || result?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }

  if (out) await streamWrite(aiEl, out);
}

// === TOOLBAR BUTTONS ===
btnSummarize?.addEventListener("click", () => handleAI("summarize", prompt.value.trim()));
btnRewrite?.addEventListener("click", () => handleAI("rewrite", prompt.value.trim()));
btnTranslate?.addEventListener("click", () => handleAI("translate", prompt.value.trim()));
btnGenerate?.addEventListener("click", () => handleAI("image", prompt.value.trim()));

// === SAVE NOTE ===
btnSave?.addEventListener("click", async () => {
  const lastUser = Array.from(messages.querySelectorAll(".user")).pop()?.textContent || prompt.value.trim();
  const ctx = await getPageContext();
  const note = { text: lastUser, url: ctx?.url, title: ctx?.title, created: new Date().toISOString() };
  const { notes = [] } = await chrome.storage.local.get({ notes: [] });
  notes.unshift(note);
  await chrome.storage.local.set({ notes });
  appendMessage("ai", "✅ Saved to notes.");
});

// === MAIN SEND BUTTON ===
sendBtn.addEventListener("click", async () => {
  const text = prompt.value.trim();
  if (!text) return;
  prompt.value = "";
  await handleAI(currentMode, text);
});

// === CLEAR CHAT ===
clearBtn.addEventListener("click", () => { messages.innerHTML = ""; });

// === KEYBOARD SHORTCUT (Ctrl+Enter) ===
prompt.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") sendBtn.click();
});

*/


// === UI ELEMENTS ===
const toggle = document.getElementById("toggle-button");
const panel = document.getElementById("ai-panel");
const modeButtons = document.querySelectorAll(".modes .mode");
const messages = document.getElementById("messages");
const prompt = document.getElementById("prompt");
const sendBtn = document.getElementById("sendBtn");
const clearBtn = document.getElementById("clearBtn");
const attachBtn = document.getElementById("attachBtn");
const fileInput = document.getElementById("fileInput");
const providerSelect = document.getElementById("provider-select");
const toneSelect = document.getElementById("tone-select");
const lengthSelect = document.getElementById("length-select");

// Toolbar buttons
const btnSummarize = document.getElementById("summarize");
const btnRewrite = document.getElementById("rewrite");
const btnTranslate = document.getElementById("translate");
const btnGenerate = document.getElementById("generate");
const btnSave = document.getElementById("save");

let currentMode = "summarize";
const PROXY_BASE = "http://localhost:8080";

// === PANEL TOGGLE ===
toggle.addEventListener("click", () => {
  const active = panel.classList.toggle("active");
  toggle.textContent = active ? "‹" : "›";
  panel.setAttribute("aria-hidden", !active);
});

// === MODE SWITCH ===
modeButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    modeButtons.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentMode = btn.dataset.mode;
    prompt.placeholder = {
      summarize: "Paste or select text to summarize...",
      rewrite: "Paste text to rewrite...",
      translate: "Paste text to translate...",
      generate: "Describe image to generate...",
      save: "Enter note to save..."
    }[currentMode];
  });
});

// === FILE ATTACHMENT ===
attachBtn.addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.type.startsWith("image/")) {
    appendMessage("user", `[📷 Image attached: ${file.name}]`);
  } else {
    const reader = new FileReader();
    reader.onload = () => {
      prompt.value = reader.result;
      appendMessage("user", `[📄 File loaded: ${file.name}]`);
    };
    reader.readAsText(file);
  }
});

// === MESSAGE UTILITIES ===
function appendMessage(role, text) {
  const div = document.createElement("div");
  div.className = `msg ${role === "user" ? "user" : "ai"}`;
  div.innerHTML = text.replace(/\n/g, "<br>");
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
  return div;
}

function escapeHtml(str) {
  return ("" + str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

function escapeHtmlShort(s, n = 100) {
  const t = s.length > n ? s.slice(0, n) + "..." : s;
  return escapeHtml(t);
}

// === PAGE CONTEXT FETCH (via content script) ===
async function getPageContext() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url) return null;
    if (tab.url.startsWith("chrome://") || tab.url.includes("chrome.google.com/webstore")) return null;

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        return window.__gemini_getPageContext?.() || null;
      }
    });

    return results?.[0]?.result || null;
  } catch (err) {
    console.warn("Context fetch failed:", err);
    return null;
  }
}

// === STREAMING SUPPORT ===
async function streamWrite(el, text) {
  el.textContent = "";
  for (let i = 0; i < text.length; i++) {
    el.textContent += text[i];
    if (i % 6 === 0) await new Promise(r => setTimeout(r, 10));
  }
}

// === CALL PROXY ===
async function callProxy(mode, payload, aiEl) {
  const url = `${PROXY_BASE}/api/${mode}`;
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (payload.options.provider === "openai" && resp.body) {
    const reader = resp.body.getReader();
    const decoder = new TextDecoder("utf-8");
    aiEl.textContent = "";
    let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const chunks = buffer.split("\n\n");
      buffer = chunks.pop();
      for (const chunk of chunks) {
        if (chunk.startsWith("data: ")) {
          const dataStr = chunk.replace("data: ", "").trim();
          if (dataStr === "[DONE]") break;
          try {
            const data = JSON.parse(dataStr);
            const token = data?.choices?.[0]?.delta?.content;
            if (token) aiEl.textContent += token;
          } catch {}
        }
      }
      messages.scrollTop = messages.scrollHeight;
    }
    return;
  }

  const j = await resp.json();
  return j;
}

// === HANDLE AI REQUEST ===
async function handleAI(mode, textInput) {
  const ctx = await getPageContext();
  const text = textInput || ctx?.selection || ctx?.surrounding || "";
  if (!text) return appendMessage("ai", "⚠️ No text provided or selected.");

  appendMessage("user", `<strong>${mode}:</strong> ${escapeHtmlShort(text, 200)}`);
  const aiEl = appendMessage("ai", "Thinking...");

  const stored = await chrome.storage.sync.get({
    provider: providerSelect.value,
    geminiKey: "",
    openaiKey: ""
  });

  const options = {
    provider: stored.provider || providerSelect.value,
    tone: toneSelect.value,
    length: lengthSelect.value,
    stream: true
  };

  const payload = { text, options };
  const result = await callProxy(mode, payload, aiEl);
  if (!result) return;

  let out = "";
  if (options.provider === "openai" && result?.choices) {
    out = result.choices?.[0]?.message?.content || "";
  } else {
    out = result?.summary || result?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }

  if (out) await streamWrite(aiEl, out);
}

// === TOOLBAR BUTTONS ===
btnSummarize?.addEventListener("click", () => handleAI("summarize", prompt.value.trim()));
btnRewrite?.addEventListener("click", () => handleAI("rewrite", prompt.value.trim()));
btnTranslate?.addEventListener("click", () => handleAI("translate", prompt.value.trim()));
btnGenerate?.addEventListener("click", () => handleAI("generate", prompt.value.trim()));

// === SAVE NOTE ===
btnSave?.addEventListener("click", async () => {
  const lastUser = Array.from(messages.querySelectorAll(".user")).pop()?.textContent || prompt.value.trim();
  const ctx = await getPageContext();
  const note = { text: lastUser, url: ctx?.url, title: ctx?.title, created: new Date().toISOString() };
  const { notes = [] } = await chrome.storage.local.get({ notes: [] });
  notes.unshift(note);
  await chrome.storage.local.set({ notes });
  appendMessage("ai", "✅ Saved to notes.");
});

// === MAIN SEND BUTTON ===
sendBtn.addEventListener("click", async () => {
  const text = prompt.value.trim();
  if (!text) return;
  prompt.value = "";
  await handleAI(currentMode, text);
});

// === CLEAR CHAT ===
clearBtn.addEventListener("click", () => { messages.innerHTML = ""; });

// === KEYBOARD SHORTCUT (Ctrl+Enter) ===
prompt.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") sendBtn.click();
});
