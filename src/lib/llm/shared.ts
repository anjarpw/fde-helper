/** An error whose message is written for the user. */
export class LlmError extends Error {}

export type ExternalSettings = {
  baseUrl: string;
  apiKey: string;
  /** Optional; sent as OpenAI's organization header when not empty. */
  organization: string;
};

export function normalizeBaseUrl(input: string): string {
  const trimmed = input.trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^/]/i.test(trimmed) || !URL.canParse(trimmed)) {
    throw new LlmError(
      "Enter a full server address starting with http:// or https://.",
    );
  }
  return trimmed;
}
