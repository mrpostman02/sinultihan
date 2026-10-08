import { describe, expect, it } from "vitest";
import { scan } from "../../src/lexer/Lexer.js";
import { LexerErrorKind } from "../../src/lexer/LexerError.js";
import { TokenType } from "../../src/lexer/TokenType.js";

describe("strings", () => {
  it.each([
    ['"Maayong adlaw"', "Maayong adlaw"],
    ['"Hello\\nWorld"', "Hello\nWorld"],
    ['"Quote: \\"Hello\\""', 'Quote: "Hello"'],
    ['"tab\\there"', "tab\there"],
    ['"back\\\\slash"', "back\\slash"],
    ['""', ""],
    ['"// not a comment"', "// not a comment"],
  ])("%s", (source, value) => {
    const { tokens, errors } = scan(source);
    expect(errors).toEqual([]);
    expect(tokens[0]).toMatchObject({ type: TokenType.STRING_LITERAL, lexeme: source, literal: value });
  });

  it("reports an unterminated string at EOF", () => {
    const { tokens, errors } = scan('"Hello');
    expect(tokens.map((t) => t.type)).toEqual([TokenType.EOF]);
    expect(errors).toEqual([
      expect.objectContaining({ kind: LexerErrorKind.UNTERMINATED_STRING, line: 1, column: 1 }),
    ]);
  });

  it("strings must close on the same line and recovery resumes on the next line", () => {
    const { tokens, errors } = scan('teksto a = "Hello\ntibuok b = 1;');
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ kind: LexerErrorKind.UNTERMINATED_STRING, lexeme: '"Hello' });
    expect(tokens.map((t) => t.type)).toEqual([
      TokenType.TEKSTO,
      TokenType.IDENTIFIER,
      TokenType.ASSIGN,
      TokenType.TIBUOK,
      TokenType.IDENTIFIER,
      TokenType.ASSIGN,
      TokenType.INTEGER_LITERAL,
      TokenType.SEMICOLON,
      TokenType.EOF,
    ]);
  });

  it("treats \\r\\n as a line end too", () => {
    const { errors } = scan('"abc\r\nx');
    expect(errors[0]!.kind).toBe(LexerErrorKind.UNTERMINATED_STRING);
  });

  it("reports an invalid escape at its own position", () => {
    const { tokens, errors } = scan('"a\\qb";');
    expect(tokens.map((t) => t.type)).toEqual([TokenType.SEMICOLON, TokenType.EOF]);
    expect(errors).toEqual([
      expect.objectContaining({ kind: LexerErrorKind.INVALID_STRING_ESCAPE, lexeme: "\\q", column: 3 }),
    ]);
  });

  it("a trailing backslash before newline is unterminated", () => {
    const { errors } = scan('"abc\\\n');
    expect(errors.map((e) => e.kind)).toEqual([LexerErrorKind.UNTERMINATED_STRING]);
  });
});
