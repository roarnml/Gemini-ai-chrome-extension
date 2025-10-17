// popup.js
const q = document.getElementById('query');
const res = document.getElementById('result');

// Handle Summarize button
document.getElementById('summarize').addEventListener('click', async () => {
  res.textContent = 'Working...';
  const text = q.value.trim();
  if (!text) {
    res.textContent = 'Please enter text or select text on page.';
    return;
  }

  // Load user preferences from storage
  const settings = await chrome.storage.sync.get({
    model: 'summarizer',
    tone: 'neutral',
    summaryLength: 'medium',
    language: 'en',
  });

  chrome.runtime.sendMessage(
    {
      type: 'FETCH_SUMMARY',
      text,
      model: settings.model,
      tone: settings.tone,
      length: settings.summaryLength,
      lang: settings.language,
    },
    (resp) => {
      if (resp?.ok) res.textContent = resp.summary;
      else res.textContent = 'Error: ' + (resp?.error || 'unknown');
    }
  );
});

// Quick web search
document.getElementById('search').addEventListener('click', () => {
  const qv = encodeURIComponent(q.value.trim() || '');
  const url = `https://duckduckgo.com/?q=${qv}`;
  chrome.tabs.create({ url });
});

// Prefill popup with selected text from active tab
(async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const url = tab?.url || "";

    // Restricted Chrome/Edge/internal URLs
    const restricted =
      url.startsWith("chrome://") ||
      url.startsWith("edge://") ||
      url.startsWith("chrome-extension://") ||
      url.includes("chrome.google.com/webstore");

    if (restricted) {
      console.log("⚠️ Prefill skipped: restricted page ->", url);
      res.textContent = "Text prefill unavailable on this page.";
      return;
    }

    // Try executing script on normal web pages
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => window.getSelection().toString(),
    });

    const selectedText = result?.result?.trim();
    if (selectedText) {
      q.value = selectedText;
    } else {
      console.log("No text selected, checking clipboard...");
      // Optional: try clipboard fallback
      try {
        const clip = await navigator.clipboard.readText();
        if (clip) q.value = clip.trim();
      } catch {
        console.log("Clipboard not available.");
      }
    }
  } catch (err) {
    if (
      String(err).includes("Cannot access") ||
      String(err).includes("extensions gallery")
    ) {
      console.log("Prefill skipped on restricted tab.");
    } else {
      console.warn("Selection prefill failed:", err);
    }
  }
})();
