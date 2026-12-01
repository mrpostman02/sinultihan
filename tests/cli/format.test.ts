import { describe, expect, it } from "vitest";
import { formatErrorList, formatReport, formatTokenTable } from "../../src/cli/format.js";
import { scan } from "../../src/lexer/Lexer.js";

describe("format", () => {
  it("prints an aligned token table", () => {
    const table = formatTokenTable(scan("tibuok edad = 18;").tokens);
    expect(table.split("\n")).toEqual([
      "TYPE             LEXEME  LITERAL  LINE  COLUMN",
      "----------------------------------------------",
      "TIBUOK           tibuok           1     1",
      "IDENTIFIER       edad             1     8",
      "ASSIGN           =                1     13",
      "INTEGER_LITERAL  18      18       1     15",
      "SEMICOLON        ;                1     17",
      "EOF                               1     18",
    ]);
  });

  it("prints None when there are no errors", () => {
    expect(formatErrorList([])).toBe("None");
  });

  it("prints lexical errors in Bisaya with their source positions", () => {
    expect(formatErrorList(scan("  @").errors)).toBe('1. Sayop sa Letra [Linya 1, Kolum 3]: Wala mailhi ang simbolo "@".');
  });

  it("handles very large token lists", () => {
    const source = "x = 1;\n".repeat(100_000);
    const result = scan(source);
    const report = formatReport({ file: "big.sin", source, result, elapsedMs: 1, showTokens: true });
    expect(report).toContain("Total tokens: 400001");
  });
});
