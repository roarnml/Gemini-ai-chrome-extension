// tools/promptRefiner.js
// Enhances, clarifies, and optimizes user prompts before sending to AI tools.

export async function refinePrompt(input, options = {}) {
  const { maxOutputTokens = 400, temperature = 0.5 } = options;
  try {
    if (!input || input.trim() === "") {
      throw new Error("Prompt text cannot be empty.");
    }

    console.log("✨ Refining prompt:", input.slice(0, 100) + "...");

    // Load API key from chrome.storage.local
    const { geminiApiKey: apiKey } = await chrome.storage.local.get("geminiApiKey");
    if (!apiKey) throw new Error("Prompt Refiner API key not found in chrome.storage.local");

    const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent";

    const payload = {
      contents: [
        {
          parts: [
            {
              text: `You are a prompt engineering assistant.
Your task is to refine the following user prompt to make it:
- Clear
- Specific
- Optimized for AI interpretation
Do not change its intent. Just rephrase it for better AI performance.

User Prompt:
${input}`,
            },
          ],
        },
      ],
      generationConfig: { temperature, maxOutputTokens },
    };

    const response = await fetch(`${url}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("❌ Prompt Refiner API error:", errText);
      throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const rawOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "⚠️ No refined output";

    return {
      tool: "promptRefiner",
      refinedPrompt: rawOutput,
      original: input,
      rawOutput,
      timestamp: new Date().toISOString(),
    };

  } catch (error) {
    console.error("❌ refinePrompt error:", error);
    return {
      tool: "promptRefiner",
      refinedPrompt: input,
      rawOutput: `⚠️ ${error.message}`,
      timestamp: new Date().toISOString(),
    };
  }
}
