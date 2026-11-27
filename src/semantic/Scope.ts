import type { Position, TypeNode} from "../parser/AST.js";

// Keep the declared type, mutability, and location for later semantic checks.
export interface SymbolInfo{
    name: string;
    type: TypeNode;
    mutable: boolean;
    declaredAt: Position;
}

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
    lookupLocal(name:string): SymbolInfo | undefined {
        return this.symbols.get(name);
    }

    // Search the nearest declaration first, then continue through parent scopes.
    resolve(name:string): SymbolInfo | undefined{
        const local = this.lookupLocal(name);

        if (local !== undefined){
            return local;
        }

        // If the name is not here, ask the enclosing scope to resolve it.
        if (this.parent !== null){
            return this.parent.resolve(name);
        }

        // No declaration was found, so semantic checks receive undefined.
        return undefined;

    }

}

