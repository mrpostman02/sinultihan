export enum LexerErrorKind {
  UNKNOWN_SYMBOL = "UNKNOWN_SYMBOL",
  MALFORMED_INTEGER = "MALFORMED_INTEGER",
  MALFORMED_FLOAT = "MALFORMED_FLOAT",
  MALFORMED_NUMERIC = "MALFORMED_NUMERIC",
  UNTERMINATED_STRING = "UNTERMINATED_STRING",
  INVALID_STRING_ESCAPE = "INVALID_STRING_ESCAPE",
  INVALID_CHARACTER = "INVALID_CHARACTER",
  UNTERMINATED_CHARACTER = "UNTERMINATED_CHARACTER",
  UNTERMINATED_BLOCK_COMMENT = "UNTERMINATED_BLOCK_COMMENT",
}

export interface LexerError {
  kind: LexerErrorKind;
  message: string;
  lexeme?: string;
  line: number;
  column: number;
}

// all error wording lives here
const MESSAGES: Record<LexerErrorKind, string> = {
  [LexerErrorKind.UNKNOWN_SYMBOL]: "Unknown symbol",
  [LexerErrorKind.MALFORMED_INTEGER]: "Malformed integer (leading zeros are not allowed)",
  [LexerErrorKind.MALFORMED_FLOAT]:
    "Malformed floating-point literal (digits are required on both sides of '.')",
  [LexerErrorKind.MALFORMED_NUMERIC]:
    "Malformed numeric token (a number cannot be followed by letters or '_')",
  [LexerErrorKind.UNTERMINATED_STRING]: "Unterminated string (Wala matapos ang teksto)",
  [LexerErrorKind.INVALID_STRING_ESCAPE]: "Invalid string escape",
  [LexerErrorKind.INVALID_CHARACTER]:
    "Invalid character literal (must contain exactly one character or escape)",
  [LexerErrorKind.UNTERMINATED_CHARACTER]: "Unterminated character literal",
  [LexerErrorKind.UNTERMINATED_BLOCK_COMMENT]: "Unterminated block comment",
};

export function lexerErrorMessage(kind: LexerErrorKind, lexeme?: string): string {
  const base = MESSAGES[kind];
  return lexeme === undefined ? `${base}.` : `${base} ${JSON.stringify(lexeme)}.`;
}

/** Sayop sa Letra [Linya 3, Kolum 16]: <message> */
export function formatLexerError(error: LexerError): string {
  return `Sayop sa Letra [Linya ${error.line}, Kolum ${error.column}]: ${error.message}`;
}
