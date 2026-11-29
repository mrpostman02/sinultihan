import { lookupKeyword } from "./keywords.js";
import { type LexerError, LexerErrorKind, lexerErrorMessage } from "./LexerError.js";
import type { LiteralValue, Token } from "./Token.js";
import { TokenType } from "./TokenType.js";

export interface LexerResult {
  tokens: Token[];
  errors: LexerError[];
}

export interface LexicalSpan {
  start: number;
  end: number;
  type: TokenType | "COMMENT";
}

const STRING_ESCAPES: Readonly<Record<string, string>> = {
  n: "\n",
  t: "\t",
  '"': '"',
  "\\": "\\",
};

const CHAR_ESCAPES: Readonly<Record<string, string>> = {
  n: "\n",
  t: "\t",
  "'": "'",
  "\\": "\\",
};

const SINGLE_CHAR_TOKENS: Readonly<Record<string, TokenType>> = {
  "(": TokenType.LEFT_PAREN,
  ")": TokenType.RIGHT_PAREN,
  "{": TokenType.LEFT_BRACE,
  "}": TokenType.RIGHT_BRACE,
  "[": TokenType.LEFT_BRACKET,
  "]": TokenType.RIGHT_BRACKET,
  ",": TokenType.COMMA,
  ";": TokenType.SEMICOLON,
  "+": TokenType.PLUS,
  "-": TokenType.MINUS,
  "*": TokenType.MULTIPLY,
  "%": TokenType.MODULO,
};

// Check for an ASCII digit.
function isDigit(c: string): boolean {
  return c >= "0" && c <= "9";
}

// Check for a character that can start an identifier.
function isAlpha(c: string): boolean {
  return (c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || c === "_";
}

// Check for a character that can continue an identifier.
function isAlphaNumeric(c: string): boolean {
  return isAlpha(c) || isDigit(c);
}

// Check for either newline character.
function isNewline(c: string): boolean {
  return c === "\n" || c === "\r";
}

// Find a safe stopping point after an unfinished character literal.
function isRecoveryBoundary(c: string): boolean {
  return (
    c === " " || c === "\t" || c === "\n" || c === "\r" ||
    c === ";" || c === "," || c === ")" || c === "]" || c === "}"
  );
}

export class Lexer {
  private readonly source: string;
  private readonly tokens: Token[] = [];
  private readonly errors: LexerError[] = [];
  private scanned = false;

  private start = 0;
  private current = 0;

  private line = 1;
  private column = 1;
  private tokenStartLine = 1;
  private tokenStartColumn = 1;

  // Store the source and skip its byte order mark if present.
  constructor(source: string, private readonly onSpan?: (span: LexicalSpan) => void) {
    this.source = source;
    if (source.charCodeAt(0) === 0xfeff) this.current = 1; // skip BOM
  }

  // Scan the source once and return the tokens and errors.
  scanTokens(): LexerResult {
    if (!this.scanned) {
      while (!this.isAtEnd()) {
        this.start = this.current;
        this.tokenStartLine = this.line;
        this.tokenStartColumn = this.column;
        this.scanToken();
      }
      this.tokens.push({ type: TokenType.EOF, lexeme: "", line: this.line, column: this.column });
      this.scanned = true;
    }
    return { tokens: this.tokens, errors: this.errors };
  }

  // Choose how to scan the next character or token.
  private scanToken(): void {
    const c = this.advance();

    const simple = SINGLE_CHAR_TOKENS[c];
    if (simple !== undefined) {
      this.addToken(simple);
      return;
    }

    switch (c) {
      case " ":
      case "\t":
      case "\r":
      case "\n":
        return;
      case "=":
        this.addToken(this.match("=") ? TokenType.EQUAL : TokenType.ASSIGN);
        return;
      case "!":
        if (this.match("=")) this.addToken(TokenType.NOT_EQUAL);
        else this.addError(LexerErrorKind.UNKNOWN_SYMBOL, "!");
        return;
      case "<":
        this.addToken(this.match("=") ? TokenType.LESS_EQUAL : TokenType.LESS_THAN);
        return;
      case ">":
        this.addToken(this.match("=") ? TokenType.GREATER_EQUAL : TokenType.GREATER_THAN);
        return;
      case "/":
        if (this.match("/")) this.skipLineComment();
        else if (this.match("*")) this.skipBlockComment();
        else this.addToken(TokenType.DIVIDE);
        return;
      case ".":
        if (isDigit(this.peek())) this.scanLeadingDotNumber();
        else this.addToken(TokenType.DOT);
        return;
      case '"':
        this.scanString();
        return;
      case "'":
        this.scanCharacter();
        return;
    }

    if (isDigit(c)) this.scanNumber();
    else if (isAlpha(c)) this.scanIdentifier();
    else {
      if (this.isLowSurrogateAt(this.current)) this.advance(); // keep emoji etc. whole
      this.addError(LexerErrorKind.UNKNOWN_SYMBOL, this.currentLexeme());
    }
  }

  // Read an identifier and check whether it is a keyword.
  private scanIdentifier(): void {
    while (isAlphaNumeric(this.peek())) this.advance();

    const type = lookupKeyword(this.currentLexeme()) ?? TokenType.IDENTIFIER;
    if (type === TokenType.TINUOD) this.addToken(type, true);
    else if (type === TokenType.BAKAK) this.addToken(type, false);
    else this.addToken(type);
  }

  // Read a number and reject malformed digits or suffixes.
  private scanNumber(): void {
    while (isDigit(this.peek())) this.advance();
    const integerPart = this.currentLexeme();

    let isFloat = false;
    let missingFraction = false; // e.g. "5."
    if (this.peek() === ".") {
      if (isDigit(this.peekNext())) {
        this.advance();
        while (isDigit(this.peek())) this.advance();
        isFloat = true;
      } else {
        this.advance();
        missingFraction = true;
      }
    }

    // Letters/_ glued to a number make the whole run one bad token.
    if (isAlpha(this.peek())) {
      while (isAlphaNumeric(this.peek())) this.advance();
      this.addError(LexerErrorKind.MALFORMED_NUMERIC, this.currentLexeme());
      return;
    }

    if (missingFraction) {
      this.addError(LexerErrorKind.MALFORMED_FLOAT, this.currentLexeme());
      return;
    }

    if (integerPart.length > 1 && integerPart[0] === "0") {
      const kind = isFloat ? LexerErrorKind.MALFORMED_FLOAT : LexerErrorKind.MALFORMED_INTEGER;
      this.addError(kind, this.currentLexeme());
      return;
    }

    const lexeme = this.currentLexeme();
    this.addToken(isFloat ? TokenType.FLOAT_LITERAL : TokenType.INTEGER_LITERAL, Number(lexeme));
  }

  // Report a decimal point without a leading digit as a malformed number.
  private scanLeadingDotNumber(): void {
    while (isAlphaNumeric(this.peek())) this.advance();
    this.addError(LexerErrorKind.MALFORMED_FLOAT, this.currentLexeme());
  }

  // Read a quoted string and decode supported escapes.
  private scanString(): void {
    let value = "";
    let valid = true;

    for (;;) {
      if (this.isAtEnd() || isNewline(this.peek())) {
        // Recover at the newline; it is scanned as whitespace next.
        this.addError(LexerErrorKind.UNTERMINATED_STRING, this.currentLexeme());
        return;
      }

      const c = this.advance();
      if (c === '"') break;

      if (c !== "\\") {
        value += c;
        continue;
      }

      if (this.isAtEnd() || isNewline(this.peek())) continue; // reported as unterminated

      const escapeLine = this.line;
      const escapeColumn = this.column - 1;
      const e = this.advance();
      const mapped = STRING_ESCAPES[e];
      if (mapped === undefined) {
        this.addError(LexerErrorKind.INVALID_STRING_ESCAPE, `\\${e}`, escapeLine, escapeColumn);
        valid = false;
      } else {
        value += mapped;
      }
    }

    if (valid) this.addToken(TokenType.STRING_LITERAL, value);
  }

  // Read a quoted character and check its length and escape.
  private scanCharacter(): void {
    // Look ahead on this line for the closing quote.
    let i = this.current;
    let units = 0;
    let value = "";
    let badEscape = false;
    let closed = false;

    while (i < this.source.length) {
      const c = this.source[i]!;
      if (isNewline(c)) break;
      if (c === "'") {
        closed = true;
        break;
      }
      const next = this.source[i + 1];
      if (c === "\\" && next !== undefined && !isNewline(next)) {
        const mapped = CHAR_ESCAPES[next];
        if (mapped === undefined) badEscape = true;
        else value = mapped;
        i += 2;
      } else {
        value = c;
        i += 1;
      }
      units++;
    }

    if (!closed) {
      while (!this.isAtEnd() && !isRecoveryBoundary(this.peek())) this.advance();
      this.addError(LexerErrorKind.UNTERMINATED_CHARACTER, this.currentLexeme());
      return;
    }

    while (this.current <= i) this.advance(); // consume through closing quote

    if (units !== 1 || badEscape) {
      this.addError(LexerErrorKind.INVALID_CHARACTER, this.currentLexeme());
      return;
    }
    this.addToken(TokenType.CHAR_LITERAL, value);
  }

  // Skip a comment through the end of its line.
  private skipLineComment(): void {
    while (!this.isAtEnd() && this.peek() !== "\n") this.advance();
    this.emitSpan("COMMENT");
  }

  // Skip a block comment through the first closing marker.
  private skipBlockComment(): void {
    while (!this.isAtEnd()) {
      if (this.peek() === "*" && this.peekNext() === "/") {
        this.advance();
        this.advance();
        this.emitSpan("COMMENT");
        return;
      }
      this.advance();
    }
    this.emitSpan("COMMENT");
    this.addError(LexerErrorKind.UNTERMINATED_BLOCK_COMMENT, "/*");
  }

  // Check whether the source has been fully scanned.
  private isAtEnd(): boolean {
    return this.current >= this.source.length;
  }

  // Consume a character and update the source coordinates.
  private advance(): string {
    const c = this.source[this.current++] ?? "\0";
    if (c === "\n") {
      this.line++;
      this.column = 1;
    } else if (!this.isLowSurrogateAt(this.current - 1)) {
      this.column++; // one column per code point
    }
    return c;
  }

  // Check for the second part of a two-unit Unicode character.
  private isLowSurrogateAt(index: number): boolean {
    const code = this.source.charCodeAt(index);
    if (code < 0xdc00 || code > 0xdfff) return false;
    const prev = this.source.charCodeAt(index - 1);
    return prev >= 0xd800 && prev <= 0xdbff;
  }

  // Read the current character without consuming it.
  private peek(): string {
    return this.source[this.current] ?? "\0";
  }

  // Read one character ahead without consuming it.
  private peekNext(): string {
    return this.source[this.current + 1] ?? "\0";
  }

  // Consume the current character if it matches.
  private match(expected: string): boolean {
    if (this.peek() !== expected) return false;
    this.advance();
    return true;
  }

  // Return the source text consumed for the current token.
  private currentLexeme(): string {
    return this.source.slice(this.start, this.current);
  }

  // Record a token and its starting position.
  private addToken(type: TokenType, literal?: LiteralValue): void {
    const token: Token = {
      type,
      lexeme: this.currentLexeme(),
      line: this.tokenStartLine,
      column: this.tokenStartColumn,
    };
    if (literal !== undefined) token.literal = literal;
    this.tokens.push(token);
    this.emitSpan(type);
  }

  // Send the source range to an editor when it requests spans.
  private emitSpan(type: LexicalSpan["type"]): void {
    this.onSpan?.({ type, start: this.start, end: this.current });
  }

  // Record a lexical error at its source position.
  private addError(
    kind: LexerErrorKind,
    lexeme: string,
    line = this.tokenStartLine,
    column = this.tokenStartColumn,
  ): void {
    this.errors.push({ kind, message: lexerErrorMessage(kind, lexeme), lexeme, line, column });
  }
}

// Scan a source string and report spans when requested.
export function scan(source: string, onSpan?: (span: LexicalSpan) => void): LexerResult {
  return new Lexer(source, onSpan).scanTokens();
}
