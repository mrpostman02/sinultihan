import { describe, expect, it } from "vitest";
import { scan } from "../../src/lexer/Lexer.js";
import { formatLexerError, LexerErrorKind } from "../../src/lexer/LexerError.js";
import { TokenType } from "../../src/lexer/TokenType.js";
import { errorKinds } from "./helpers.js";

describe("unknown symbols", () => {
  it.each(["@", "#", "$", "!", "&", "|", "^", "~", "?", ":", "`"])("%s", (symbol) => {
    const { tokens, errors } = scan(symbol);
    expect(tokens.map((t) => t.type)).toEqual([TokenType.EOF]);
    expect(errors).toEqual([
      expect.objectContaining({ kind: LexerErrorKind.UNKNOWN_SYMBOL, lexeme: symbol, line: 1, column: 1 }),
    ]);
  });

  it("reports each unknown character and continues", () => {
    const { tokens, errors } = scan("a @# b");
    expect(tokens.map((t) => t.type)).toEqual([TokenType.IDENTIFIER, TokenType.IDENTIFIER, TokenType.EOF]);
    expect(errors.map((e) => [e.lexeme, e.column])).toEqual([
      ["@", 3],
      ["#", 4],
    ]);
  });

  it("keeps a surrogate pair as one symbol and one column", () => {
    const { tokens, errors } = scan("😀 x");
    expect(errors).toHaveLength(1);
    expect(errors[0]!.lexeme).toBe("😀");
    expect(tokens[0]).toMatchObject({ lexeme: "x", column: 3 });
  });
});

describe("recovery", () => {
  it("continues after .5 and still scans the next line", () => {
    const { tokens, errors } = scan("tibuok x = .5;\ntibuok y = 20;");
    expect(errors).toEqual([
      expect.objectContaining({ kind: LexerErrorKind.MALFORMED_FLOAT, lexeme: ".5", line: 1, column: 12 }),
    ]);
    expect(tokens.map((t) => t.type)).toEqual([
      TokenType.TIBUOK,
      TokenType.IDENTIFIER,
      TokenType.ASSIGN,
      TokenType.SEMICOLON,
      TokenType.TIBUOK,
      TokenType.IDENTIFIER,
      TokenType.ASSIGN,
      TokenType.INTEGER_LITERAL,
      TokenType.SEMICOLON,
      TokenType.EOF,
    ]);
  });

  it("reports many errors in one run", () => {
    const source = [".5", "5.", "32432bace12awf", "01", '"open', "'ab'", "@"].join("\n");
    expect(errorKinds(source)).toEqual([
      LexerErrorKind.MALFORMED_FLOAT,
      LexerErrorKind.MALFORMED_FLOAT,
      LexerErrorKind.MALFORMED_NUMERIC,
      LexerErrorKind.MALFORMED_INTEGER,
      LexerErrorKind.UNTERMINATED_STRING,
      LexerErrorKind.INVALID_CHARACTER,
      LexerErrorKind.UNKNOWN_SYMBOL,
    ]);
    expect(scan(source).errors.map((e) => e.line)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});

describe("line/column positions", () => {
  it("tracks positions across lines", () => {
    const { tokens } = scan("tibuok edad = 18;\nipakita(edad);");
    expect(tokens.map((t) => [t.lexeme, t.line, t.column])).toEqual([
      ["tibuok", 1, 1],
      ["edad", 1, 8],
      ["=", 1, 13],
      ["18", 1, 15],
      [";", 1, 17],
      ["ipakita", 2, 1],
      ["(", 2, 8],
      ["edad", 2, 9],
      [")", 2, 13],
      [";", 2, 14],
      ["", 2, 15],
    ]);
  });

  it("handles CRLF line endings", () => {
    const { tokens } = scan("a\r\n  b\r\n");
    expect(tokens.map((t) => [t.line, t.column])).toEqual([
      [1, 1],
      [2, 3],
      [3, 1],
    ]);
  });

  it("counts a tab as one column", () => {
    expect(scan("\tx").tokens[0]).toMatchObject({ column: 2 });
  });

  it("ignores a leading BOM", () => {
    expect(scan("﻿x").tokens[0]).toMatchObject({ lexeme: "x", column: 1 });
  });
});

describe("error formatting", () => {
  it("uses the Sayop sa Letra format", () => {
    const [error] = scan("tibuok x = .5;").errors;
    expect(formatLexerError(error!)).toBe(
      "Sayop sa Letra [Linya 1, Kolum 12]: Malformed floating-point literal (digits are required on both sides of '.') \".5\".",
    );
  });
});
