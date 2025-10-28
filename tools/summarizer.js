// tools/summarizer.js
// Summarizes text using Gemini API with multiple styles: bullet, paragraph, executive, keyword, or auto.

export async function runSummarizer(inputText, style = "bullet") {
  try {
    if (!inputText || inputText.trim() === "") {
      throw new Error("Input text cannot be empty.");
    }

    console.log("🧩 Running Gemini Summarizer on:", inputText.slice(0, 100) + "...");

    // Load API key from chrome.storage.local
    const { geminiApiKey: apiKey } = await chrome.storage.local.get("geminiApiKey");
    if (!apiKey) throw new Error("Summarizer API key not found in chrome.storage.local");

    const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent";

    // Style-based prompts
    const stylePrompts = {
      bullet: "Summarize the text into clear, concise bullet points.",
      paragraph: "Write a short, cohesive paragraph summary.",
      executive: "Provide an executive summary focusing on insights, outcomes, and implications.",
      keyword: "List the key topics, entities, and themes from the text.",
      auto: "Choose the most suitable summarization style based on the content length and tone.",
    };

    const selectedPrompt = stylePrompts[style] || stylePrompts.bullet;

    const payload = {
      contents: [
        {
          parts: [
            {
              text: `You are a professional summarization assistant.
${selectedPrompt}

Text:
${inputText}`,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.5,
        maxOutputTokens: 500,
      },
    };

    const response = await fetch(`${url}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("❌ Gemini Summarizer API failed:", errorText);
      throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const rawOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "⚠️ No summary generated.";

    return {
      tool: "summarizer",
      style,
      summary: rawOutput,
      original: inputText,
      rawOutput,
      timestamp: new Date().toISOString(),
    };

  } catch (error) {
    console.error("❌ runSummarizer error:", error);
    return {
      tool: "summarizer",
      style,
      summary: inputText,
      rawOutput: `⚠️ Error: ${error.message}`,
      timestamp: new Date().toISOString(),
    };
  }
}

export default { runSummarizer };
