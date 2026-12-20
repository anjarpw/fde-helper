# LLM connection page: design

Status: approved 2026-12-20

**Intent.** Let the user pick an LLM (local Ollama or an external service) and connect to it, with the connection visible on every page. Assumed purpose: first step of a tool whose later features use the connected model.

**Goals**
- Main page: choose Ollama or External, connect, choose a model.
- Header in the root layout: connection status and model name.
- Zustand holds the state (requested).

**Non-goals.** Chat, multiple saved connections, hosting publicly.

**Behaviour**
- Ollama: address prefilled with `http://localhost:11434`, editable. Connects when selected; lists models that can chat (embedding-only models are hidden).
- External: server (prefilled `https://api.openai.com/v1`, any OpenAI-compatible address), API key, optional organization ID, Connect button.
- Header states: not connected, connecting, connected with model name, failed. The form shows the reason for a failure.
- After a refresh: server and model are remembered and it reconnects. The API key lasts only until the tab is closed.

**Constraints.** Next.js 16.5 with Cache Components, React 19, Tailwind 4. The external route forwards to a user-supplied address, so it needs locking down before public hosting.

**Approaches**
1. *Picked:* browser calls Ollama directly; external calls go through a route handler in the app. Works with providers that block browser calls.
2. Everything from the browser: less code, but fails for providers without CORS.
3. Everything through the server: uniform, but "localhost" would mean the server's machine, not the user's.

**Left to the builder.** Visual styling, file layout, error wording.
