import { describe, expect, it } from "vitest";
import { Lexer, scan } from "../../src/lexer/Lexer.js";
import { TokenType } from "../../src/lexer/TokenType.js";
import { types } from "./helpers.js";

describe("identifiers", () => {
  it.each(["edad", "mga_numero", "_tmp", "MAX_EDAD", "student1", "student123", "_", "a1_b2"])(
    "%s is one IDENTIFIER",
    (source) => {
      const { tokens, errors } = scan(source);
      expect(errors).toEqual([]);
      expect(tokens[0]).toMatchObject({ type: TokenType.IDENTIFIER, lexeme: source });
      expect(tokens).toHaveLength(2);
    },
  );

  it("splits identifiers on non-identifier characters", () => {
    expect(types("a.b")).toEqual([
      TokenType.IDENTIFIER,
      TokenType.DOT,
      TokenType.IDENTIFIER,
      TokenType.EOF,
    ]);
  });

  it("recognizes a basic declaration", () => {
    const result = new Lexer("tibuok edad = 18;").scanTokens();
    expect(result.tokens.map((token) => token.type)).toEqual([
      TokenType.TIBUOK,
      TokenType.IDENTIFIER,
      TokenType.ASSIGN,
      TokenType.INTEGER_LITERAL,
      TokenType.SEMICOLON,
      TokenType.EOF,
    ]);
    expect(result.errors).toEqual([]);
  });
});

describe("whitespace and EOF", () => {
  it("empty input returns exactly one EOF and no errors", () => {
    const { tokens, errors } = scan("");
    expect(tokens).toEqual([{ type: TokenType.EOF, lexeme: "", line: 1, column: 1 }]);
    expect(errors).toEqual([]);
  });

  it("whitespace-only input returns only EOF", () => {
    expect(types("  \t\r\n  \n")).toEqual([TokenType.EOF]);
  });

  it("emits no whitespace tokens", () => {
    expect(types("tibuok     edad")).toEqual([
      TokenType.TIBUOK,
      TokenType.IDENTIFIER,
      TokenType.EOF,
    ]);
  });

  it("scanTokens is idempotent", () => {
    const lexer = new Lexer("x");
    expect(lexer.scanTokens().tokens).toHaveLength(2);
    expect(lexer.scanTokens().tokens).toHaveLength(2);
  });
});
