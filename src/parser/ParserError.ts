import type { Token } from "../lexer/Token.js";
import { TokenType } from "../lexer/TokenType.js";
import { KEYWORDS } from "../lexer/keywords.js";

const keywordNames = new Map(Array.from(KEYWORDS, ([word, type]) => [type, JSON.stringify(word)]));
const tokenNames: Partial<Record<TokenType, string>> = {
  [TokenType.IDENTIFIER]: "name",
  [TokenType.EOF]: "end sa file",
  [TokenType.LEFT_PAREN]: '"("',
  [TokenType.RIGHT_PAREN]: '")"',
  [TokenType.LEFT_BRACE]: '"{"',
  [TokenType.RIGHT_BRACE]: '"}"',
  [TokenType.LEFT_BRACKET]: '"["',
  [TokenType.RIGHT_BRACKET]: '"]"',
  [TokenType.SEMICOLON]: '";"',
  [TokenType.ASSIGN]: '"="',
};

export class ParserError extends Error {
  readonly line: number;
  readonly column: number;
  readonly found: TokenType;
  // Save the unexpected token and its source position.
  constructor(
    message: string,
    readonly token: Token,
    readonly expected: TokenType[] = [],
    readonly expectation?: "statement" | "expression",
  ) {
    super(message);
    this.name = "ParserError";
    this.line = token.line;
    this.column = token.column;
    this.found = token.type;
  }
}

// Describe the expected syntax and the token at the error location.
export function parserErrorBinisaya(error: ParserError): string {
  const found = error.found === TokenType.EOF ? "end sa file" : JSON.stringify(error.token.lexeme);
  const expectations = error.expected.map(type => tokenNames[type] ?? keywordNames.get(type) ?? JSON.stringify(type));
  if (error.expectation === "statement") expectations.push("statement");
  if (error.expectation === "expression") expectations.push("expression");
  if (expectations.length === 0) return `Naay sayop sa code duol sa ${found}.`;
  return `Kinahanglan og ${expectations.join(" o ")}, pero ${found} ang naa.`;
}
