(() => {
  // Prevent double-injection
  if (window.__geminiTriggerLoaded) return;
  window.__geminiTriggerLoaded = true;

  const PANEL_WIDTH = 600; // keep in sync with your panel.css or change as needed

  // === Create floating button ===
  const btn = document.createElement("div");
  btn.id = "gemini-toggle";
  btn.innerHTML = "›";
  Object.assign(btn.style, {
    position: "fixed",
    top: "50%",
    right: "0",
    transform: "translateY(-50%)",
    width: "28px",
    height: "48px",
    lineHeight: "48px",
    textAlign: "center",
    background: "rgba(0,0,0,0.4)",
    color: "#fff",
    fontSize: "22px",
    fontWeight: "bold",
    cursor: "pointer",
    borderRadius: "6px 0 0 6px",
    zIndex: "2147483647",
    transition: "all 0.25s ease-in-out",
    userSelect: "none",
  });
  document.body.appendChild(btn);

  // === Create chatbot panel (div container) ===
  const panel = document.createElement("div");
  panel.id = "gemini-panel";
  Object.assign(panel.style, {
    position: "fixed",
    top: "0",
    right: "0",
    width: `${PANEL_WIDTH}px`,
    height: "100vh",
    background: "#fff",
    boxShadow: "-2px 0 10px rgba(0,0,0,0.2)",
    transform: "translateX(100%)",
    transition: "transform 0.3s ease-in-out",
    zIndex: "2147483646",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  });

  // === Chatbot iframe (load from extension origin to bypass CSP) ===
  const iframe = document.createElement("iframe");
  // load extension resource directly (must be declared in web_accessible_resources)
  iframe.src = chrome.runtime.getURL("panel/panel.html");
  Object.assign(iframe.style, {
    width: "100%",
    height: "100%",
    border: "none",
    flexGrow: "1",
    background: "transparent",
  });

  // graceful fallback if iframe can't load
  iframe.addEventListener("error", () => {
    const fallback = document.createElement("div");
    fallback.style.cssText = "padding:16px;font-family:system-ui,Segoe UI,Arial; color:#111";
    fallback.innerHTML =
      "<h3>Failed to load assistant</h3><p>Extension resource could not be loaded.</p>";
    panel.innerHTML = "";
    panel.appendChild(fallback);
  });

  panel.appendChild(iframe);
  document.body.appendChild(panel);

  // === Button hover effect ===
  btn.addEventListener("mouseenter", () => {
    btn.style.right = "2px";
    btn.style.background = "rgba(0,0,0,0.75)";
  });
  btn.addEventListener("mouseleave", () => {
    // only reset to 0 if panel isn't active
    if (!panel.classList.contains("active")) {
      btn.style.right = "0";
      btn.style.background = "rgba(0,0,0,0.4)";
    } else {
      // keep the shifted position/color when open
      btn.style.background = "rgba(0,0,0,0.75)";
    }
  });

  // === Restore persistent state ===
  chrome.storage.local.get({ geminiPanelOpen: false }, (res) => {
    try {
      if (res?.geminiPanelOpen) {
        panel.classList.add("active");
        panel.style.transform = "translateX(0)";
        btn.innerHTML = "‹";
        btn.style.right = `${PANEL_WIDTH}px`;
        // also push page content if desired
        document.body.style.marginRight = `${PANEL_WIDTH}px`;
      }
    } catch (err) {
      console.warn("Failed to restore panel state:", err);
    }
  });

  // === Toggle logic (upgraded) ===
  btn.addEventListener("click", () => {
    const isActive = panel.classList.toggle("active");

    if (isActive) {
      panel.style.transform = "translateX(0)";
      btn.innerHTML = "‹";
      btn.style.right = `${PANEL_WIDTH}px`; // shift button inward with panel
      // optionally shift page content so the panel doesn't cover it
      document.body.style.transition = "margin-right 0.3s ease-in-out";
      document.body.style.marginRight = `${PANEL_WIDTH}px`;
    } else {
      panel.style.transform = "translateX(100%)";
      btn.innerHTML = "›";
      btn.style.right = "0";
      document.body.style.marginRight = "";
    }

    // persist state
    try {
      chrome.storage.local.set({ geminiPanelOpen: isActive });
    } catch (err) {
      console.warn("Failed to save panel state:", err);
    }
  });

  // Optional: keyboard shortcut Alt+G to toggle the panel
  document.addEventListener("keydown", (e) => {
    if (e.altKey && e.key.toLowerCase() === "g") {
      btn.click();
    }
  });

  // Safety: if the page navigates in single-page apps, keep the toggle injected
  // (no-op here, but ensures the sentinel exists)
  window.addEventListener("beforeunload", () => {
    // nothing to clean up — sentinel persists per page load
  });
})();
