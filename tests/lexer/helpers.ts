import { scan } from "../../src/lexer/Lexer.js";
import type { TokenType } from "../../src/lexer/TokenType.js";

// Get the token types produced by the lexer.
export function types(source: string): TokenType[] {
  return scan(source).tokens.map((t) => t.type);
}

// Get the error codes produced by the lexer.
export function errorKinds(source: string) {
  return scan(source).errors.map((e) => e.kind);
}
