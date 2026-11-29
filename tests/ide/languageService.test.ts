import { describe, expect, it } from "vitest";
import { complete, indentSnippet, inspectSource, templates } from "../../src/ide/languageService.js";
import { scan } from "../../src/lexer/Lexer.js";
import { parse } from "../../src/parser/Parser.js";

describe("IDE language service", () => {
  it("colors lexer output and comments using exact source ranges", () => {
    const source = '\ufeff/* 💡\ncomment */ sugod() { tibuok n = 2 + 1; ipakita("//", tinuod); } // done';
    const { spans, tokens } = inspectSource(source);
    const ranges = spans.map(span => [span.category, source.slice(span.start, span.end)]);
    expect(ranges).toEqual(expect.arrayContaining([
      ["comment", "/* 💡\ncomment */"], ["comment", "// done"], ["keyword", "sugod"], ["type", "tibuok"],
      ["identifier", "n"], ["operator", "+"], ["number", "2"], ["string", '"//"'], ["boolean", "tinuod"], ["delimiter", "("],
    ]));
    expect(tokens).toEqual(scan(source).tokens);
  });

  it("completes keywords, constructs and functions while a body is unfinished", () => {
    expect(complete("sam", 3).items).toEqual(expect.arrayContaining([
      expect.objectContaining({ label: "samtang", kind: "Keyword" }),
      expect.objectContaining({ label: "samtang loop", kind: "Construct" }),
    ]));
    const source = "buhat Numero[] lista() {\n  lisx";
    const result = complete(source, source.length - 1);
    expect(result).toMatchObject({ start: source.lastIndexOf("lisx"), end: source.length });
    expect(result.items).toContainEqual({ label: "lista()", text: "lista()", kind: "Function", caret: 6 });
    expect(complete("apan ku", 7).items[0]).toMatchObject({ label: "apan kung", kind: "Construct" });
  });

  it("suppresses autocomplete inside comments and quoted literals", () => {
    expect(complete("/* lang", 7).items).toEqual([]);
    expect(complete('"sug"', 4).items).toEqual([]);
  });

  it("provides templates that parse in their intended positions", () => {
    for (const [name, text] of Object.entries(templates)) {
      let source = `sugod() {\n${text}\n}`;
      if (name === "Main program") source = text;
      else if (name === "Function" || name === "Record") source = `${text}\nsugod() {}`;
      const { tokens, errors } = scan(source);
      expect(errors, name).toEqual([]);
      expect(parse(tokens).errors, name).toEqual([]);
    }
    expect(indentSnippet("kung (tinuod) {\n    ipakita();\n}", "sugod() {\n    ku", 14)).toBe("kung (tinuod) {\n        ipakita();\n    }");
  });
});
