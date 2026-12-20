export type AiProviderConfig = {
  provider: "openai" | "anthropic" | "compatible";
  model: string;
};

export interface AiProviderAdapter {
  chat(messages: Array<{ role: "user" | "assistant"; content: string }>): Promise<string>;
}

export class ConfiguredAiProvider implements AiProviderAdapter {
  constructor(private readonly config: AiProviderConfig) {}

  async chat(
    messages: Array<{ role: "user" | "assistant"; content: string }>,
  ): Promise<string> {
    if (this.config.provider === "compatible") {
      const endpoint = process.env.AI_COMPATIBLE_ENDPOINT;
      if (!endpoint) {
        throw new Error("AI_COMPATIBLE_ENDPOINT is not configured.");
      }
    }

    const apiKey =
      this.config.provider === "anthropic"
        ? process.env.AI_ANTHROPIC_API_KEY
        : this.config.provider === "openai"
          ? process.env.AI_OPENAI_API_KEY
          : process.env.AI_COMPATIBLE_API_KEY;

    if (!apiKey) {
      throw new Error(
        "AI provider credentials are not configured on the server.",
      );
    }

    const endpoint =
      this.config.provider === "openai"
        ? "https://api.openai.com/v1/chat/completions"
        : this.config.provider === "anthropic"
          ? "https://api.anthropic.com/v1/messages"
          : process.env.AI_COMPATIBLE_ENDPOINT!;

    if (this.config.provider === "anthropic") {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: this.config.model,
          max_tokens: 800,
          messages: messages.map((message) => ({
            role: message.role,
            content: message.content,
          })),
        }),
      });

      if (!response.ok) {
        throw new Error("AI provider request failed.");
      }
      const data = (await response.json()) as {
        content?: Array<{ text?: string }>;
      };
      return data.content?.map((item) => item.text ?? "").join("") ||
        "No response generated.";
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model,
        messages,
        max_tokens: 800,
      }),
    });

    if (!response.ok) {
      throw new Error("AI provider request failed.");
    }
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content || "No response generated.";
  }
}
