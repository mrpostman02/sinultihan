import type { LiteralValue } from "../lexer/Token.js";
import type { FieldDeclaration, Parameter, Position, TypeNode } from "../parser/AST.js";

export type Argument = { register: number; reference: boolean };

export type Address =
  | { name: string }
  | { base: number; index: number }
  | { base: number; field: string };

type Operation =
  | { op: "trace" | "enterScope" | "leaveScope" }
  | { op: "literal"; dest: number; type: string; value: LiteralValue }
  | { op: "address"; dest: number; target: Address }
  | { op: "load"; dest: number; address: number }
  | { op: "store"; address: number; source: number }
  | { op: "declare"; name: string; type: TypeNode; source: number | null; constant: boolean; global: boolean }
  | { op: "array"; dest: number; elements: number[] }
  | { op: "binary"; dest: number; operator: string; left: number; right: number }
  | { op: "unary"; dest: number; operator: string; source: number }
  | { op: "cast"; dest: number; type: TypeNode; source: number }
  | { op: "boolean"; dest: number; source: number }
  | { op: "checkInteger"; source: number }
  | { op: "jump"; target: number }
  | { op: "branch"; source: number; when: boolean; target: number }
  | { op: "call"; name: string; args: Argument[]; dest: number | null }
  | { op: "return"; source: number | null }
  | { op: "read"; address: number }
  | { op: "print"; sources: number[] };

export type Instruction = Operation & { position: Position };

export interface TacFunction {
  name: string;
  parameters: readonly Parameter[];
  returnType: TypeNode | null;
  instructions: readonly Instruction[];
}

export type TypeDefinition = { alias: TypeNode } | { fields: readonly FieldDeclaration[] };

export interface TacProgram {
  startup: TacFunction;
  entry: TacFunction;
  functions: ReadonlyMap<string, TacFunction>;
  types: ReadonlyMap<string, TypeDefinition>;
}
