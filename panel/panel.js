// panel.js
/*document.addEventListener("DOMContentLoaded", () => {
  console.log("Panel loaded ✅");

  const chatBox = document.getElementById("messages");
  const input = document.getElementById("chat-input");
  const sendBtn = document.getElementById("send-btn");
  const micBtn = document.getElementById("mic-btn");
  const quickActions = document.getElementById("quick-actions");
  const aiStatus = document.getElementById("ai-status");

  const MOCK_TYPING_SPEED = 30;

  // --- Intent detection (simple heuristic) ---
  function detectIntent(text) {
    const lower = text.toLowerCase();
    if (lower.includes("summarize") || lower.includes("summary")) return "summarizer";
    if (lower.includes("rewrite") || lower.includes("paraphrase")) return "rewriter";
    if (lower.includes("proofread") || lower.includes("grammar")) return "proofreader";
    if (lower.includes("write") || lower.includes("generate")) return "writer";
    return "general"; // fallback
  }

  // --- Append message ---
  function appendMessage(text, sender = "user") {
    const msg = document.createElement("div");
    msg.classList.add("msg", sender, "fade-in");
    msg.innerText = text;
    chatBox.appendChild(msg);
    chatBox.scrollTo({ top: chatBox.scrollHeight, behavior: "smooth" });
  }

  // --- Typing animation ---
  async function typeMessage(text) {
    const msg = document.createElement("div");
    msg.classList.add("msg", "ai", "fade-in");
    chatBox.appendChild(msg);

    for (let i = 0; i < text.length; i++) {
      msg.textContent += text.charAt(i);
      chatBox.scrollTo({ top: chatBox.scrollHeight, behavior: "smooth" });
      await new Promise(r => setTimeout(r, MOCK_TYPING_SPEED));
    }

    speakResponse(text);
  }

  // --- Voice Output ---
  function speakResponse(text) {
    if (!("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 1;
    utterance.pitch = 1;
    window.speechSynthesis.cancel(); // prevent overlap
    window.speechSynthesis.speak(utterance);
  }

  // --- Handle send ---
  async function handleSend(textFromBtn = null) {
    const text = textFromBtn || input.value.trim();
    if (!text) return;

    appendMessage(text, "user");
    input.value = "";

    const typingEl = document.createElement("div");
    typingEl.classList.add("msg", "ai", "typing");
    typingEl.textContent = "Thinking...";
    chatBox.appendChild(typingEl);

    aiStatus.style.display = "block";
    aiStatus.textContent = "Analyzing intent...";

    try {
      const intent = detectIntent(text);
      aiStatus.textContent = `Running ${intent} tool...`;

      const response = await new Promise((resolve, reject) => {
        chrome.runtime.sendMessage({ action: "run-ai-tool", text, intent }, (res) => {
          if (chrome.runtime.lastError) return reject(chrome.runtime.lastError);
          if (res?.error) return reject(new Error(res.error));
          resolve(res.output || res.result || "No response received.");
        });
      });

      typingEl.remove();
      await typeMessage(response);
    } catch (err) {
      typingEl.remove();
      await typeMessage(`❌ Error: ${err.message}`);
    } finally {
      aiStatus.style.display = "none";
    }
  }

  // --- Mic Input ---
  micBtn.addEventListener("click", async () => {
    try {
      const recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
      recognition.lang = "en-US";
      recognition.onresult = (e) => {
        input.value = e.results[0][0].transcript;
        handleSend();
      };
      recognition.start();
    } catch (err) {
      typeMessage("🎙️ Microphone access denied or unavailable.");
    }
  });

  // --- Buttons ---
  sendBtn.addEventListener("click", () => handleSend());
  input.addEventListener("keydown", (e) => e.key === "Enter" && handleSend());
  quickActions?.querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => handleSend(b.innerText))
  );

  // --- Panels ---
  const panels = {
    profile: document.getElementById("profile-panel"),
    parameters: document.getElementById("parameters-panel"),
    history: document.getElementById("history-panel"),
  };
  const mainChat = document.getElementById("main-chat");

  function openPanel(panel) {
    mainChat.style.display = "none";
    Object.values(panels).forEach((p) => p.classList.remove("active"));
    panels[panel].classList.add("active");
  }

  function closePanels() {
    mainChat.style.display = "flex";
    Object.values(panels).forEach((p) => p.classList.remove("active"));
  }

  document.getElementById("profile-btn")?.addEventListener("click", () => openPanel("profile"));
  document.getElementById("parameters-btn")?.addEventListener("click", () => openPanel("parameters"));
  document.getElementById("history-btn")?.addEventListener("click", () => openPanel("history"));
  document.querySelectorAll(".back-btn").forEach((btn) => btn.addEventListener("click", closePanels));

  // --- Welcome Message ---
  typeMessage("👋 Hi! I’m Gemini Assistant. I can summarize, rewrite, proofread, or create content for you.");
});
*/


// panel/panel.js
// Core UI logic for Gemini Assistant Panel

import { runTool } from "../tools/index.js";

/* -----------------------------
   DOM ELEMENTS
----------------------------- */
const chatWindow = document.getElementById("chat-window");
const userInput = document.getElementById("user-input");
const sendBtn = document.getElementById("send-btn");
const toolSelect = document.getElementById("tool-select");
const quickBtns = document.querySelectorAll(".toolbar button");

/* -----------------------------
   STATE
----------------------------- */
let isProcessing = false;

/* -----------------------------
   HELPERS
----------------------------- */

// Append message bubble
function appendMessage(sender, text) {
  const bubble = document.createElement("div");
  bubble.className = `chat-bubble ${sender}`;
  bubble.innerHTML = text.replace(/\n/g, "<br>");
  chatWindow.appendChild(bubble);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

// Typing indicator
function showTyping(status = true) {
  let existing = document.getElementById("typing-indicator");

  if (status) {
    if (!existing) {
      const typing = document.createElement("div");
      typing.id = "typing-indicator";
      typing.className = "chat-bubble ai typing";
      typing.textContent = "🤖 Thinking...";
      chatWindow.appendChild(typing);
      chatWindow.scrollTop = chatWindow.scrollHeight;
    }
  } else if (existing) {
    existing.remove();
  }
}

// Intent detection — determines which tool fits user input best
function detectIntent(text) {
  const lower = text.toLowerCase();

  if (/(summarize|summary|tl;dr|brief)/.test(lower)) return "summarizer";
  if (/(rewrite|rephrase|improve|enhance|paraphrase)/.test(lower)) return "rewriter";
  if (/(grammar|proofread|correct|fix|edit)/.test(lower)) return "proofreader";
  if (/(write|generate|compose|create)/.test(lower)) return "writer";
  return "writer"; // default fallback
}

/* -----------------------------
   CORE CHAT LOGIC
----------------------------- */
async function handleSend(inputText) {
  if (isProcessing || !inputText.trim()) return;

  isProcessing = true;
  appendMessage("user", inputText);
  userInput.value = "";
  showTyping(true);

  try {
    // 1️⃣ Detect or get selected tool
    const selectedTool = toolSelect.value;
    const toolToUse =
      selectedTool === "auto" ? detectIntent(inputText) : selectedTool;

    console.log(`🧠 Using tool: ${toolToUse}`);

    // 2️⃣ Run the appropriate AI tool
    const result = await runTool(toolToUse, inputText);

    showTyping(false);

    // 3️⃣ Format the output for readability
    let aiResponse = "";
    switch (toolToUse) {
      case "rewriter":
        aiResponse = `
          <strong>✍️ Rewritten Text:</strong><br>${result.rewrittenText}<br><br>
          <strong>Highlights:</strong><br>${result.highlights}
        `;
        break;
      case "proofreader":
        aiResponse = `
          <strong>Issues Found:</strong><br>${result.issues}<br><br>
          <strong>Suggestions:</strong><br>${result.suggestions}<br><br>
          <strong>Corrected Text:</strong><br>${result.correctedText}
        `;
        break;
      case "summarizer":
        aiResponse = `<strong>🧩 Summary:</strong><br>${result.output}`;
        break;
      case "writer":
      default:
        aiResponse = result.output || "⚠️ No response generated.";
        break;
    }

    appendMessage("ai", aiResponse);
  } catch (error) {
    showTyping(false);
    console.error("❌ Chat error:", error);
    appendMessage("ai", `⚠️ Error: ${error.message}`);
  } finally {
    isProcessing = false;
  }
}

/* -----------------------------
   EVENT LISTENERS
----------------------------- */

// Send button click
sendBtn.addEventListener("click", () => {
  const text = userInput.value.trim();
  handleSend(text);
});

// Press Enter to send
userInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    handleSend(userInput.value);
  }
});

// Quick action buttons (Summarize, Rewrite, Explain)
quickBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const text = userInput.value.trim();
    if (!text) {
      appendMessage("ai", "⚠️ Please enter some text first.");
      return;
    }

    const action = btn.dataset.action;
    handleSend(`${action} this: ${text}`);
  });
});

// Handle messages from SideToggle
window.addEventListener("message", (event) => {
  if (event.data === "toggle-chatbot") {
    document.body.classList.toggle("visible");
  }
});

/* -----------------------------
   INITIAL GREETING
----------------------------- */
appendMessage(
  "ai",
  "👋 Hello! I'm your Gemini Assistant. Type or paste text below, and I’ll help you write, rewrite, summarize, or proofread it."
);
