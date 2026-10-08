import { describe, expect, it } from "vitest";
import { KEYWORDS } from "../../src/lexer/keywords.js";
import { scan } from "../../src/lexer/Lexer.js";
import { TokenType } from "../../src/lexer/TokenType.js";
import { types } from "./helpers.js";

describe("keywords", () => {
  it("recognizes every reserved word", () => {
    for (const [word, type] of KEYWORDS) {
      expect(types(word), word).toEqual([type, TokenType.EOF]);
    }
  });

  it("has all 28 reserved words", () => {
    expect(KEYWORDS.size).toBe(28);
  });

  it.each([
    ["kung", TokenType.KUNG],
    ["kungValue", TokenType.IDENTIFIER],
    ["tibuok", TokenType.TIBUOK],
    ["tibuokEdad", TokenType.IDENTIFIER],
    ["ug", TokenType.AND],
    ["o", TokenType.OR],
    ["dili", TokenType.NOT],
    ["ugma", TokenType.IDENTIFIER],
    ["oras", TokenType.IDENTIFIER],
    ["dilim", TokenType.IDENTIFIER],
  ])("%s -> %s", (source, expected) => {
    expect(types(source)).toEqual([expected, TokenType.EOF]);
  });

  it("is case-sensitive", () => {
    expect(types("Kung TIBUOK Tinuod")).toEqual([
      TokenType.IDENTIFIER,
      TokenType.IDENTIFIER,
      TokenType.IDENTIFIER,
      TokenType.EOF,
    ]);
  });

  it("tokenizes `apan kung` as two tokens", () => {
    expect(types("apan kung")).toEqual([TokenType.APAN, TokenType.KUNG, TokenType.EOF]);
  });

  it("stores boolean literal values", () => {
    const [t, b] = scan("tinuod bakak").tokens;
    expect(t).toMatchObject({ type: TokenType.TINUOD, literal: true });
    expect(b).toMatchObject({ type: TokenType.BAKAK, literal: false });
  });
});
