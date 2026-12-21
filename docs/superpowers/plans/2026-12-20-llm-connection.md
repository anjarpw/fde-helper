# LLM Connection Page Implementation Plan

**Goal:** Pick and connect to an LLM on the main page, and show the connection in the header.

**Architecture:** A Zustand store owns settings and status. The browser calls Ollama directly; external servers are called by `POST /api/llm/models`. Store hydration is triggered from the header after mount, because pages are prerendered.

**Tech Stack:** Next.js 16.5, React 19, Tailwind 4, Zustand 5, Vitest 4 (accepts the project's `@types/node` 20).

**Spec:** `docs/superpowers/specs/2026-12-20-llm-connection-design.md`

## Review Focus
- A slow earlier connection finishing after a newer choice: ignored.
- Settings edited while connected: status drops to not connected.
- Remembered model no longer on the server: cleared.
- API key must never reach localStorage.
- Older Ollama without `capabilities`: models still listed.
- Address without http(s), or server returning non-JSON: readable error.

### Task 1: Model listing
Files: `src/lib/llm/shared.ts`, `ollama.ts`, `external.ts`, `src/app/api/llm/models/route.ts`, tests beside them.
- [ ] `normalizeBaseUrl(input: string): string` throws `LlmError` on anything but http(s); strips trailing slashes.
- [ ] `listOllamaModels(baseUrl: string): Promise<string[]>` reads `/api/tags`, drops models lacking `completion`.
- [ ] `listExternalModels({ baseUrl, apiKey, organization }): Promise<string[]>` posts to the route.
- [ ] Route: requires JSON content type; forwards `Authorization` and `OpenAI-Organization`; returns `{ models }` or `{ error }`.

### Task 2: Store
Files: `src/store/llm-store.ts`, test beside it.
- [ ] State: `provider`, `ollamaUrl`, `ollamaModel`, `externalUrl`, `externalModel`, `organization`, `apiKey`, `status`, `models`, `error`, `restored`.
- [ ] Actions: `restore`, `selectProvider`, `updateSettings`, `connect`, `selectModel`. localStorage for settings, sessionStorage for the key.

### Task 3: UI
Files: `src/components/connection-indicator.tsx`, `src/components/connect-form.tsx`, `src/app/layout.tsx`, `src/app/page.tsx`.
- [ ] Header in layout, form on page.
- [ ] Verify with lint, typecheck, build, and the running app against real Ollama.
