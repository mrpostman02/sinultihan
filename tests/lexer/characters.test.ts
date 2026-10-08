import { describe, expect, it } from "vitest";
import { scan } from "../../src/lexer/Lexer.js";
import { LexerErrorKind } from "../../src/lexer/LexerError.js";
import { TokenType } from "../../src/lexer/TokenType.js";

describe("character literals", () => {
  it.each([
    ["'A'", "A"],
    ["'\\n'", "\n"],
    ["'\\t'", "\t"],
    ["'\\''", "'"],
    ["'\\\\'", "\\"],
    ["' '", " "],
    ["'\"'", '"'],
  ])("%s", (source, value) => {
    const { tokens, errors } = scan(source);
    expect(errors).toEqual([]);
    expect(tokens[0]).toMatchObject({ type: TokenType.CHAR_LITERAL, lexeme: source, literal: value });
  });

  it.each(["''", "'ab'", "'abc'", "'\\q'"])("%s is invalid", (source) => {
    const { tokens, errors } = scan(source);
    expect(tokens.map((t) => t.type)).toEqual([TokenType.EOF]);
    expect(errors).toEqual([
      expect.objectContaining({ kind: LexerErrorKind.INVALID_CHARACTER, lexeme: source }),
    ]);
  });

  it("reports an unterminated char and recovers at ;", () => {
    const { tokens, errors } = scan("letra c = 'a;\nletra d = 'b';");
    expect(errors).toEqual([
      expect.objectContaining({ kind: LexerErrorKind.UNTERMINATED_CHARACTER, lexeme: "'a", line: 1, column: 11 }),
    ]);
    expect(tokens.map((t) => t.type)).toEqual([
      TokenType.LETRA,
      TokenType.IDENTIFIER,
      TokenType.ASSIGN,
      TokenType.SEMICOLON,
      TokenType.LETRA,
      TokenType.IDENTIFIER,
      TokenType.ASSIGN,
      TokenType.CHAR_LITERAL,
      TokenType.SEMICOLON,
      TokenType.EOF,
    ]);
  });

  it("reports an unterminated char at EOF", () => {
    expect(scan("'").errors.map((e) => e.kind)).toEqual([LexerErrorKind.UNTERMINATED_CHARACTER]);
    expect(scan("'\\'").errors.map((e) => e.kind)).toEqual([LexerErrorKind.UNTERMINATED_CHARACTER]);
  });
});
