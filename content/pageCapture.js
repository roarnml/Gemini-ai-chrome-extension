// content/pageCapture.js
(() => {
  if (window.__geminiPageCaptureAttached) return;
  window.__geminiPageCaptureAttached = true;

  /**
   * getPageContext()
   * Returns the selected text, its surrounding paragraph,
   * page title, and current URL.
   */
  function getPageContext() {
    try {
      const selection = window.getSelection().toString() || "";
      const location = window.location.href || "";
      const title = document.title || "";
      let surrounding = "";

      if (selection) {
        const sel = window.getSelection();
        if (sel.rangeCount > 0) {
          const range = sel.getRangeAt(0);
          let node = range.startContainer;
          while (node && node.nodeType !== Node.ELEMENT_NODE)
            node = node.parentElement;
          if (node) {
            const p = node.closest("p") || node.closest("div") || node;
            surrounding = p ? p.innerText : "";
          }
        }
      } else {
        // fallback: first paragraph text on page
        const p = document.querySelector("p");
        surrounding = p ? p.innerText : "";
      }

      return { selection, surrounding, title, url: location };
    } catch (err) {
      return {
        selection: "",
        surrounding: "",
        title: document.title || "",
        url: window.location.href || "",
      };
    }
  }

  // Expose globally so panel scripts or background can call it via chrome.scripting
  window.__gemini_getPageContext = getPageContext;

  /**
   * Listen for background messages (e.g., LOCAL_SUMMARY)
   * and forward them to the Gemini panel iframe if it exists.
   */
  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg) return;
    if (msg.type === "LOCAL_SUMMARY") {
      const iframe = document.querySelector("#gemini-panel");
      if (iframe && iframe.contentWindow) {
        iframe.contentWindow.postMessage(
          { type: "LOCAL_SUMMARY", payload: msg },
          "*",
        );
      }
    }
  });

  /**
   * Notify iframe when user selects text on the page.
   * Useful for real-time highlighting or quick summarization triggers.
   */
  document.addEventListener("mouseup", () => {
    const sel = window.getSelection()?.toString()?.trim();
    if (sel) {
      const iframe = document.querySelector("#gemini-panel");
      if (iframe && iframe.contentWindow) {
        iframe.contentWindow.postMessage(
          { type: "PAGE_SELECTION", text: sel },
          "*",
        );
      }
    }
  });
})();
