import { register } from "node:module";
import type { Statement, Expression, Position, Program } from "../parser/AST.js";
import { Scope } from "./Scope.js";
import { TokenType as T } from "../lexer/TokenType.js";


export interface SemanticDiagnostic {
    code: string;
    message: string;
    position: Position;
}

export class SemanticAnalyzer{
    readonly globalScope: Scope;
    readonly mainScope: Scope;
    readonly diagnostics: SemanticDiagnostic[]=[];


    constructor(readonly program:Program) {
        this.globalScope = new Scope();
        this.mainScope = new Scope(this.globalScope);
    }


    analyze(): void {
        for(const declaration of this.program.globals){
            if(
                declaration.kind === "Declaration" ||
                declaration.kind === "ConstantDeclaration"
            )   {
                    const registered = this.globalScope.declare({
                        name: declaration.name,
                        type: declaration.type,
                        mutable: declaration.kind ==="Declaration",
                        declaredAt: declaration.position
                    });

                    if (!registered){
                        this.diagnostics.push({
                            code:"DUPLICATE_DECLARATION",
                            message: `Identifier '${declaration.name}' is already declared in this scope.`,
                            position: declaration.position
                        })
                    }
                
                }
        }

        this.visitStatements(this.program.main.body, this.mainScope);
    }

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

            if (statement.kind === "PrintStatement") {
                for (const expression of statement.arguments) {
                    this.visitExpression(expression, scope)
                }
            }

            if (statement.kind === "BlockStatement") {
                this.visitStatements(statement.statements, scope);
            }

            ////
            if (statement.kind === "AssignmentStatement") {
                if (statement.target.kind === "Identifier") {

                    this.visitExpression(statement.target, scope);
                    const symbol = scope.resolve(statement.target.name);

                    if (symbol !== undefined && symbol.mutable === false) {
                        this.diagnostics.push({
                            code: "CONSTANT_REASSIGNMENT",
                            message: `Cannot reassign constant '${statement.target.name}'.`,
                            position: statement.target.position
                        });
                    }

                    if (symbol !== undefined &&
                        symbol.type.kind === "PrimitiveType"
                    ) {
                        const assignedType = this.literalPrimitiveType(statement.value);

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


    private visitExpression(expression: Expression, scope: Scope): void {
        switch (expression.kind) {
            case "Identifier": {
                const symbol = scope.resolve(expression.name);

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

    // compare type against type for variables (for cases like when assigning string to an integer)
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










