(() => {
  // 🧠 Prevent double injection
  if (window.__geminiPanelInjected) return;
  window.__geminiPanelInjected = true;

  // === Create the panel iframe ===
  const iframe = document.createElement("iframe");
  iframe.id = "gemini-ai-panel";

  // ✅ Load panel.html safely via srcdoc to bypass CSP
  fetch(chrome.runtime.getURL("panel/panel.html"))
    .then(res => res.text())
    .then(html => {
      iframe.srcdoc = html;
    })
    .catch(err => {
      console.error("Failed to load panel.html:", err);
      iframe.srcdoc = `
        <html><body style="font-family:sans-serif;padding:1rem;">
          <h2>⚠️ Failed to load Gemini Assistant</h2>
          <p>${String(err)}</p>
        </body></html>`;
    });

  // === Style the iframe (slide-in panel)
  Object.assign(iframe.style, {
    position: "fixed",
    top: "0",
    right: "0",
    width: "600px",
    height: "100vh",
    border: "none",
    zIndex: "2147483647",
    transform: "translateX(100%)",
    transition: "transform 0.35s ease-in-out",
    background: "white",
    boxShadow: "rgba(0, 0, 0, 0.2) -3px 0 8px",
  });

  // === Add it to the DOM
  document.documentElement.appendChild(iframe);

  // === Restore previous toggle state
  chrome.storage.local.get({ geminiPanelOpen: false }, ({ geminiPanelOpen }) => {
    if (geminiPanelOpen) iframe.style.transform = "translateX(0)";
  });

  // === Create the floating toggle button ===
  const btn = document.createElement("div");
  btn.id = "gemini-toggle";
  btn.textContent = "›";
  Object.assign(btn.style, {
    position: "fixed",
    top: "45%",
    right: "0",
    width: "28px",
    height: "72px",
    background: "rgba(0,0,0,0.5)",
    color: "#fff",
    fontWeight: "bold",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    borderRadius: "6px 0 0 6px",
    zIndex: "2147483648",
    userSelect: "none",
    fontSize: "22px",
    transition: "all 0.25s ease-in-out",
    backdropFilter: "blur(4px)",
  });
  document.documentElement.appendChild(btn);

  // === Button hover effect
  btn.addEventListener("mouseenter", () => (btn.style.background = "rgba(0,0,0,0.8)"));
  btn.addEventListener("mouseleave", () => (btn.style.background = "rgba(0,0,0,0.5)"));

  // === Toggle behavior
  btn.addEventListener("click", async () => {
    const isOpen = iframe.style.transform === "translateX(0px)" || iframe.style.transform === "translateX(0)";
    iframe.style.transform = isOpen ? "translateX(100%)" : "translateX(0)";
    btn.textContent = isOpen ? "›" : "‹";
    await chrome.storage.local.set({ geminiPanelOpen: !isOpen });

    // Optional: shift page content when open (like a real side panel)
    document.body.style.transition = "margin-right 0.35s ease-in-out";
    document.body.style.marginRight = isOpen ? "0" : "600px";
  });

  // === Optional keyboard shortcut: Alt+G to toggle ===
  document.addEventListener("keydown", e => {
    if (e.altKey && e.key.toLowerCase() === "g") btn.click();
  });
})();
