import type { TokenType } from "./TokenType.js";

export type LiteralValue = string | number | boolean;

export interface Token {
  type: TokenType;
  lexeme: string; // raw source text
  literal?: LiteralValue; // parsed value for literals
  line: number; // 1-based
  column: number; // 1-based
}
