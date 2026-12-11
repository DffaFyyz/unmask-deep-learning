import type { AnalysisErrorCode, AnalysisResult } from "./analysis-contract";

type RequestState =
  | { status: "ready" }
  | { status: "processing"; id: number }
  | { status: "complete"; id: number; result: AnalysisResult }
  | { status: "error"; code: AnalysisErrorCode };

type RequestAction =
  | { type: "reset" }
  | { type: "start"; id: number }
  | { type: "success"; id: number; result: AnalysisResult }
  | { type: "failure"; id: number; code: AnalysisErrorCode };

export function requestReducer(
  state: RequestState,
  action: RequestAction,
): RequestState {
  if (action.type === "reset") return { status: "ready" };
  if (action.type === "start") {
    return state.status === "processing" || state.status === "complete"
      ? state
      : { status: "processing", id: action.id };
  }
  if (state.status !== "processing" || state.id !== action.id) return state;
  return action.type === "success"
    ? { status: "complete", id: action.id, result: action.result }
    : { status: "error", code: action.code };
}
