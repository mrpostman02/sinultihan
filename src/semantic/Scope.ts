import type { Position, TypeNode} from "../parser/AST.js";


export interface SymbolInfo{
    name: string;
    type: TypeNode;
    mutable: boolean;
    declaredAt: Position;
}

export class Scope {
    private readonly symbols = new Map<string, SymbolInfo>();

    constructor(readonly parent: Scope | null = null) {}

    declare(symbol: SymbolInfo): boolean {
        if (this.symbols.has(symbol.name)) {
            return false;
        }
        this.symbols.set(symbol.name, symbol);
        return true;

    }

    lookupLocal(name:string): SymbolInfo | undefined {
        return this.symbols.get(name);
    }

    resolve(name:string): SymbolInfo | undefined{
        const local = this.lookupLocal(name);

        if (local !== undefined){
            return local;
        }

        if (this.parent !== null){
            return this.parent.resolve(name);
        }

        return undefined;

    }

}

