import type { Statement, Expression, Position, Program } from "../parser/AST.js";
import { Scope } from "./Scope.js";
import { TokenType as T } from "../lexer/TokenType.js";

// Store the error code, explanation, and source location for reporting.
export interface SemanticDiagnostic {
    code: string;
    message: string;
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
        for (const declaration of this.program.globals) {
            if  ( 
                 // Only declaration nodes handled here can be registered as global symbols.
                 declaration.kind === "Declaration" || 
                 declaration.kind === "ConstantDeclaration"
            )   {   // Store the declared type and mutability for later semantic checks.
                    const registered = this.globalScope.declare({
                        name: declaration.name,
                        type: declaration.type,
                        mutable: declaration.kind ==="Declaration",
                        declaredAt: declaration.position
                    });
                    // A failed registration means this name already exists in the same scope.
                    if (!registered){
                        this.diagnostics.push({
                            code:"DUPLICATE_DECLARATION",
                            message: `Identifier '${declaration.name}' is already declared in this scope.`,
                            position: declaration.position
                        });
                    }
                }
        }
        // Check main statements using a scope that can also resolve global declarations.
        this.visitStatements(this.program.main.body, this.mainScope);
    }
    // Inspect each statement's AST kind to decide which semantic check to perform.
    private visitStatements(statements: Statement[], scope: Scope): void {
        for (const statement of statements) {

            if (statement.kind === "Declaration") {
                const registered = scope.declare({
                    name: statement.name,
                    type: statement.type,
                    mutable: true,
                    declaredAt: statement.position
                });

                if (!registered) {
                    this.diagnostics.push({
                        code: "DUPLICATE_DECLARATION",
                        message: `Identifier '${statement.name}' is already declared in this scope.`,
                        position: statement.position
                    });
                }
            }
            // Inspect print arguments for direct identifiers that must already be declared.
            if (statement.kind === "PrintStatement") {
                for (const expression of statement.arguments) {
                    this.visitExpression(expression, scope)
                }
            }
            // Visit statements inside a direct block using the same scope for now.
            if (statement.kind === "BlockStatement") {
                this.visitStatements(statement.statements, scope);
            }
            // Check direct identifier assignments for missing names, mutability, and supported type errors.
            if (statement.kind === "AssignmentStatement") {
                if (statement.target.kind === "Identifier") {

                    this.visitExpression(statement.target, scope);
                    // Retrieve SymbolInfo for the target, or undefined if no declaration was found.
                    const symbol = scope.resolve(statement.target.name);
                    // The symbol's mutable flag tells us whether reassignment is allowed.
                    if (symbol !== undefined && symbol.mutable === false) {
                        this.diagnostics.push({
                            code: "CONSTANT_REASSIGNMENT",
                            message: `Cannot reassign constant '${statement.target.name}'.`,
                            position: statement.target.position
                        });
                    }
                    // Compare the declared primitive type with the assigned literal's type.
                    if (symbol !== undefined && 
                        symbol.type.kind === "PrimitiveType"
                    ) {
                        const assignedType = this.literalPrimitiveType(statement.value);
                        // Currently reject only a teksto literal assigned to a tibuok variable.
                        if (
                            symbol.type.name === "tibuok" &&
                            assignedType === "teksto"
                        ) {
                            this.diagnostics.push({
                                code: "TYPE_MISMATCH",
                                message: `Cannot assign '${assignedType}' to '${symbol.type.name}' variable '${statement.target.name}'.`,
                                position: statement.value.position
                            });
                        }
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

}