import type { Position } from "../parser/AST.js";

export type RuntimeErrorCode =
  | "RUN_DIVISION_BY_ZERO"
  | "RUN_ARRAY_BOUNDS"
  | "RUN_INVALID_INPUT"
  | "RUN_INPUT_ERROR"
  | "RUN_OUTPUT_ERROR"
  | "RUN_INVALID_REFERENCE"
  | "RUN_TYPE_MISMATCH"
  | "RUN_INVALID_STATE"
  | "RUN_EXECUTION_LIMIT";

export interface RuntimeDiagnostic {
  code: RuntimeErrorCode;
  message: string;
  binisayaMessage: string;
  position: Position;
  functionName: string;
  instructionIndex: number;
}

const BINISAYA_MESSAGES: Record<RuntimeErrorCode, string> = {
  RUN_DIVISION_BY_ZERO: "Dili puwede i-divide sa zero.",
  RUN_ARRAY_BOUNDS: "Wala sa sakop sa array ang index.",
  RUN_INVALID_INPUT: "Sayop ang input.",
  RUN_INPUT_ERROR: "Dili mabasa sa dawat ang input.",
  RUN_OUTPUT_ERROR: "Dili mapakita sa ipakita ang resulta.",
  RUN_INVALID_REFERENCE: "Sayop ang reference.",
  RUN_TYPE_MISMATCH: "Sayop ang type sa value.",
  RUN_INVALID_STATE: "Dili ma-run sa interpreter ang instruction.",
  RUN_EXECUTION_LIMIT: "Naabot na sa program ang run limit.",
};

export class RuntimeError extends Error {
  readonly binisayaMessage: string;

  // Give the interpreter a stable code for an execution failure.
  constructor(readonly code: RuntimeErrorCode, message: string, options?: ErrorOptions & { binisayaMessage?: string }) {
    super(message, options);
    this.name = "RuntimeError";
    this.binisayaMessage = options?.binisayaMessage ?? BINISAYA_MESSAGES[code];
  }
}
