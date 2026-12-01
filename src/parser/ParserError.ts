import type { Token } from "../lexer/Token.js";
import { TokenType } from "../lexer/TokenType.js";
import { KEYWORDS } from "../lexer/keywords.js";

const keywordNames = new Map(Array.from(KEYWORDS, ([word, type]) => [type, JSON.stringify(word)]));
const tokenNames: Partial<Record<TokenType, string>> = {
  [TokenType.IDENTIFIER]: "ngalan",
  [TokenType.EOF]: "kataposan sa file",
  [TokenType.LEFT_PAREN]: '"("',
  [TokenType.RIGHT_PAREN]: '")"',
  [TokenType.LEFT_BRACE]: '"{"',
  [TokenType.RIGHT_BRACE]: '"}"',
  [TokenType.LEFT_BRACKET]: '"["',
  [TokenType.RIGHT_BRACKET]: '"]"',
  [TokenType.SEMICOLON]: '";"',
  [TokenType.ASSIGN]: '"="',
};

const expectationNames = {
  statement: "pahayag",
  expression: "ekspresyon",
  afterMain: "kataposan sa file human sa sugod()",
  type: "matang sa datos",
  variableName: "ngalan sa variable human sa matang sa datos",
  declarationEnd: '";" human sa deklarasyon',
  assignableName: "ngalan nga puwedeng butangan og bili",
};

export type ParserExpectation = keyof typeof expectationNames;

export class ParserError extends Error {
  readonly line: number;
  readonly column: number;
  readonly found: TokenType;
  // Save the unexpected token and its source position.
  constructor(
    message: string,
    readonly token: Token,
    readonly expected: TokenType[] = [],
    readonly expectation?: ParserExpectation,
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
  const found = error.found === TokenType.EOF ? tokenNames[TokenType.EOF]! : JSON.stringify(error.token.lexeme);
  const expectations = error.expectation === undefined
    ? error.expected.map(type => tokenNames[type] ?? keywordNames.get(type) ?? JSON.stringify(type))
    : [expectationNames[error.expectation]];
  if (expectations.length === 0) return `Naay sayop sa code duol sa ${found}.`;
  return `Kinahanglan og ${expectations.join(" o ")}, pero ${found} ang naa.`;
}
