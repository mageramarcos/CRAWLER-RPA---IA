import type { ILLMClient, ILLMParsedInfo } from "@adapters/ILLMClient";
import { logger } from "@utils/logger";

const DEFAULT_MODEL = "deepseek-v4-flash";
const API_BASE = process.env.LLM_API_BASE ?? "https://api.deepseek.com";
const API_KEY = process.env.LLM_API_KEY ?? "";
const MODEL = process.env.LLM_MODEL ?? DEFAULT_MODEL;

const SYSTEM_PROMPT = `You are a book cataloger. Given a book description, extract structured metadata.
Return ONLY valid JSON with these fields:
- genre: main genre (e.g., Fantasy, Science Fiction, Romance, Thriller, Historical Fiction)
- themes: array of 2-4 key themes (e.g., ["magic", "coming of age", "friendship"])
- targetAudience: one of "Children", "Young Adult", "Adult", "All Ages"
- mood: one of "Dark", "Light-hearted", "Suspenseful", "Inspirational", "Neutral"
- complexity: one of "Simple", "Moderate", "Complex"
Do not include markdown formatting, just the JSON object.`;

export class DeepSeekLLMClient implements ILLMClient {
  async parseDescription(description: string): Promise<ILLMParsedInfo | null> {
    if (!API_KEY) {
      logger.warn("LLM_API_KEY not set, skipping LLM parsing");
      return null;
    }

    if (!description || description.length < 20) {
      logger.warn("Description too short for LLM parsing");
      return null;
    }

    const response = await fetch(`${API_BASE}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: description },
        ],
        temperature: 0.1,
        max_tokens: 2000,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`LLM API error ${response.status}: ${text}`);
    }

    const data = (await response.json()) as {
      choices: Array<{ message: { content: string } }>;
    };

    const content = data.choices[0]?.message?.content?.trim() ?? "";
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error(`LLM response is not valid JSON: ${content.substring(0, 100)}`);
    }

    return JSON.parse(jsonMatch[0]) as ILLMParsedInfo;
  }
}
