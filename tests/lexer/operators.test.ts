import { describe, expect, it } from "vitest";
import { TokenType } from "../../src/lexer/TokenType.js";
import { types } from "./helpers.js";

describe("operators", () => {
  it.each([
    ["+", TokenType.PLUS],
    ["-", TokenType.MINUS],
    ["*", TokenType.MULTIPLY],
    ["/", TokenType.DIVIDE],
    ["%", TokenType.MODULO],
    ["=", TokenType.ASSIGN],
    ["==", TokenType.EQUAL],
    ["!=", TokenType.NOT_EQUAL],
    ["<", TokenType.LESS_THAN],
    ["<=", TokenType.LESS_EQUAL],
    [">", TokenType.GREATER_THAN],
    [">=", TokenType.GREATER_EQUAL],
  ])("%s -> %s", (source, expected) => {
    expect(types(source)).toEqual([expected, TokenType.EOF]);
  });

  it("uses longest match", () => {
    expect(types("===")).toEqual([TokenType.EQUAL, TokenType.ASSIGN, TokenType.EOF]);
    expect(types("<==")).toEqual([TokenType.LESS_EQUAL, TokenType.ASSIGN, TokenType.EOF]);
    expect(types("= =")).toEqual([TokenType.ASSIGN, TokenType.ASSIGN, TokenType.EOF]);
  });

  it("handles operators without spaces", () => {
    expect(types("a>=b!=c")).toEqual([
      TokenType.IDENTIFIER,
      TokenType.GREATER_EQUAL,
      TokenType.IDENTIFIER,
      TokenType.NOT_EQUAL,
      TokenType.IDENTIFIER,
      TokenType.EOF,
    ]);
  });
});

describe("delimiters", () => {
  it.each([
    ["(", TokenType.LEFT_PAREN],
    [")", TokenType.RIGHT_PAREN],
    ["{", TokenType.LEFT_BRACE],
    ["}", TokenType.RIGHT_BRACE],
    ["[", TokenType.LEFT_BRACKET],
    ["]", TokenType.RIGHT_BRACKET],
    [",", TokenType.COMMA],
    [";", TokenType.SEMICOLON],
    [".", TokenType.DOT],
  ])("%s -> %s", (source, expected) => {
    expect(types(source)).toEqual([expected, TokenType.EOF]);
  });
});
