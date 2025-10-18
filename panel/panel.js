// panel.js
document.addEventListener("DOMContentLoaded", () => {
  console.log("Panel loaded");

  const chatBox = document.getElementById("messages");
  const input = document.getElementById("chat-input");
  const sendBtn = document.getElementById("send-btn");
  const micBtn = document.getElementById("mic-btn");
  const quickActions = document.getElementById("quick-actions");

  const MOCK_DELAY = 800;
  const MOCK_TYPING_SPEED = 30;

  const MOCK_RESPONSES = {
    summarize: "Here’s a concise summary of your text.",
    rewrite: "Here’s a rewritten version that improves flow and tone.",
    explain: "Here’s a simple explanation: this concept breaks down complex ideas into easy-to-grasp parts.",
    default: "I’m simulating a response. The real AI will appear once backend is connected."
  };

  // === Append message ===
  function appendMessage(text, sender = "user") {
    if (!chatBox) return console.error("chatBox not found");
    const msg = document.createElement("div");
    msg.classList.add("msg", sender, "fade-in");
    msg.innerText = text;
    chatBox.appendChild(msg);
    chatBox.scrollTo({ top: chatBox.scrollHeight, behavior: "smooth" });
  }

  // === Typing animation ===
  function typeMessage(text) {
    return new Promise((resolve) => {
      if (!chatBox) return resolve(console.error("chatBox missing"));
      const msg = document.createElement("div");
      msg.classList.add("msg", "ai", "fade-in");
      chatBox.appendChild(msg);

      let i = 0;
      const interval = setInterval(() => {
        msg.textContent += text.charAt(i);
        i++;
        chatBox.scrollTo({ top: chatBox.scrollHeight, behavior: "smooth" });
        if (i >= text.length) {
          clearInterval(interval);
          speakResponse(text);
          resolve();
        }
      }, MOCK_TYPING_SPEED);
    });
  }

  // === Mock AI send logic ===
  async function handleSend(textFromBtn = null) {
    const text = textFromBtn || input.value.trim();
    if (!text) return;

    appendMessage(text, "user");
    input.value = "";

    await new Promise((r) => setTimeout(r, MOCK_DELAY));

    let response;
    const lower = text.toLowerCase();
    if (lower.includes("summarize")) response = MOCK_RESPONSES.summarize;
    else if (lower.includes("rewrite")) response = MOCK_RESPONSES.rewrite;
    else if (lower.includes("explain")) response = MOCK_RESPONSES.explain;
    else response = MOCK_RESPONSES.default;

    await typeMessage(response);
  }

  // === Button bindings ===
  sendBtn.addEventListener("click", () => handleSend());
  input.addEventListener("keydown", (e) => e.key === "Enter" && handleSend());
  quickActions.querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => handleSend(b.innerText))
  );

  // === Speech synthesis ===
  function speakResponse(text) {
    if (!("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 1;
    utterance.pitch = 1;
    speechSynthesis.speak(utterance);
  }

  // === Welcome message ===
  typeMessage("👋 Hi! I’m Gemini Assistant (mock mode). You can type, click a quick action, or talk to me!");
});

// === Sliding Panels ===
const panels = {
  profile: document.getElementById("profile-panel"),
  parameters: document.getElementById("parameters-panel"),
  history: document.getElementById("history-panel"),
};
const mainChat = document.getElementById("main-chat");

function openPanel(panel) {
  mainChat.style.display = "none";
  Object.values(panels).forEach((p) => (p.classList.remove("active")));
  panels[panel].classList.add("active");
}

function closePanels() {
  mainChat.style.display = "flex";
  Object.values(panels).forEach((p) => (p.classList.remove("active")));
}

document.getElementById("profile-btn").addEventListener("click", () => openPanel("profile"));
document.getElementById("parameters-btn").addEventListener("click", () => openPanel("parameters"));
document.getElementById("history-btn").addEventListener("click", () => openPanel("history"));

document.querySelectorAll(".back-btn").forEach((btn) =>
  btn.addEventListener("click", closePanels)
);
