
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { scan } from "../../src/lexer/Lexer.js";
import { parse } from "../../src/parser/Parser.js";
import { SemanticAnalyzer } from "../../src/semantic/SemanticAnalyzer.js";

// Read a semantic analysis sample.
function loadSource(filename: string): string {
    const fileUrl = new URL(
        `../../samples/semantic/${filename}`,
        import.meta.url
    );

    return readFileSync(fileUrl, "utf8");
}

// Check a sample after confirming it scans and parses cleanly.
function analyzeSource(source: string): SemanticAnalyzer {
    const lexical = scan(source);

    expect(lexical.errors).toEqual([]);

    const parsed = parse(lexical.tokens);

    expect(parsed.errors).toEqual([]);

    if (parsed.ast === null) {
        throw new Error("Expected a valid AST.");
    }

    const analyzer = new SemanticAnalyzer(parsed.ast);
    analyzer.analyze();

    return analyzer;
}

describe("Long Sinultihan programs", () => {

    it("accepts a valid 50-line program", () => {
        const source = loadSource("long-valid.sin");

        const lines = source.trimEnd().split(/\r?\n/);
        expect(lines).toHaveLength(50);

        const analyzer = analyzeSource(source);

        expect(analyzer.diagnostics).toEqual([]);
    });

    it("reports 23 semantic errors in an 80-line program", () => {
        const source = loadSource("long-invalid.sin");

        const lines = source.trimEnd().split(/\r?\n/);
        expect(lines).toHaveLength(80);

        const analyzer = analyzeSource(source);

        const diagnostics = analyzer.diagnostics;

        expect(diagnostics).toHaveLength(23);

        // Count errors with the selected code.
        const countCode = (code: string): number => {
            return diagnostics.filter(
                diagnostic => diagnostic.code === code
            ).length;
        };

        expect(countCode("DUPLICATE_DECLARATION")).toBe(3);
        expect(countCode("UNDECLARED_IDENTIFIER")).toBe(13);
        expect(countCode("CONSTANT_REASSIGNMENT")).toBe(3);
        expect(countCode("TYPE_MISMATCH")).toBe(4);

        const errorLines = diagnostics
            .map(diagnostic => diagnostic.position.line)
            .sort((a, b) => a - b);

        expect(errorLines).toEqual([
            3, 15, 16, 20, 22, 23, 24, 25,
            27, 32, 33, 37, 43, 44, 45, 48,
            50, 57, 58, 59, 60, 68, 69
        ]);
    });

});
