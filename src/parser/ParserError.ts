import type { Token } from "../lexer/Token.js";
import type { TokenType } from "../lexer/TokenType.js";
export class ParserError extends Error {
  readonly line: number;
  readonly column: number;
  readonly found: TokenType;
  constructor(message: string, readonly token: Token, readonly expected: TokenType[] = []) {
    super(message);
    this.name = "ParserError";
    this.line = token.line;
    this.column = token.column;
    this.found = token.type;
  }
}
