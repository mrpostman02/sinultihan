import type {
  BlockStatement, CallExpression, ConstantDeclaration, Declaration,
  Expression, FunctionDeclaration, Position, Program, Statement,
} from "../parser/AST.js";
import { TokenType } from "../lexer/TokenType.js";
import type { Instruction, TacFunction, TacProgram, TypeDefinition } from "./Tac.js";

class TacGenerator {
  readonly instructions: Instruction[] = [];
  private register = 0;

  // Keep function signatures available while lowering calls.
  constructor(private readonly functions: ReadonlyMap<string, FunctionDeclaration>) {}

  // Append one instruction and return its address.
  private emit(instruction: Instruction): number {
    return this.instructions.push(instruction) - 1;
  }

  // Send a forward jump to the next instruction to be emitted.
  private resolveJump(index: number): void {
    const instruction = this.instructions[index];
    if (instruction?.op !== "branch" && instruction?.op !== "jump") {
      throw new Error("Expected a jump instruction.");
    }
    instruction.target = this.instructions.length;
  }

  // Emit a return at the end of a function or the main program.
  finish(position: Position): void {
    this.emit({ op: "return", source: null, position });
  }

  // Lower a declaration after evaluating its initializer.
  declaration(node: Declaration | ConstantDeclaration, global: boolean): void {
    if (global) this.emit({ op: "trace", position: node.position });
    const source = node.initializer === null ? null : this.expression(node.initializer);
    
this.emit({
  op: "declare",
  name: node.name,
  type: node.type,
  source,
  constant: node.kind === "ConstantDeclaration",
  global,
  position: node.position,
});

  }

  // Run a block inside its own scope.
  private block(block: BlockStatement): void {
    this.emit({ op: "enterScope", position: block.position });
    for (const statement of block.statements) this.statement(statement);
    this.emit({ op: "leaveScope", position: block.span.end ?? block.position });
  }

  // Lower one statement and mark the source line where it starts.
  statement(node: Statement): void {
    const { position } = node;
    if (node.kind === "BlockStatement") {
      this.block(node);
      return;
    }
    const start = this.emit({ op: "trace", position });

    switch (node.kind) {
  case "Declaration":
  case "ConstantDeclaration":
    this.declaration(node, false);
    break;
      case "AssignmentStatement":
        this.emit({ op: "store", address: this.address(node.target), source: this.expression(node.value), position });
        break;
      case "InputStatement":
        this.emit({ op: "read", address: this.address(node.target), position });
        break;
      case "PrintStatement":
        this.emit({ op: "print", sources: node.arguments.map(argument => this.expression(argument)), position });
        break;
      case "FunctionCallStatement":
        this.call(node.call, null);
        break;
      case "ReturnStatement":
        this.emit({ op: "return", source: node.value && this.expression(node.value), position });
        break;
      case "IfStatement":
        this.ifStatement(node);
        break;
      case "WhileStatement": {
        const exit = this.emit({ op: "branch", source: this.expression(node.condition), when: false, target: -1, position });
        this.block(node.body);
        this.emit({ op: "jump", target: start, position });
        this.resolveJump(exit);
        break;
      }
      case "ForStatement":
        this.forStatement(node);
        break;
      case "RepeatUntilStatement":
        this.block(node.body);
        this.emit({ op: "trace", position: node.condition.position });
        this.emit({ op: "branch", source: this.expression(node.condition), when: false, target: start, position });
        break;
    }
  }

  // Jump past later branches once a branch has run.
  private ifStatement(node: Extract<Statement, { kind: "IfStatement" }>): void {
    const exits: number[] = [];
    const branches = [{ condition: node.condition, body: node.thenBranch }, ...node.elseIfBranches];
    for (const [index, { condition, body }] of branches.entries()) {
      if (index > 0) this.emit({ op: "trace", position: condition.position });
      const skip = this.emit({ op: "branch", source: this.expression(condition), when: false, target: -1, position: condition.position });
      this.block(body);
      exits.push(this.emit({ op: "jump", target: -1, position: body.position }));
      this.resolveJump(skip);
    }
    if (node.elseBranch !== null) this.block(node.elseBranch);
    for (const exit of exits) this.resolveJump(exit);
  }

  // Evaluate both loop bounds once and stop after the inclusive end.
  private forStatement(node: Extract<Statement, { kind: "ForStatement" }>): void {
    const { position } = node;
    const type = { kind: "PrimitiveType" as const, name: "tibuok", position, span: node.span };
    const from = this.expression(node.start);
    const end = this.expression(node.end);
    const dest = this.register++;
    this.emit({ op: "enterScope", position });
    this.emit({ op: "declare", name: node.name, type, source: from, constant: false, global: false, position });
    // Validate the upper bound even when the loop body will never run.
    this.emit({ op: "checkInteger", source: end, position: node.end.position });
    const counter = this.register++;
    this.emit({ op: "address", dest: counter, target: { name: node.name }, position });
    const current = this.register++;
    const test = this.emit({ op: "trace", position });
    this.emit({ op: "load", dest: current, address: counter, position });
    this.emit({ op: "binary", dest, operator: ">", left: current, right: end, position });
    const skip = this.emit({ op: "branch", source: dest, when: true, target: -1, position });
    this.block(node.body);
    this.emit({ op: "load", dest: current, address: counter, position });
    this.emit({ op: "binary", dest, operator: ">=", left: current, right: end, position });
    const done = this.emit({ op: "branch", source: dest, when: true, target: -1, position });
    const one = this.register++;
    this.emit({ op: "literal", dest: one, type: TokenType.INTEGER_LITERAL, value: 1, position });
    this.emit({ op: "binary", dest, operator: "+", left: current, right: one, position });
    this.emit({ op: "store", address: counter, source: dest, position });
    this.emit({ op: "jump", target: test, position });
    this.resolveJump(skip);
    this.resolveJump(done);
    this.emit({ op: "leaveScope", position });
  }

  // Find the storage for an identifier, array element, or record field.
  private address(node: Expression): number {
    const dest = this.register++;
    const { position } = node;
    if (node.kind === "Identifier") {
      this.emit({ op: "address", dest, target: { name: node.name }, position });
    } else if (node.kind === "ArrayAccessExpression") {
      const base = this.address(node.array);
      this.emit({ op: "address", dest, target: { base, index: this.expression(node.index) }, position });
    } else if (node.kind === "FieldAccessExpression") {
      const base = this.address(node.object);
      this.emit({ op: "address", dest, target: { base, field: node.field }, position });
    } else throw new Error("Expected an assignable expression.");
    return dest;
  }

  // Save arguments in order and keep storage for reference parameters.
  private call(node: CallExpression, dest: number | null): void {
    const parameters = this.functions.get(node.name)?.parameters;
    const args = node.arguments.map((argument, index) => {
      if (parameters?.[index]?.mode === "reference" &&
          (argument.kind === "Identifier" || argument.kind === "ArrayAccessExpression" || argument.kind === "FieldAccessExpression")) {
        return { register: this.address(argument), reference: true };
      }
      return { register: this.expression(argument), reference: false };
    });
    this.emit({ op: "call", name: node.name, args, dest, position: node.position });
  }

  // Evaluate the right side only if it can change the Boolean result.
  private logical(node: Extract<Expression, { kind: "BinaryExpression" }>, dest: number): void {
    const { position } = node;
    this.emit({ op: "boolean", dest, source: this.expression(node.left), position });
    const skip = this.emit({ op: "branch", source: dest, when: node.operator === "o", target: -1, position });
    this.emit({ op: "boolean", dest, source: this.expression(node.right), position });
    this.resolveJump(skip);
  }

  // Lower an expression into instructions that write a temporary value.
  private expression(node: Expression): number {
    const dest = this.register++;
    const { position } = node;
    switch (node.kind) {
      case "Literal":
        this.emit({ op: "literal", dest, type: node.literalType, value: node.value, position });
        break;
      case "Identifier":
      case "ArrayAccessExpression":
      case "FieldAccessExpression":
        this.emit({ op: "load", dest, address: this.address(node), position });
        break;
      case "ArrayLiteralExpression":
        this.emit({ op: "array", dest, elements: node.elements.map(element => this.expression(element)), position });
        break;
      case "BinaryExpression":
        if (node.operator === "ug" || node.operator === "o") this.logical(node, dest);
        else this.emit({ op: "binary", dest, operator: node.operator, left: this.expression(node.left), right: this.expression(node.right), position });
        break;
      case "UnaryExpression":
        this.emit({ op: "unary", dest, operator: node.operator, source: this.expression(node.operand), position });
        break;
      case "CastExpression":
        this.emit({ op: "cast", dest, type: node.type, source: this.expression(node.expression), position });
        break;
      case "FunctionCallExpression":
        this.call(node, dest);
        break;
    }
    return dest;
  }
}

// Lower global initialization, main statements, and each function into TAC.
export function generateTac(program: Program): TacProgram {
  const declarations = new Map<string, FunctionDeclaration>();
  const types = new Map<string, TypeDefinition>();
  for (const node of program.globals) {
    if (node.kind === "FunctionDeclaration") declarations.set(node.name, node);
    if (node.kind === "TypeAliasDeclaration") types.set(node.name, { alias: node.type });
    if (node.kind === "RecordTypeDeclaration") types.set(node.name, { fields: node.fields });
  }

  const startup = new TacGenerator(declarations);
  for (const node of program.globals) {
    if (node.kind === "Declaration" || node.kind === "ConstantDeclaration") startup.declaration(node, true);
  }
  startup.finish(program.main.position);

  const entry = new TacGenerator(declarations);
  for (const statement of program.main.body) entry.statement(statement);
  entry.finish(program.main.span.end ?? program.main.position);

  const functions = new Map<string, TacFunction>();
  for (const [name, node] of declarations) {
    const body = new TacGenerator(declarations);
    for (const statement of node.body.statements) body.statement(statement);
    body.finish(node.body.span.end ?? node.body.position);
    functions.set(name, { name, parameters: node.parameters, returnType: node.returnType, instructions: body.instructions });
  }
  return {
    startup: { name: "<globals>", parameters: [], returnType: null, instructions: startup.instructions },
    entry: { name: "sugod", parameters: [], returnType: null, instructions: entry.instructions },
    functions,
    types,
  };
}
