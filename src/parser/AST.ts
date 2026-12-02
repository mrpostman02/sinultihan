import type { LiteralValue } from "../lexer/Token.js";
export interface Position { line: number; column: number }
export interface SourceSpan { start: Position; end?: Position }
export interface AstNode { position: Position; span: SourceSpan }
export type TypeNode = AstNode & (
  | { kind: "PrimitiveType"; name: string }
  | { kind: "UserDefinedType"; name: string }
  | { kind: "ArrayType"; elementType: TypeNode }
  | { kind: "VoidType" });
export type Assignable = AstNode & (
  | { kind: "Identifier"; name: string }
  | { kind: "ArrayAccessExpression"; array: Expression; index: Expression }
  | { kind: "FieldAccessExpression"; object: Expression; field: string });
export type CallExpression = AstNode & { kind: "FunctionCallExpression"; name: string; arguments: Expression[] };
export type Expression = Assignable | CallExpression | (AstNode & (
  | { kind: "Literal"; value: LiteralValue; literalType: string }
  | { kind: "BinaryExpression"; operator: string; left: Expression; right: Expression }
  | { kind: "UnaryExpression"; operator: string; operand: Expression }
  | { kind: "ArrayLiteralExpression"; elements: Expression[] }
  | { kind: "CastExpression"; type: TypeNode; expression: Expression }));
export interface Declaration extends AstNode { kind: "Declaration"; dataType: string; type: TypeNode; name: string; initializer: Expression | null }
export interface ConstantDeclaration extends AstNode { kind: "ConstantDeclaration"; dataType: string; type: TypeNode; name: string; initializer: Expression }
export interface Parameter extends AstNode { kind: "Parameter"; mode: "value" | "reference"; type: TypeNode; name: string }
export interface FunctionDeclaration extends AstNode { kind: "FunctionDeclaration"; name: string; returnType: TypeNode; parameters: Parameter[]; body: BlockStatement }
export interface FieldDeclaration extends AstNode { kind: "FieldDeclaration"; name: string; type: TypeNode }
export type TypeDeclaration = AstNode & (
  | { kind: "TypeAliasDeclaration"; name: string; type: TypeNode }
  | { kind: "RecordTypeDeclaration"; name: string; fields: FieldDeclaration[] });
export interface BlockStatement extends AstNode { kind: "BlockStatement"; statements: Statement[] }
export interface PrintStatement extends AstNode { kind: "PrintStatement"; arguments: Expression[] }
export type Statement =
  | Declaration
  | ConstantDeclaration
  | PrintStatement
  | BlockStatement
  | (AstNode & (  
  | { kind: "AssignmentStatement"; target: Assignable; value: Expression }
  | { kind: "InputStatement"; target: Assignable }
  | { kind: "ReturnStatement"; value: Expression | null }
  | { kind: "FunctionCallStatement"; call: CallExpression }
  | { kind: "IfStatement"; condition: Expression; thenBranch: BlockStatement; elseIfBranches: { condition: Expression; body: BlockStatement }[]; elseBranch: BlockStatement | null }
  | { kind: "WhileStatement"; condition: Expression; body: BlockStatement }
  | { kind: "ForStatement"; name: string; start: Expression; end: Expression; body: BlockStatement }
  | { kind: "RepeatUntilStatement"; body: BlockStatement; condition: Expression }));
export type GlobalDeclaration = Declaration | ConstantDeclaration | FunctionDeclaration | TypeDeclaration;
export interface Program extends AstNode { kind: "Program"; globals: GlobalDeclaration[]; main: AstNode & { kind: "MainFunction"; body: Statement[] } }
