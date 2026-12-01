import type { Token } from "../lexer/Token.js";
import { TokenType as T } from "../lexer/TokenType.js";
import type * as A from "./AST.js";
import { ParserError, type ParserExpectation } from "./ParserError.js";
export interface ParserResult { ast: A.Program | null; errors: ParserError[] }
const primitives = new Set([T.TIBUOK, T.TIPIK, T.TEKSTO, T.LETRA, T.BULEYANO]);
const literals = new Set([T.INTEGER_LITERAL, T.FLOAT_LITERAL, T.STRING_LITERAL, T.CHAR_LITERAL, T.TINUOD, T.BAKAK]);
const precedence: readonly (readonly T[])[] = [[T.OR], [T.AND], [T.EQUAL, T.NOT_EQUAL], [T.LESS_THAN, T.LESS_EQUAL, T.GREATER_THAN, T.GREATER_EQUAL], [T.PLUS, T.MINUS], [T.MULTIPLY, T.DIVIDE, T.MODULO]];
const starters = new Set([...primitives, T.KUNG, T.SAMTANG, T.ALANG, T.BALIK, T.DAWAT, T.IPAKITA, T.IBALIK, T.LEFT_BRACE, T.IDENTIFIER]);
const globals = new Set([...primitives, T.KANUNAY, T.MATANG, T.BUHAT, T.SUGOD, T.IDENTIFIER]);
// Parse the language with handwritten grammar rules.
export class Parser {
  private current = 0;
  private errors: ParserError[] = [];
  // Require a token stream with one end-of-file token.
  constructor(private readonly tokens: readonly Token[]) {
    if (!tokens.length || tokens[tokens.length - 1]?.type !== T.EOF || tokens.slice(0, -1).some(t => t.type === T.EOF)) {
      throw new TypeError("Expected lexer tokens ending in exactly one EOF token.");
    }
  }
  // Parse a fresh program and collect syntax errors.
  parse(): ParserResult {
    this.current = 0;
    this.errors = [];
    let ast: A.Program | null = null;
    try { ast = this.program(); } catch (error) { this.record(error); }
    // A recovered tree is useful internally, but never expose an incomplete program.
    return { ast: this.errors.length ? null : ast, errors: [...this.errors] };
  }
  // Read global declarations followed by the main block.
  private program(): A.Program {
    const start = this.peek();
    const declarations: A.GlobalDeclaration[] = [];
    while (!this.check(T.SUGOD) && !this.isAtEnd()) {
      const before = this.current;
      try { declarations.push(this.globalDeclaration()); }
      catch (error) { this.record(error); this.synchronize(before, true); }
    }
    const mainStart = this.consume(T.SUGOD);
    this.consume(T.LEFT_PAREN); this.consume(T.RIGHT_PAREN);
    const block = this.block();
    this.consume(T.EOF, "Expected end of file after main function.", "afterMain");
    return { kind: "Program", globals: declarations, main: { kind: "MainFunction", body: block.statements, ...this.location(mainStart) }, ...this.location(start) };
  }
  // Choose the grammar rule for a top-level declaration.
  private globalDeclaration(): A.GlobalDeclaration {
    if (this.match(T.KANUNAY)) return this.constantDeclaration(this.previous());
    if (this.match(T.BUHAT)) return this.functionDeclaration(this.previous());
    if (this.match(T.MATANG)) return this.typeDeclaration(this.previous());
    return this.declaration();
  }
  // Read a primitive, named, array, or allowed void type.
  private type(allowVoid = false): A.TypeNode {
    const start = this.peek();
    let result: A.TypeNode;
    if (allowVoid && this.match(T.WALAY)) return { kind: "VoidType", ...this.location(start) };
    if (primitives.has(start.type)) { this.advance(); result = { kind: "PrimitiveType", name: start.lexeme, ...this.location(start) }; }
    else { this.consume(T.IDENTIFIER, "Expected a type.", "type"); result = { kind: "UserDefinedType", name: start.lexeme, ...this.location(start) }; }
    if (this.match(T.LEFT_BRACKET)) {
      this.consume(T.RIGHT_BRACKET);
      result = { kind: "ArrayType", elementType: result, ...this.location(start) };
    }
    return result;
  }
  // Return the type name used in declaration summaries.
  private typeName(type: A.TypeNode): string {
    return type.kind === "ArrayType" ? `${this.typeName(type.elementType)}[]` : type.kind === "VoidType" ? "walay" : type.name;
  }
  // Read a variable declaration and its optional initial value.
  private declaration(): A.Declaration {
    const start = this.peek(); const type = this.type(); const name = this.consume(T.IDENTIFIER, "Expected variable name after type.", "variableName").lexeme;
    const initializer = this.match(T.ASSIGN) ? this.expression() : null;
    this.consume(T.SEMICOLON, "Expected ';' after declaration.", "declarationEnd");
    return { kind: "Declaration", name, type, dataType: this.typeName(type), initializer, ...this.location(start) };
  }
  // Read a constant declaration and its required value.
  private constantDeclaration(start: Token): A.ConstantDeclaration {
    const type = this.type(); const name = this.consume(T.IDENTIFIER).lexeme;
    this.consume(T.ASSIGN); const initializer = this.expression(); this.consume(T.SEMICOLON);
    return { kind: "ConstantDeclaration", name, type, dataType: this.typeName(type), initializer, ...this.location(start) };
  }
  // Read a function signature, parameters, and body.
  private functionDeclaration(start: Token): A.FunctionDeclaration {
    const returnType = this.type(true); const name = this.consume(T.IDENTIFIER).lexeme;
    this.consume(T.LEFT_PAREN); const parameters: A.Parameter[] = [];
    if (!this.check(T.RIGHT_PAREN)) do {
      const parameterStart = this.peek(); const mode = this.match(T.TUDLO) ? "reference" : "value";
      const type = this.type(); const name = this.consume(T.IDENTIFIER).lexeme;
      parameters.push({ kind: "Parameter", mode, type, name, ...this.location(parameterStart) });
    } while (this.match(T.COMMA));
    this.consume(T.RIGHT_PAREN); const body = this.block();
    return { kind: "FunctionDeclaration", name, returnType, parameters, body, ...this.location(start) };
  }
  // Read a type alias or a record with its fields.
  private typeDeclaration(start: Token): A.TypeDeclaration {
    const name = this.consume(T.IDENTIFIER).lexeme; this.consume(T.ASSIGN);
    if (this.match(T.TALAAN)) {
      this.consume(T.LEFT_BRACE); const fields: A.FieldDeclaration[] = [];
      while (!this.check(T.RIGHT_BRACE) && !this.isAtEnd()) {
        const fieldStart = this.peek(); const type = this.type(); const name = this.consume(T.IDENTIFIER).lexeme; this.consume(T.SEMICOLON);
        fields.push({ kind: "FieldDeclaration", name, type, ...this.location(fieldStart) });
      }
      this.consume(T.RIGHT_BRACE); this.consume(T.SEMICOLON);
      return { kind: "RecordTypeDeclaration", name, fields, ...this.location(start) };
    }
    const type = this.type(); this.consume(T.SEMICOLON);
    return { kind: "TypeAliasDeclaration", name, type, ...this.location(start) };
  }
  // Read statements inside braces and recover from syntax errors.
  private block(): A.BlockStatement {
    const start = this.consume(T.LEFT_BRACE); const statements: A.Statement[] = [];
    while (!this.check(T.RIGHT_BRACE) && !this.isAtEnd()) {
      const before = this.current;
      try { statements.push(this.statement()); }
      // The nearest active block catches errors from its statements, including a
      // nested kung's condition. Save the error, then skip to a recovery point.
      catch (error) { this.record(error); this.synchronize(before, false); }
    }
    this.consume(T.RIGHT_BRACE);
    return { kind: "BlockStatement", statements, ...this.location(start) };
  }
  // Look ahead to tell a declaration apart from an assignment or call.
  private looksLikeDeclaration(): boolean {
    return primitives.has(this.peek().type) || (this.check(T.IDENTIFIER) &&
      (this.peek(1).type === T.IDENTIFIER || (this.peek(1).type === T.LEFT_BRACKET && this.peek(2).type === T.RIGHT_BRACKET && this.peek(3).type === T.IDENTIFIER)));
  }
  // Read the statement that starts at the current token.
  private statement(): A.Statement {
    const start = this.peek();
    if (this.looksLikeDeclaration()) return this.declaration();
    if (this.check(T.LEFT_BRACE)) return this.block();
    if (this.match(T.IPAKITA)) {
      this.consume(T.LEFT_PAREN); const args = this.arguments(T.RIGHT_PAREN); this.consume(T.SEMICOLON);
      return { kind: "PrintStatement", arguments: args, ...this.location(start) };
    }
    if (this.match(T.DAWAT)) {
      this.consume(T.LEFT_PAREN); const target = this.assignable(); this.consume(T.RIGHT_PAREN); this.consume(T.SEMICOLON);
      return { kind: "InputStatement", target, ...this.location(start) };
    }
    if (this.match(T.IBALIK)) {
      const value = this.check(T.SEMICOLON) ? null : this.expression(); this.consume(T.SEMICOLON);
      return { kind: "ReturnStatement", value, ...this.location(start) };
    }

    if (this.match(T.KUNG)) {
      const condition = this.condition();
      const thenBranch = this.block();

      // Keep the branches in source order.
      const elseIfBranches: { condition: A.Expression; body: A.BlockStatement }[] = [];

      while (this.match(T.APAN)) {
        this.consume(T.KUNG);
        const condition = this.condition();
        elseIfBranches.push({ condition, body: this.block() });
      }

      const elseBranch = this.match(T.KUNDILI) ? this.block() : null;
      return { kind: "IfStatement", condition, thenBranch, elseIfBranches, elseBranch, ...this.location(start) };
    }


    if (this.match(T.SAMTANG)) {
      const condition = this.condition(); const body = this.block();
      return { kind: "WhileStatement", condition, body, ...this.location(start) };
    }
    if (this.match(T.ALANG)) {
      this.consume(T.TIBUOK); const name = this.consume(T.IDENTIFIER).lexeme; this.consume(T.GIKAN);
      const from = this.expression(); this.consume(T.HANGTOD); const end = this.expression(); const body = this.block();
      return { kind: "ForStatement", name, start: from, end, body, ...this.location(start) };
    }
    if (this.match(T.BALIK)) {
      const body = this.block(); this.consume(T.HANGTOD); const condition = this.condition(); this.consume(T.SEMICOLON);
      return { kind: "RepeatUntilStatement", body, condition, ...this.location(start) };
    }
    if (this.check(T.IDENTIFIER)) {
      if (this.peek(1).type === T.LEFT_PAREN) {
        const call = this.call(); this.consume(T.SEMICOLON);
        return { kind: "FunctionCallStatement", call, ...this.location(start) };
      }
      const target = this.assignable(); this.consume(T.ASSIGN); const value = this.expression(); this.consume(T.SEMICOLON);
      return { kind: "AssignmentStatement", target, value, ...this.location(start) };
    }
    throw new ParserError("Expected a statement.", start, [], "statement");
  }
  // Read an expression inside parentheses.
  private condition(): A.Expression { this.consume(T.LEFT_PAREN); const expression = this.expression(); this.consume(T.RIGHT_PAREN); return expression; }
  // Read a comma-separated list through its closing token.
  private arguments(end: T): A.Expression[] {
    const args: A.Expression[] = [];
    if (!this.check(end)) do { args.push(this.expression()); } while (this.match(T.COMMA));
    this.consume(end); return args;
  }
  // Read an identifier with an optional index or field.
  private assignable(): A.Assignable {
    const start = this.consume(T.IDENTIFIER, "Expected an assignable identifier.", "assignableName");
    const identifier: A.Assignable = { kind: "Identifier", name: start.lexeme, ...this.location(start) };
    // The guide's assignable rule allows one index or one field suffix.
    if (this.match(T.LEFT_BRACKET)) {
      const index = this.expression(); this.consume(T.RIGHT_BRACKET);
      return { kind: "ArrayAccessExpression", array: identifier, index, ...this.location(start) };
    }
    if (this.match(T.DOT)) {
      const field = this.consume(T.IDENTIFIER).lexeme;
      return { kind: "FieldAccessExpression", object: identifier, field, ...this.location(start) };
    }
    return identifier;
  }
  // Read a function call and its arguments.
  private call(): A.CallExpression {
    const start = this.consume(T.IDENTIFIER); this.consume(T.LEFT_PAREN);
    const args = this.arguments(T.RIGHT_PAREN);
    return { kind: "FunctionCallExpression", name: start.lexeme, arguments: args, ...this.location(start) };
  }
  // Read a binary expression using operator precedence.
  private expression(level = 0): A.Expression {
    const operators = precedence[level];
    if (!operators) return this.unary();
    const start = this.peek(); let left = this.expression(level + 1);
    while (this.match(...operators)) {
      const operator = this.previous().lexeme; const right = this.expression(level + 1);
      left = { kind: "BinaryExpression", operator, left, right, ...this.location(start) };
      if (level === 3) break;
    }
    return left;
  }
  // Read a prefix operator or pass through to a primary expression.
  private unary(): A.Expression {
    const start = this.peek();
    if (this.match(T.MINUS, T.NOT)) return { kind: "UnaryExpression", operator: start.lexeme, operand: this.unary(), ...this.location(start) };
    return this.primary();
  }
  // Read the smallest expression allowed by the grammar.
  private primary(): A.Expression {
    const start = this.peek();
    if (literals.has(start.type) && start.literal !== undefined) {
      this.advance(); return { kind: "Literal", value: start.literal, literalType: start.type, ...this.location(start) };
    }
    if (this.check(T.IDENTIFIER)) return this.peek(1).type === T.LEFT_PAREN ? this.call() : this.assignable();
    if (this.match(T.LEFT_BRACKET)) {
      const elements = this.arguments(T.RIGHT_BRACKET); return { kind: "ArrayLiteralExpression", elements, ...this.location(start) };
    }
    if (primitives.has(start.type)) {
      this.advance(); const type: A.TypeNode = { kind: "PrimitiveType", name: start.lexeme, ...this.location(start) };
      const expression = this.condition(); return { kind: "CastExpression", type, expression, ...this.location(start) };
    }
    if (this.check(T.LEFT_PAREN)) return this.condition();
    throw new ParserError("Expected an expression.", start, [], "expression");
  }
  // Save syntax errors and let other failures reach the caller.
  private record(error: unknown): void { if (!(error instanceof ParserError)) throw error; this.errors.push(error); }
  // Resume parsing at a safe token after a syntax error.
  private synchronize(before: number, topLevel: boolean): void {
    // Count braces encountered during recovery only, not all enclosing blocks.
    // Ignore statement starters and semicolons inside a nested block being skipped.
    let depth = 0;
    while (!this.isAtEnd()) {
      if (depth === 0) {
        // Preserve this closing brace so the active block() can consume it.
        if (!topLevel && this.check(T.RIGHT_BRACE)) return;
        // Resume at a new statement/declaration only after the parser has advanced.
        if (this.current > before && (topLevel ? globals : starters).has(this.peek().type)) return;
        if (this.match(T.SEMICOLON)) return;
      }
      const token = this.advance();
      if (token.type === T.LEFT_BRACE) depth++;
      if (token.type === T.RIGHT_BRACE && depth > 0) depth--;
    }
  }
  // Read a token ahead without moving the cursor.
  private peek(offset = 0): Token { return this.tokens[Math.min(this.current + offset, this.tokens.length - 1)]!; }
  // Read the last consumed token.
  private previous(): Token { return this.tokens[Math.max(0, this.current - 1)]!; }
  // Check whether the cursor reached the last token.
  private isAtEnd(): boolean { return this.check(T.EOF); }
  // Check the current token type without consuming it.
  private check(type: T): boolean { return this.peek().type === type; }
  // Consume the current token unless it ends the file.
  private advance(): Token { const token = this.peek(); if (!this.isAtEnd()) this.current++; return token; }
  // Consume the next token if it matches any allowed type.
  private match(...types: readonly T[]): boolean { if (!types.includes(this.peek().type)) return false; this.advance(); return true; }
  // Require a token and report its position on mismatch.
  private consume(type: T, message = `Expected ${type}.`, expectation?: ParserExpectation): Token {
    // A mismatch throws without advancing. ParserError uses the current token's
    // line/column: a missing ')' before '{' is therefore reported at the '{'.
    if (!this.check(type)) throw new ParserError(message, this.peek(), [type], expectation);
    return this.advance();
  }
  // Build a node's source range from the tokens it consumed.
  private location(start: Token): A.AstNode {
    const position = { line: start.line, column: start.column };
    const end = this.previous();
    return { position, span: { start: position, end: { line: end.line, column: end.column } } };
  }
}
// Parse a complete token stream.
export function parse(tokens: readonly Token[]): ParserResult { return new Parser(tokens).parse(); }
