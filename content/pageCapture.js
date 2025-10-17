// content/pageCapture.js
// Returns selection, surrounding paragraph, page title and url
(() => {
  // Expose a function that we can call via chrome.scripting.executeScript from panel
  function getPageContext() {
    try {
      const selection = window.getSelection().toString() || "";
      const location = window.location.href || "";
      const title = document.title || "";
      // Find the nearest paragraph for the selection
      let surrounding = "";
      if (selection) {
        const sel = window.getSelection();
        if (sel.rangeCount > 0) {
          const range = sel.getRangeAt(0);
          let node = range.startContainer;
          while (node && node.nodeType !== Node.ELEMENT_NODE) node = node.parentElement;
          if (node) {
            const p = node.closest("p") || node.closest("div") || node;
            surrounding = p ? p.innerText : "";
          }
        }
      } else {
        // fallback: first paragraph on page
        const p = document.querySelector("p");
        surrounding = p ? p.innerText : "";
      }

      return { selection, surrounding, title, url: location };
    } catch (err) {
      return { selection: "", surrounding: "", title: document.title || "", url: window.location.href || "" };
    }
  }

  // Make the function available in the page context
  window.__gemini_getPageContext = getPageContext;
})();
