import { describe, expect, it } from "vitest";
import { scan } from "../../src/lexer/Lexer.js";
import { LexerErrorKind } from "../../src/lexer/LexerError.js";
import { TokenType } from "../../src/lexer/TokenType.js";
import { types } from "./helpers.js";

describe("integers", () => {
  it.each([
    ["0", 0],
    ["20", 20],
    ["25", 25],
    ["2026", 2026],
  ])("%s", (source, value) => {
    const { tokens, errors } = scan(source);
    expect(errors).toEqual([]);
    expect(tokens[0]).toMatchObject({ type: TokenType.INTEGER_LITERAL, lexeme: source, literal: value });
  });

  it.each(["01", "007", "00"])("%s is a malformed integer", (source) => {
    const { tokens, errors } = scan(source);
    expect(tokens.map((t) => t.type)).toEqual([TokenType.EOF]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ kind: LexerErrorKind.MALFORMED_INTEGER, lexeme: source });
  });
});

describe("floats", () => {
  it.each([
    ["0.5", 0.5],
    ["3.14", 3.14],
    ["99.50", 99.5],
    ["10.0", 10],
  ])("%s", (source, value) => {
    const { tokens, errors } = scan(source);
    expect(errors).toEqual([]);
    expect(tokens[0]).toMatchObject({ type: TokenType.FLOAT_LITERAL, lexeme: source, literal: value });
  });

  it.each([".5", "5.", "01.5", ".25"])("%s is one malformed float", (source) => {
    const { tokens, errors } = scan(source);
    expect(tokens.map((t) => t.type)).toEqual([TokenType.EOF]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ kind: LexerErrorKind.MALFORMED_FLOAT, lexeme: source });
  });

  it("does not split .5 into DOT + INTEGER", () => {
    expect(types("x = .5;")).toEqual([
      TokenType.IDENTIFIER,
      TokenType.ASSIGN,
      TokenType.SEMICOLON,
      TokenType.EOF,
    ]);
  });

  it("5. followed by ; still emits the ;", () => {
    const { tokens, errors } = scan("5.;");
    expect(tokens.map((t) => t.type)).toEqual([TokenType.SEMICOLON, TokenType.EOF]);
    expect(errors[0]).toMatchObject({ lexeme: "5." });
  });
});

describe("numeric boundary", () => {
  it.each(["32432bace12awf", "12abc", "5_test", "99.5abc", "0x1F", "5.abc", ".5abc"])(
    "%s is one malformed token",
    (source) => {
      const { tokens, errors } = scan(source);
      expect(tokens.map((t) => t.type)).toEqual([TokenType.EOF]);
      expect(errors).toHaveLength(1);
      expect(errors[0]!.lexeme).toBe(source);
    },
  );

  it("reports 32432bace12awf as MALFORMED_NUMERIC, not INTEGER + IDENTIFIER", () => {
    const { tokens, errors } = scan("32432bace12awf");
    expect(tokens.some((t) => t.type === TokenType.IDENTIFIER)).toBe(false);
    expect(errors[0]!.kind).toBe(LexerErrorKind.MALFORMED_NUMERIC);
  });

  it("continues scanning after a malformed number", () => {
    const { tokens, errors } = scan("12abc + 3");
    expect(tokens.map((t) => t.type)).toEqual([
      TokenType.PLUS,
      TokenType.INTEGER_LITERAL,
      TokenType.EOF,
    ]);
    expect(errors).toHaveLength(1);
  });

  it("numbers next to delimiters/operators are fine", () => {
    expect(types("a[0]+1.5*(2)")).toEqual([
      TokenType.IDENTIFIER,
      TokenType.LEFT_BRACKET,
      TokenType.INTEGER_LITERAL,
      TokenType.RIGHT_BRACKET,
      TokenType.PLUS,
      TokenType.FLOAT_LITERAL,
      TokenType.MULTIPLY,
      TokenType.LEFT_PAREN,
      TokenType.INTEGER_LITERAL,
      TokenType.RIGHT_PAREN,
      TokenType.EOF,
    ]);
  });

  it("a[0].x keeps the DOT after a bracket", () => {
    expect(types("a[0].x")).toEqual([
      TokenType.IDENTIFIER,
      TokenType.LEFT_BRACKET,
      TokenType.INTEGER_LITERAL,
      TokenType.RIGHT_BRACKET,
      TokenType.DOT,
      TokenType.IDENTIFIER,
      TokenType.EOF,
    ]);
  });
});
