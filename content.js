// content.js
// Listens for messages from background/popup and displays a small overlay with the summary


chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'SUMMARIZE') {
        const text = msg.text || window.getSelection().toString();
        // Ask background to fetch summary (so we don't expose API key to page)
        chrome.runtime.sendMessage({ type: 'FETCH_SUMMARY', text }, (resp) => {
            if (resp?.ok) showOverlay(resp.summary);
            else showOverlay(resp?.error || 'Summary failed.');
        });
    }
});


function showOverlay(text) {
    // Remove existing
    const existing = document.getElementById('research-assistant-overlay');
    if (existing) existing.remove();


    const div = document.createElement('div');
    div.id = 'research-assistant-overlay';
    div.style.position = 'fixed';
    div.style.right = '20px';
    div.style.bottom = '20px';
    div.style.maxWidth = '360px';
    div.style.zIndex = 2147483647;
    div.style.boxShadow = '0 6px 18px rgba(0,0,0,0.2)';
    div.style.background = 'white';
    div.style.borderRadius = '8px';
    div.style.padding = '12px';
    div.style.fontFamily = 'Arial, sans-serif';


    div.innerHTML = `
        <strong>Summary</strong>
        <div style="margin-top:8px; white-space:pre-wrap;">${escapeHtml(text)}</div>
        <div style="text-align:right; margin-top:8px;"><button id="ra-close">Close</button></div>
    `;


    document.body.appendChild(div);
    document.getElementById('ra-close').addEventListener('click', () => div.remove());
}


function escapeHtml(unsafe) {
    return unsafe
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;');
}