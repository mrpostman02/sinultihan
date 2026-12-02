import type { Statement, Expression, Position, Program, TypeNode } from "../parser/AST.js";
import { Scope, type SymbolInfo } from "./Scope.js";
import { TokenType as T } from "../lexer/TokenType.js";

// Store the error code, explanation, and source location for reporting.
export interface SemanticDiagnostic {
    code: string;
    message: string;
    binisayaMessage: string;
    position: Position;
}

// Walk the parsed program and collect errors from the semantic rules implemented here.
export class SemanticAnalyzer{
    readonly globalScope: Scope;
    readonly mainScope: Scope;
    readonly diagnostics: SemanticDiagnostic[]=[];

    // Create separate global and main scopes so main can resolve global names through its parent.
    constructor(readonly program:Program) {
        this.globalScope = new Scope();
        this.mainScope = new Scope(this.globalScope);
    }

    // Register global declarations first, then inspect the statements inside sugod().
    analyze(): void {
        const typeNames = new Set<string>();
        for (const declaration of this.program.globals) {
            if (declaration.kind === "Declaration" || declaration.kind === "ConstantDeclaration") {
                this.declare(this.globalScope, {
                    name: declaration.name,
                    type: declaration.type,
                    mutable: declaration.kind === "Declaration",
                    declaredAt: declaration.position
                });

                // Check a global initializer when its primitive literal type is known.
                if (declaration.initializer !== null) {
                    this.checkPrimitiveAssignment(declaration.name, declaration.type, declaration.initializer);
                }
            } else if (declaration.kind === "FunctionDeclaration") {
                this.declare(this.globalScope, {
                    kind: "function",
                    name: declaration.name,
                    type: declaration.returnType,
                    mutable: false,
                    declaredAt: declaration.position,
                    parameters: declaration.parameters.map(({ name, type, mode, position }) => ({ name, type, mode, declaredAt: position }))
                });
                this.checkNames(declaration.parameters);
            } else {
                if (typeNames.has(declaration.name)) this.duplicate(declaration.name, declaration.position);
                typeNames.add(declaration.name);
                if (declaration.kind === "RecordTypeDeclaration") this.checkNames(declaration.fields);
            }
        }
        // Check main statements using a scope that can also resolve global declarations.
        this.visitStatements(this.program.main.body, this.mainScope);
    }

    // Add a symbol and report a duplicate in the same scope.
    private declare(scope: Scope, symbol: SymbolInfo): void {
        if (!scope.declare(symbol)) this.duplicate(symbol.name, symbol.declaredAt);
    }

    // Check that names in a parameter list or a record are unique.
    private checkNames(declarations: readonly { name: string; position: Position }[]): void {
        const names = new Set<string>();
        for (const { name, position } of declarations) {
            if (names.has(name)) this.duplicate(name, position);
            names.add(name);
        }
    }

    // Report a name that is already declared in the same scope.
    private duplicate(name: string, position: Position): void {
        this.diagnostics.push({
            code: "DUPLICATE_DECLARATION",
            message: `Identifier '${name}' is already declared in this scope.`,
            binisayaMessage: `Na-declare na ang '${name}' diri sa scope.`,
            position
        });
    }

    // Inspect each statement's AST kind to decide which semantic check to perform.
    private visitStatements(statements: Statement[], scope: Scope): void {
        for (const statement of statements) {

            if (statement.kind === "Declaration") {
                this.declare(scope, {
                    name: statement.name,
                    type: statement.type,
                    mutable: true,
                    declaredAt: statement.position
                });

                // Check the initializer when its primitive literal type is known.
                if (statement.initializer !== null) {
                    this.checkPrimitiveAssignment(statement.name, statement.type, statement.initializer);
                }
            }


            // Inspect print arguments for direct identifiers that must already be declared.
            if (statement.kind === "PrintStatement") {
                for (const expression of statement.arguments) {
                    this.visitExpression(expression, scope)
                }
            }
            // Visit a nested block using its own scope.
            if (statement.kind === "BlockStatement") {
                this.visitStatements(statement.statements, new Scope(scope));
            }
            // Check direct identifier assignments for missing names, mutability, and supported type errors.
            if (statement.kind === "AssignmentStatement") {
                if (statement.target.kind === "Identifier") {

                    this.visitExpression(statement.target, scope);
                    // Retrieve SymbolInfo for the target, or undefined if no declaration was found.
                    const symbol = scope.resolve(statement.target.name);
                    if (symbol?.kind === "function") {
                        this.diagnostics.push({
                            code: "TYPE_MISMATCH",
                            message: `Cannot assign to function '${statement.target.name}'.`,
                            binisayaMessage: `Dili puwede i-assign og value ang function nga '${statement.target.name}'.`,
                            position: statement.target.position
                        });
                        continue;
                    }
                    // The mutable flag tells us whether reassignment is allowed.
                    if (symbol !== undefined && symbol.mutable === false) {
                        this.diagnostics.push({
                            code: "CONSTANT_REASSIGNMENT",
                            message: `Cannot reassign constant '${statement.target.name}'.`,
                            binisayaMessage: `Dili puwede usbon ang value sa constant nga '${statement.target.name}'.`,
                            position: statement.target.position
                        });
                    }

                    // Check a direct literal against the target's declared primitive type.
                    if (symbol !== undefined) {
                        this.checkPrimitiveAssignment(statement.target.name, symbol.type, statement.value);
                    }

                }
            }

        }
    }

    // Resolve direct Identifier expressions; other expression kinds are not yet traversed.
    private visitExpression(expression: Expression, scope: Scope): void {
        switch (expression.kind) {
            case "Identifier": {
                const symbol = scope.resolve(expression.name);
                // No matching symbol means the identifier has not been declared in the searched scopes.
                if (symbol === undefined) {
                    this.diagnostics.push({
                        code: "UNDECLARED_IDENTIFIER",
                        message: `Identifier '${expression.name}' is not declared.`,
                        binisayaMessage: `Wala pa na-declare ang '${expression.name}'.`,
                        position: expression.position
                    });
                } else if (symbol.kind === "function") {
                    this.diagnostics.push({
                        code: "TYPE_MISMATCH",
                        message: `Function '${expression.name}' must be called to produce a value.`,
                        binisayaMessage: `I-call ang function nga '${expression.name}' para makuha ang value.`,
                        position: expression.position
                    });
                }

                break;
            }
        }
    }

    // Map a literal token type to its corresponding Sinultihan primitive type.
    private literalPrimitiveType(expression: Expression): string | undefined {
        if (expression.kind !== "Literal") {
            return undefined;
        }

        switch (expression.literalType) {
            case T.INTEGER_LITERAL:
                return "tibuok";

            case T.FLOAT_LITERAL:
                return "tipik";

            case T.STRING_LITERAL:
                return "teksto";

            case T.CHAR_LITERAL:
                return "letra";

            case T.TINUOD:
            case T.BAKAK:
                return "buleyano";

            default:
                return undefined;
        }
    }


    // Check known literal types and allow integer-to-float widening.
    private checkPrimitiveAssignment(name: string, type: TypeNode, value: Expression): void {
        if (type.kind !== "PrimitiveType") return;

        const assignedType = this.literalPrimitiveType(value);
        if (assignedType === undefined ||
            assignedType === type.name ||
            (type.name === "tipik" && assignedType === "tibuok")) return;

        this.diagnostics.push({
            code: "TYPE_MISMATCH",
            message: `Cannot assign '${assignedType}' to '${type.name}' variable '${name}'.`,
            binisayaMessage: `Dili puwede i-assign ang '${assignedType}' sa '${name}' kay '${type.name}' ang type niini.`,
            position: value.position
        });
    }


}
