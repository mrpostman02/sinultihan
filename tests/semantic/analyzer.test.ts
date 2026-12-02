
import { describe, expect, it } from "vitest";
import { scan } from "../../src/lexer/Lexer.js";
import { parse } from "../../src/parser/Parser.js";
import { SemanticAnalyzer } from "../../src/semantic/SemanticAnalyzer.js";


describe("SemanticAnalyzer", () => {
    it("reports duplicate local declarations from parsed source", () => {
        const source = [
            "sugod () {",
            "    tibuok edad = 18;",
            "    tibuok edad = 25;",
            "}"
        ].join("\n");

        const lexical = scan(source);

        expect(lexical.errors).toEqual([]);

        const parsed = parse(lexical.tokens);

        expect(parsed.errors).toEqual([]);
        expect(parsed.ast).not.toBeNull();

        if(parsed.ast === null){
            throw new Error("Expected a valid AST");
        }

        const analyzer = new SemanticAnalyzer(parsed.ast);

        analyzer.analyze();

        expect(analyzer.diagnostics).toHaveLength(1);
        expect(analyzer.diagnostics[0]).toMatchObject({
            code: "DUPLICATE_DECLARATION",
            message: expect.stringContaining("edad"),
            position: {
                line: 3,
                column: 5
            }
        });

    })


    it("reports duplicate global declarations from parsed source", () => {
        const source = [
            "tibuok edad = 18;",
            "tibuok edad = 25;",
            "sugod() {}"
        ].join("\n");
        const lexical = scan(source);

        expect(lexical.errors).toEqual([]);

        const parsed = parse(lexical.tokens);

        expect(parsed.errors).toEqual([]);
        expect(parsed.ast).not.toBeNull();

        if (parsed.ast === null) {
            throw new Error("Expected a valid AST.");
        }

        expect(parsed.ast.globals).toHaveLength(2);

        const analyzer = new SemanticAnalyzer(parsed.ast);

        analyzer.analyze();

        expect(analyzer.diagnostics).toHaveLength(1);

        expect(analyzer.diagnostics[0]).toMatchObject({
            code: "DUPLICATE_DECLARATION",
            message: expect.stringContaining("edad"),
            position: {
                line: 2,
                column: 1
            }
        });
    });


    it("reports an undeclared identifier in a print statement", () => {
        const source = [
            "sugod() {",
            "    tibuok edad = 18;",
            "    ipakita(edad);",
            "    ipakita(presyo);",
            "}"
        ].join("\n");

        const lexical = scan(source);

        expect(lexical.errors).toEqual([]);
        const parsed = parse(lexical.tokens);
        expect(parsed.errors).toEqual([]);
        expect(parsed.ast).not.toBeNull();


        if (parsed.ast === null) {
            throw new Error("Expected a valid AST.");
        }
        const analyzer = new SemanticAnalyzer(parsed.ast);
        analyzer.analyze();
        expect(analyzer.diagnostics).toHaveLength(1);
        expect(analyzer.diagnostics[0]).toMatchObject({
            code: "UNDECLARED_IDENTIFIER",
            message: expect.stringContaining("presyo")
        });
    });

    it("parses a nested block containing statements", () => {
        const source = [
            "sugod() {",
            "    tibuok edad = 18;",
            "    {",
            "        ipakita(edad);",
            "    }",
            "}"
        ].join("\n");

        const lexical = scan(source);
        expect(lexical.errors).toEqual([]);


        const parsed = parse(lexical.tokens);
        expect(parsed.errors).toEqual([]);


        if (parsed.ast === null) {
            throw new Error("Expected a valid AST.");
        }

        expect(parsed.ast.main.body[1]).toMatchObject({
            kind: "BlockStatement",
            statements: [
                {
                    kind: "PrintStatement"
                }
            ]
        });
    });

    it("detects undeclared identifiers inside nested blocks", () => {
        const source = [
            "sugod() {",
            "    tibuok edad = 18;",
            "    {",
            "        ipakita(edad);",
            "        ipakita(presyo);",
            "    }",
            "}"
        ].join("\n");

        const lexical = scan(source);
        expect(lexical.errors).toEqual([]);
        const parsed = parse(lexical.tokens);
        expect(parsed.errors).toEqual([]);

        if (parsed.ast === null) {
            throw new Error("Expected a valid AST.");
        }

        const analyzer = new SemanticAnalyzer(parsed.ast);
        analyzer.analyze();
        expect(analyzer.diagnostics).toHaveLength(1);
        expect(analyzer.diagnostics[0]).toMatchObject({
            code: "UNDECLARED_IDENTIFIER",
            message: expect.stringContaining("presyo")
        });
    });

    it("reports assignments to undeclared identifiers", () => {
        const source = [
            "sugod() {",
            "    tibuok edad = 18;",
            "    edad = 25;",
            "    presyo = 100;",
            "}"
        ].join("\n");

        const lexical = scan(source);
        expect(lexical.errors).toEqual([]);

        const parsed = parse(lexical.tokens);
        expect(parsed.errors).toEqual([]);

        if (parsed.ast === null) {
            throw new Error("Expected a valid AST.");
        }

        const analyzer = new SemanticAnalyzer(parsed.ast);
        analyzer.analyze();

        expect(analyzer.diagnostics).toHaveLength(1);

        expect(analyzer.diagnostics[0]).toMatchObject({
            code: "UNDECLARED_IDENTIFIER",
            message: expect.stringContaining("presyo")
        });
    });


    it("reports reassignment of a global constant", () => {
        const source = [
            "kanunay tibuok MAX_EDAD = 100;",
            "sugod() {",
            "    MAX_EDAD = 200;",
            "}"
        ].join("\n");

        const lexical = scan(source);
        expect(lexical.errors).toEqual([]);

        const parsed = parse(lexical.tokens);
        expect(parsed.errors).toEqual([]);

        if (parsed.ast === null) {
            throw new Error("Expected a valid AST.");
        }

        expect(parsed.ast.globals[0]).toMatchObject({
            kind: "ConstantDeclaration",
            name: "MAX_EDAD"
        });

        const analyzer = new SemanticAnalyzer(parsed.ast);
        analyzer.analyze();

        expect(analyzer.diagnostics).toHaveLength(1);

        expect(analyzer.diagnostics[0]).toMatchObject({
            code: "CONSTANT_REASSIGNMENT",
            message: expect.stringContaining("MAX_EDAD"),
            position: {
                line: 3,
                column: 5
            }
        });
    });

    it("reports a type mismatch when assigning a string to an integer", () => {
        const source = [
            "sugod() {",
            "    tibuok edad = 18;",
            '    edad = "hello";',
            "}"
        ].join("\n");

        const lexical = scan(source);
        expect(lexical.errors).toEqual([]);

        const parsed = parse(lexical.tokens);
        expect(parsed.errors).toEqual([]);

        if (parsed.ast === null) {
            throw new Error("Expected a valid AST.");
        }

        const analyzer = new SemanticAnalyzer(parsed.ast);
        analyzer.analyze();

        expect(analyzer.diagnostics).toHaveLength(1);

        expect(analyzer.diagnostics[0]).toMatchObject({
            code: "TYPE_MISMATCH",
            message: expect.stringContaining("edad")
        });

        expect(analyzer.diagnostics[0]?.message).toContain("teksto");
        expect(analyzer.diagnostics[0]?.message).toContain("tibuok");
    });

    it("accepts a compatible integer assignment", () => {
        const source = [
            "sugod() {",
            "    tibuok edad = 18;",
            "    edad = 25;",
            "}"
        ].join("\n");

        const lexical = scan(source);
        expect(lexical.errors).toEqual([]);

        const parsed = parse(lexical.tokens);
        expect(parsed.errors).toEqual([]);

        if (parsed.ast === null) {
            throw new Error("Expected a valid AST.");
        }

        const analyzer = new SemanticAnalyzer(parsed.ast);
        analyzer.analyze();

        expect(analyzer.diagnostics).toEqual([]);
    });


    it("reports a type mismatch when assigning an integer to a string", () => {
        const source = [
            "sugod() {",
            '    teksto ngalan = "Ana";',
            "    ngalan = 42;",
            "}"
        ].join("\n");

        const lexical = scan(source);
        expect(lexical.errors).toEqual([]);

        const parsed = parse(lexical.tokens);
        expect(parsed.errors).toEqual([]);

        if (parsed.ast === null) {
            throw new Error("Expected a valid AST.");
        }

        const analyzer = new SemanticAnalyzer(parsed.ast);
        analyzer.analyze();

        expect(analyzer.diagnostics).toHaveLength(1);
        expect(analyzer.diagnostics[0]).toMatchObject({
            code: "TYPE_MISMATCH",
            message: expect.stringContaining("ngalan"),
            position: {
                line: 3
            }
        });

        expect(analyzer.diagnostics[0]?.message).toContain("tibuok");
        expect(analyzer.diagnostics[0]?.message).toContain("teksto");
    });

    it("allows integer-to-float widening in declarations and assignments", () => {
        const source = [
            "sugod() {",
            "    tipik presyo = 10;",
            "    presyo = 20;",
            "}"
        ].join("\n");

        const lexical = scan(source);
        expect(lexical.errors).toEqual([]);

        const parsed = parse(lexical.tokens);
        expect(parsed.errors).toEqual([]);

        if (parsed.ast === null) {
            throw new Error("Expected a valid AST.");
        }

        const analyzer = new SemanticAnalyzer(parsed.ast);
        analyzer.analyze();

        expect(analyzer.diagnostics).toEqual([]);
    });


    it("rejects a float initializer for an integer variable", () => {
        const source = [
            "sugod() {",
            "    tibuok ihap = 10.5;",
            "}"
        ].join("\n");

        const lexical = scan(source);
        expect(lexical.errors).toEqual([]);

        const parsed = parse(lexical.tokens);
        expect(parsed.errors).toEqual([]);

        if (parsed.ast === null) {
            throw new Error("Expected a valid AST.");
        }

        const analyzer = new SemanticAnalyzer(parsed.ast);
        analyzer.analyze();

        expect(analyzer.diagnostics).toHaveLength(1);
        expect(analyzer.diagnostics[0]).toMatchObject({
            code: "TYPE_MISMATCH",
            message: expect.stringContaining("ihap"),
            position: {
                line: 2
            }
        });

        expect(analyzer.diagnostics[0]?.message).toContain("tipik");
        expect(analyzer.diagnostics[0]?.message).toContain("tibuok");
    });

    it("rejects an incompatible global constant initializer", () => {
        const source = [
            "kanunay buleyano AKTIBO = 42;",
            "sugod() {}"
        ].join("\n");

        const lexical = scan(source);
        expect(lexical.errors).toEqual([]);

        const parsed = parse(lexical.tokens);
        expect(parsed.errors).toEqual([]);

        if (parsed.ast === null) {
            throw new Error("Expected a valid AST.");
        }

        const analyzer = new SemanticAnalyzer(parsed.ast);
        analyzer.analyze();

        expect(analyzer.diagnostics).toHaveLength(1);
        expect(analyzer.diagnostics[0]).toMatchObject({
            code: "TYPE_MISMATCH",
            message: expect.stringContaining("AKTIBO"),
            position: {
                line: 1
            }
        });

        expect(analyzer.diagnostics[0]?.message).toContain("tibuok");
        expect(analyzer.diagnostics[0]?.message).toContain("buleyano");
    });

})
