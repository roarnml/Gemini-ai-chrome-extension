// tools/proofreader.js
// Proofreads text for grammar, punctuation, and sentence structure using Gemini Pro API.

export async function runProofreader(inputText) {
  try {
    if (!inputText || inputText.trim() === "") {
      throw new Error("Input text cannot be empty.");
    }

    console.log("📝 Running Gemini Proofreader on:", inputText.slice(0, 80) + "...");

    // Load API key from chrome.storage.local
    const { geminiApiKey: apiKey } = await chrome.storage.local.get("geminiApiKey");
    if (!apiKey) throw new Error("Proofreader API key not found in chrome.storage.local");

    const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro-latest:generateContent";

    const payload = {
      contents: [
        {
          parts: [
            {
              text: `Proofread and correct grammar, punctuation, and sentence structure. 
Provide the corrected text and a brief note on what was improved.

Original Text:
${inputText}`,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 400,
      },
    };

    const response = await fetch(`${endpoint}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("❌ Gemini Proofreader API failed:", errorText);
      throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const rawOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "⚠️ No corrections made.";

    // Optional: extract "Corrected Text" and "Notes" if user returns structured output
    const correctedMatch = rawOutput.match(/Corrected Text:\s*([\s\S]*?)(?=Notes:|$)/i);
    const notesMatch = rawOutput.match(/Notes:\s*([\s\S]*)/i);

    const correctedText = correctedMatch?.[1]?.trim() || rawOutput;
    const notes = notesMatch?.[1]?.trim() || "No notes provided.";

    return {
      tool: "proofreader",
      correctedText,
      notes,
      original: inputText,
      rawOutput,
      timestamp: new Date().toISOString(),
    };

  } catch (error) {
    console.error("❌ runProofreader error:", error);
    return {
      tool: "proofreader",
      correctedText: inputText,
      notes: "Error occurred during proofreading.",
      rawOutput: `⚠️ ${error.message}`,
      timestamp: new Date().toISOString(),
    };
  }
}
