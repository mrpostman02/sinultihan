import { describe, expect, it } from "vitest";
import { scan } from "../../src/lexer/Lexer.js";
import { LexerErrorKind } from "../../src/lexer/LexerError.js";
import { TokenType } from "../../src/lexer/TokenType.js";
import { types } from "./helpers.js";

describe("comments", () => {
  it("ignores a line comment", () => {
    expect(types("x // comment until newline\ny")).toEqual([
      TokenType.IDENTIFIER,
      TokenType.IDENTIFIER,
      TokenType.EOF,
    ]);
  });

  it("ignores a line comment at EOF", () => {
    expect(types("x // end")).toEqual([TokenType.IDENTIFIER, TokenType.EOF]);
  });

  it("ignores a multi-line block comment and keeps positions", () => {
    const { tokens } = scan("a /* one\ntwo\nthree */ b");
    expect(tokens.map((t) => t.type)).toEqual([TokenType.IDENTIFIER, TokenType.IDENTIFIER, TokenType.EOF]);
    expect(tokens[1]).toMatchObject({ lexeme: "b", line: 3, column: 10 });
  });

  it("block comments do not nest", () => {
    // the first */ closes the comment; the trailing */ is MULTIPLY + DIVIDE
    expect(types("/* a /* b */ c */")).toEqual([
      TokenType.IDENTIFIER,
      TokenType.MULTIPLY,
      TokenType.DIVIDE,
      TokenType.EOF,
    ]);
  });

  it("handles **/ endings", () => {
    expect(types("/***/x")).toEqual([TokenType.IDENTIFIER, TokenType.EOF]);
  });

  it("reports an unterminated block comment at its start", () => {
    const { tokens, errors } = scan("x\n  /* never closed\n");
    expect(tokens.map((t) => t.type)).toEqual([TokenType.IDENTIFIER, TokenType.EOF]);
    expect(errors).toEqual([
      expect.objectContaining({ kind: LexerErrorKind.UNTERMINATED_BLOCK_COMMENT, line: 2, column: 3 }),
    ]);
  });

  it("/ alone is DIVIDE", () => {
    expect(types("a / b")).toEqual([
      TokenType.IDENTIFIER,
      TokenType.DIVIDE,
      TokenType.IDENTIFIER,
      TokenType.EOF,
    ]);
  });
});
