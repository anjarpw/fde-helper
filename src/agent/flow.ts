import { NativeRunner } from "@anjarpw/agentic-persona";
import type { LLModelWrapper, RunnerResult } from "@anjarpw/agentic-persona";
import { createConfig } from "./config";
import { PERSONA_ORDER, initialState, type CaseState } from "./state";

const MAX_LOOP = 40;

/** Works through the FDE playbook for one client case. */
export function runAgent(
  model: LLModelWrapper,
  clientCase: string,
): Promise<RunnerResult<CaseState>> {
  return new NativeRunner(createConfig(model)).run({
    personaName: PERSONA_ORDER[0],
    initialState,
    firstUserQuery: clientCase,
    maxLoop: MAX_LOOP,
  });
}
