// tools/sentimentAnalyzer.js
// Analyzes the sentiment, tone, and emotional polarity of text using the Gemini API.
// Returns: sentiment label (positive, negative, neutral) + emotional summary.

export async function runSentimentAnalyzer(inputText) {
  try {
    if (!inputText || inputText.trim() === "") {
      throw new Error("Input text cannot be empty.");
    }

    console.log("🧠 Running Gemini Sentiment Analyzer on:", inputText.slice(0, 100) + "...");

    // Load API key from manifest.json
    const manifest = chrome.runtime.getManifest();
    const apiKey = manifest?.ai_service_tokens?.sentimentAnalyzer;

    if (!apiKey) {
      throw new Error("Sentiment Analyzer API key not found in manifest.json");
    }

    const url =
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent";

    const payload = {
      contents: [
        {
          parts: [
            {
              text: `You are an expert sentiment and emotion analysis assistant.
Analyze the emotional tone of the following text and respond with:
1. Sentiment: Positive, Negative, or Neutral
2. Confidence Level: High, Medium, or Low
3. Emotional summary: a one-line natural description.

Text to analyze:
${inputText}`,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 300,
      },
    };

    const response = await fetch(`${url}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("❌ Gemini Sentiment API failed:", errorText);
      throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const resultText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";

    if (!resultText) {
      throw new Error("Empty sentiment response from Gemini API.");
    }

    // Try extracting sentiment keyword (for quick access)
    const sentimentMatch = resultText.match(/(Positive|Negative|Neutral)/i);
    const sentiment = sentimentMatch ? sentimentMatch[1] : "Unknown";

    console.log(`✅ Sentiment detected: ${sentiment}`);
    return {
      tool: "sentimentAnalyzer",
      sentiment,
      analysis: resultText,
      timestamp: new Date().toISOString(),
    };

  } catch (error) {
    console.error("❌ runSentimentAnalyzer error:", error);
    return {
      tool: "sentimentAnalyzer",
      sentiment: "Error",
      analysis: `⚠️ ${error.message}`,
      timestamp: new Date().toISOString(),
    };
  }
}
