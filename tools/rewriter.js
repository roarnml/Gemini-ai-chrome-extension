// tools/rewriter.js
// Rewrites or generates text with tone/style control using the Gemini API.

export async function runRewriter(inputText, options = {}) {
  const { tone = "neutral", mode = "rewrite" } = options; // mode: "rewrite" or "write"
  try {
    if (!inputText || inputText.trim() === "") {
      throw new Error("Input text cannot be empty.");
    }

    console.log(`✍️ Running Gemini ${mode === "write" ? "Writer" : "Rewriter"} (${tone} tone) on:`, inputText.slice(0, 80) + "...");

    // Load API key from chrome.storage.local
    const { geminiApiKey: apiKey } = await chrome.storage.local.get("geminiApiKey");
    if (!apiKey) throw new Error("Gemini API key not found in chrome.storage.local");

    const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent";

    // Dynamic prompt for mode and tone
    let promptText = "";
    let temperature = 0.6;
    let maxOutputTokens = 500;

    if (mode === "write") {
      promptText = `Write something creative, clear, and professional based on:\n${inputText}`;
      temperature = 0.8;
      maxOutputTokens = 600;
    } else {
      const stylePrompt = {
        neutral: "Rewrite naturally with improved flow and clarity.",
        formal: "Rewrite in a formal, professional tone suitable for reports or academic writing.",
        casual: "Rewrite casually as if speaking to a friend, but still polished.",
        creative: "Rewrite with expressive and imaginative phrasing while preserving meaning.",
        persuasive: "Rewrite in a confident and persuasive manner to influence readers."
      }[tone] || "Rewrite naturally with improved flow and clarity.";

      promptText = `You are a professional rewriter. ${stylePrompt}
Keep the original meaning intact but enhance sentence flow, grammar, and tone.

Return your response in this structured format:
1. **Rewritten Text:** <your rewritten version>
2. **Highlights:** Briefly list what was improved (e.g., clarity, tone, readability).

Original Text:
${inputText}`;
    }

    const payload = {
      contents: [
        { parts: [{ text: promptText }] }
      ],
      generationConfig: { temperature, maxOutputTokens },
    };

    const response = await fetch(`${url}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`❌ Gemini ${mode === "write" ? "Writer" : "Rewriter"} API failed:`, errorText);
      throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const outputText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "⚠️ No text generated.";

    console.log(`✅ Gemini ${mode === "write" ? "Writer" : "Rewriter"} output received.`);

    // For rewrite mode, extract structured sections; otherwise return full output
    let rewrittenText = outputText;
    let highlights = mode === "rewrite"
      ? (outputText.match(/\*\*Rewritten Text:\*\*([\s\S]*?)(?=\*\*Highlights|\Z)/i)?.[1]?.trim() || outputText)
      : outputText;
    if (mode === "rewrite") {
      highlights = outputText.match(/\*\*Highlights:\*\*([\s\S]*)/i)?.[1]?.trim() || "No highlights provided.";
    }

    return {
      tool: mode === "write" ? "writer" : "rewriter",
      mode,
      tone,
      rewrittenText,
      highlights,
      original: inputText,
      rawOutput: outputText,
      timestamp: new Date().toISOString(),
    };

  } catch (error) {
    console.error(`❌ run${mode === "write" ? "Writer" : "Rewriter"} error:`, error);
    return {
      tool: mode === "write" ? "writer" : "rewriter",
      mode,
      tone,
      rewrittenText: inputText,
      highlights: "Error occurred during processing.",
      rawOutput: `⚠️ ${error.message}`,
      timestamp: new Date().toISOString(),
    };
  }
}
