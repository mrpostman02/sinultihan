
import { describe, expect, it } from "vitest";
import type { TypeNode } from "../../src/parser/AST.js";
import { scan } from "../../src/lexer/Lexer.js";
import { parse } from "../../src/parser/Parser.js";
import {
    Scope,
    type FunctionSymbolInfo
} from "../../src/semantic/Scope.js";

const position = { line: 1, column: 1 };

// Create a primitive type for a symbol test.
function primitiveType(name: string): TypeNode {
    return {
        kind: "PrimitiveType",
        name,
        position,
        span: { start: position }
    };
}

// Create a function symbol with sample parameters.
function makeFunction(name: string): FunctionSymbolInfo {
    return {
        kind: "function",
        name,
        type: primitiveType("tibuok"),
        mutable: false,
        declaredAt: position,
        parameters: [
            {
                name: "a",
                type: primitiveType("tibuok"),
                mode: "value",
                declaredAt: position
            },
            {
                name: "b",
                type: primitiveType("tipik"),
                mode: "reference",
                declaredAt: position
            }
        ]
    };
}

describe("function symbols", () => {
    it("stores a signature produced from Eddie's parsed AST", () => {
        const source = [
            "buhat tibuok dugang(tibuok a, tudlo tipik b) {",
            "    ibalik a;",
            "}",
            "sugod() {}"
        ].join("\n");

        const lexical = scan(source);
        expect(lexical.errors).toEqual([]);

        const parsed = parse(lexical.tokens);
        expect(parsed.errors).toEqual([]);

        if (parsed.ast === null) {
            throw new Error("Expected a valid AST.");
        }

        const declaration = parsed.ast.globals.find(
            node => node.kind === "FunctionDeclaration"
        );

        if (declaration?.kind !== "FunctionDeclaration") {
            throw new Error("Expected a function declaration.");
        }

        // Copy the function declaration facts into the symbol table.
        const signature: FunctionSymbolInfo = {
            kind: "function",
            name: declaration.name,
            type: declaration.returnType,
            mutable: false,
            declaredAt: declaration.position,
            parameters: declaration.parameters.map(parameter => ({
                name: parameter.name,
                type: parameter.type,
                mode: parameter.mode,
                declaredAt: parameter.position
            }))
        };

        const globals = new Scope();
        const main = new Scope(globals);

        expect(globals.declare(signature)).toBe(true);
        expect(main.lookupLocal("dugang")).toBeUndefined();

        const resolved = main.resolve("dugang");

        expect(resolved?.kind).toBe("function");

        if (resolved?.kind !== "function") {
            throw new Error("Expected a function symbol.");
        }

        expect(resolved.type).toMatchObject({
            kind: "PrimitiveType",
            name: "tibuok"
        });

        expect(resolved.parameters.map(parameter => ({
            name: parameter.name,
            mode: parameter.mode,
            type: parameter.type.kind === "PrimitiveType"
                ? parameter.type.name
                : parameter.type.kind
        }))).toEqual([
            { name: "a", mode: "value", type: "tibuok" },
            { name: "b", mode: "reference", type: "tipik" }
        ]);

        expect(resolved.declaredAt).toEqual(declaration.position);
    });

    it("rejects duplicate functions in the same scope", () => {
        const scope = new Scope();

        const original = makeFunction("dugang");
        const duplicate = makeFunction("dugang");

        expect(scope.declare(original)).toBe(true);
        expect(scope.declare(duplicate)).toBe(false);

        // The first signature must remain registered.
        expect(scope.lookupLocal("dugang")).toBe(original);
    });

    it("rejects a function and variable sharing a local name", () => {
        const scope = new Scope();

        const variable = {
            name: "dugang",
            type: primitiveType("tibuok"),
            mutable: true,
            declaredAt: position
        };

        expect(scope.declare(variable)).toBe(true);
        expect(scope.declare(makeFunction("dugang"))).toBe(false);

        // Test the reverse registration order too.
        const otherScope = new Scope();

        expect(otherScope.declare(makeFunction("dugang"))).toBe(true);
        expect(otherScope.declare(variable)).toBe(false);
    });

    it("resolves global functions from distinct child scopes", () => {
        const globals = new Scope();
        const firstScope = new Scope(globals);
        const secondScope = new Scope(globals);

        const signature = makeFunction("dugang");

        expect(globals.declare(signature)).toBe(true);

        expect(firstScope.lookupLocal("dugang")).toBeUndefined();
        expect(secondScope.lookupLocal("dugang")).toBeUndefined();

        expect(firstScope.resolve("dugang")).toBe(signature);
        expect(secondScope.resolve("dugang")).toBe(signature);

        expect(firstScope.resolve("missing")).toBeUndefined();
    });
});
