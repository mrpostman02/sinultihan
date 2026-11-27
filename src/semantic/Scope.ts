import type { Parameter, Position, TypeNode} from "../parser/AST.js";

// Store declaration details needed for variable and constant checks.
export interface ValueSymbolInfo {
    kind?: "value";
    name: string;
    type: TypeNode;
    mutable: boolean;
    declaredAt: Position;
}

// Keep formal parameters in their declared order.
export interface FunctionParameterInfo {
    name: string;
    type: TypeNode;
    mode: Parameter["mode"];
    declaredAt: Position;
}

// A function's type is its return type.
export interface FunctionSymbolInfo {
    kind: "function";
    name: string;
    type: TypeNode;
    mutable: false;
    declaredAt: Position;
    parameters: readonly FunctionParameterInfo[];
}

// Both declaration categories use the same scope infrastructure.
export type SymbolInfo = ValueSymbolInfo | FunctionSymbolInfo;


export class Scope {
    // Each scope stores its own declared names in a map.
    private readonly symbols = new Map<string, SymbolInfo>();

    // The parent link lets an inner scope search enclosing declarations.
    constructor(readonly parent: Scope | null = null) {}

    // Reject names already declared here without replacing the original symbol.
    declare(symbol: SymbolInfo): boolean {
        if (this.symbols.has(symbol.name)) {
            return false;
        }

        this.symbols.set(symbol.name, symbol);
        return true;
    }

    // Check this scope only, without searching its parent.
    lookupLocal(name: string): SymbolInfo | undefined {
        return this.symbols.get(name);
    }

    // Search the nearest declaration first, then continue through parent scopes.
    resolve(name: string): SymbolInfo | undefined {
        const local = this.lookupLocal(name);

        if (local !== undefined) {
            return local;
        }

        // Ask the enclosing scope if the name was not declared here.
        if (this.parent !== null) {
            return this.parent.resolve(name);
        }

        // No matching declaration exists in the searched scope chain.
        return undefined;
    }
}
