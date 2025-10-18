// sideToggle.js
(() => {
  if (window.__geminiTriggerLoaded) return;
  window.__geminiTriggerLoaded = true;

  const PANEL_WIDTH = 460; // same as your CSS panel width

  // === Create floating arrow button ===
  const toggleBtn = document.createElement("div");
  toggleBtn.id = "gemini-toggle";
  toggleBtn.innerHTML = "›";
  Object.assign(toggleBtn.style, {
    position: "fixed",
    top: "50%",
    right: "0",
    transform: "translateY(-50%)",
    background: "#7c5cff",
    color: "#fff",
    fontSize: "1.6rem",
    fontWeight: "bold",
    padding: "8px 6px",
    borderRadius: "8px 0 0 8px",
    cursor: "pointer",
    boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
    zIndex: "2147483647",
    transition: "right 0.3s ease, background 0.3s",
  });
  document.body.appendChild(toggleBtn);

  // === Create hidden panel iframe ===
  const panel = document.createElement("iframe");
  panel.id = "gemini-panel";
  Object.assign(panel.style, {
    position: "fixed",
    top: "0",
    right: `-${PANEL_WIDTH}px`,
    width: `${PANEL_WIDTH}px`,
    height: "100%",
    border: "none",
    zIndex: "2147483646",
    boxShadow: "0 0 12px rgba(0,0,0,0.4)",
    transition: "right 0.3s ease",
    background: "transparent", // prevents white flash
  });
  panel.src = chrome.runtime.getURL("panel/panel.html");
  document.body.appendChild(panel);

  let open = false;

  // === Toggle open/close ===
  toggleBtn.addEventListener("click", () => {
    open = !open;

    if (open) {
      panel.style.right = "0";
      toggleBtn.innerHTML = "‹";

      // 👇 NEW LINE: Tell panel.js to reveal chatbot
      panel.contentWindow.postMessage("toggle-chatbot", "*");
    } else {
      panel.style.right = `-${PANEL_WIDTH}px`;
      toggleBtn.innerHTML = "›";
    }
  });
})();
