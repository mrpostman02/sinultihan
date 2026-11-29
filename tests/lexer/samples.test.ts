import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { scan } from "../../src/lexer/Lexer.js";
import { LexerErrorKind } from "../../src/lexer/LexerError.js";
import { TokenType } from "../../src/lexer/TokenType.js";

// Load a source sample used by the lexer tests.
const read = (name: string) => readFileSync(new URL(`../../samples/${name}`, import.meta.url), "utf8");

describe("sample programs", () => {
  it.each(["01-basic.sin", "02-control-flow.sin", "03-literals-comments.sin", "04-arrays-records.sin"])(
    "%s scans without errors",
    (name) => {
      const { tokens, errors } = scan(read(name));
      expect(errors).toEqual([]);
      expect(tokens.at(-1)!.type).toBe(TokenType.EOF);
    },
  );

  it("05-errors.sin reports every intended error and keeps scanning", () => {
    const { tokens, errors } = scan(read("05-errors.sin"));
    expect(errors.map((e) => [e.kind, e.lexeme, e.line])).toEqual([
      [LexerErrorKind.MALFORMED_FLOAT, ".5", 3],
      [LexerErrorKind.MALFORMED_FLOAT, "5.", 4],
      [LexerErrorKind.MALFORMED_NUMERIC, "32432bace12awf", 5],
      [LexerErrorKind.MALFORMED_INTEGER, "01", 6],
      [LexerErrorKind.UNTERMINATED_STRING, '"wala gisirad-an', 7],
      [LexerErrorKind.INVALID_CHARACTER, "'ab'", 8],
      [LexerErrorKind.UNKNOWN_SYMBOL, "@", 9],
    ]);
    expect(tokens.some((t) => t.lexeme === "okay" && t.line === 12)).toBe(true);
  });
});
