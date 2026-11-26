import { describe, expect, it } from "vitest";
import { Scope, type SymbolInfo} from "../../src/semantic/Scope.js";


describe("Scope" , () => {
    it("registers and retrieves a declared symbol", () => {
        const scope = new Scope();

    const edadSymbol: SymbolInfo = {
        name: "edad",
        type: {
            kind: "PrimitiveType",
            name: "tibuok",
            position : { line: 1, column: 1},
            span : {start : { line:1, column:1}}

        },
        mutable: true,
        declaredAt: { line: 1, column: 8}
    };

    const registered = scope.declare(edadSymbol);
    const found = scope.lookupLocal("edad");
    const missing = scope.lookupLocal("presyo");

    expect(registered).toBe(true);
    expect(found).toBe(edadSymbol);
    expect(missing).toBeUndefined();
    });

    it("rejects duplicate declarations without overwriting the first declared symbol", () => {
    const scope = new Scope();

    const firstSymbol: SymbolInfo = {
        name: "edad",
        type: {
            kind: "PrimitiveType",
            name: "tibuok",
            position: { line:2, column: 5},
            span : {start : {line:2, column: 5}}
        },
        mutable: true,
        declaredAt: { line: 2, column: 12}
    };

    const secondSymbol: SymbolInfo = {
        ...firstSymbol, // spread syntax ni
        mutable: false,
        declaredAt: { line: 3, column: 12}
    };

    const firstResult = scope.declare(firstSymbol);
    const secondResult = scope.declare(secondSymbol);
    const stored = scope.lookupLocal("edad");

    expect(firstResult).toBe(true);
    expect(secondResult).toBe(false);
    expect(stored).toBe(firstSymbol);
    expect(stored).not.toBe(secondSymbol);
    });


    it("resolves parents symbols and prefers nearest scope", () => {
        const globalScope = new Scope();
        const mainScope = new Scope(globalScope);
        const innerScope = new Scope(mainScope);



        const globalEdad: SymbolInfo = {
            name:"edad",
            type: {
                kind: "PrimitiveType",
                name: "tibuok" ,
                position: { line: 1, column : 1},
                span: { start: {line: 1, column: 1}}
            },
            mutable: true,
            declaredAt: { line: 1, column: 8}
        };

        const mainPresyo: SymbolInfo = {
            ...globalEdad, // spread syntax napod
            name: "presyo",
            declaredAt: {line: 3, column:5}
        };


        expect(globalScope.declare(globalEdad)).toBe(true);
        expect(mainScope.declare(mainPresyo)).toBe(true);

        // search locally versus through parent scopes.
        expect(innerScope.lookupLocal("edad")).toBeUndefined();
        expect(innerScope.resolve("edad")).toBe(globalEdad);
        expect(innerScope.resolve("presyo")).toBe(mainPresyo);

        // missing names and lookup direction
        expect(innerScope.resolve("wala")).toBeUndefined();
        expect(globalScope.resolve("presyo")).toBeUndefined();

        // Test nearest-scope precedence, not permission to shadow.
        const innerEdad: SymbolInfo = {
            ...globalEdad,
            mutable: false,
            declaredAt: { line: 5, column: 9}
        };

        expect(innerScope.declare(innerEdad)).toBe(true);
        expect(innerScope.resolve("edad")).toBe(innerEdad);
        expect(globalScope.resolve("edad")).toBe(globalEdad);


    });


});
