import type {
  LLModelWrapper,
  Message,
  ToolCall,
} from "@anjarpw/agentic-persona";

export type Reply = { name: string; args: unknown } | string;

/** A model that picks its reply from the "next step" message, as a real one should. */
export function scriptedModel(
  script: (nextStep: string, system: string) => Reply,
): LLModelWrapper {
  let id = 0;
  return {
    invoke: async (messages: readonly Readonly<Message>[]) => {
      const contentOf = (m?: Readonly<Message>) =>
        m && "content" in m ? m.content : "";
      const reply = script(contentOf(messages.at(-1)), contentOf(messages[0]));
      const toolCalls: ToolCall[] =
        typeof reply === "string"
          ? []
          : [{ ...reply, id: `call-${++id}`, role: "assistant" }];
      return {
        role: "assistant",
        content: typeof reply === "string" ? reply : "",
        toolCalls,
        id: `reply-${id}`,
        persona: "",
        loop: 0,
      };
    },
  };
}
