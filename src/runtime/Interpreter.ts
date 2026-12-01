import type { Address, Instruction, TacFunction, TacProgram } from "../ir/Tac.js";
import type { Position } from "../parser/AST.js";
import { RuntimeError, type RuntimeDiagnostic } from "./RuntimeError.js";
import {
  binary, booleanValue, cast, copyValue, defaultValue, formatValue, literal, parseInput,
  recordFields, resolveType, sameType, unary, valueForType, type RuntimeValue, type ValueType,
} from "./RuntimeValue.js";

export interface RuntimeIO {
  read(): string | undefined;
  write(line: string): void;
}

interface Cell {
  type: ValueType;
  mutable: boolean;
  value: RuntimeValue;
}

interface Frame {
  body: TacFunction;
  index: number;
  result: number | null;
  scopes: Map<string, Cell>[];
  values: Map<number, RuntimeValue>;
  addresses: Map<number, Cell>;
}

export interface ExecutionPoint {
  position: Position;
  functionName: string;
  instructionIndex: number;
  depth: number;
  trace: boolean;
}

export interface InspectedValue {
  scope: "local" | "global";
  value: string;
}

export class Interpreter {
  private readonly globals = new Map<string, Cell>();
  private readonly frames: Frame[];
  private failure: RuntimeDiagnostic | null = null;
  private executed = 0;

  // Create an isolated execution with caller-supplied input and output.
  constructor(private readonly program: TacProgram, private readonly io: RuntimeIO, private readonly limit = Infinity) {
    this.frames = [this.frame(program.entry, null, new Map()), this.frame(program.startup, null, new Map())];
  }

  // Report the failure that stopped execution, if any.
  get diagnostic(): RuntimeDiagnostic | null {
    return this.failure;
  }

  // Report the next instruction and its source location.
  get current(): ExecutionPoint | null {
    const frame = this.frames.at(-1);
    const instruction = frame?.body.instructions[frame.index];
    if (!frame || !instruction) return null;
    return {
      position: instruction.position,
      functionName: frame.body.name,
      instructionIndex: frame.index,
      depth: this.frames.length,
      trace: instruction.op === "trace",
    };
  }

  // Look up a name in the active frame, then in global storage.
  inspect(name: string): InspectedValue | null {
    if (this.frames.length === 0) return null;
    const local = this.local(this.frames.at(-1)!, name);
    if (local) return { scope: "local", value: formatValue(local.value) };
    const global = this.globals.get(name);
    if (global) return { scope: "global", value: formatValue(global.value) };
    return null;
  }

  // Execute until the program returns or a runtime error stops it.
  run(): RuntimeDiagnostic | null {
    while (this.advance()) {
      // Each call executes one instruction.
    }
    return this.diagnostic;
  }

  // Execute one instruction and keep the location of any failure.
  advance(): boolean {
    const point = this.current;
    if (this.failure || point === null) return false;
    const frame = this.frames.at(-1)!;
    const instruction = frame.body.instructions[frame.index]!;
    try {
      if (this.executed >= this.limit) throw new RuntimeError("RUN_EXECUTION_LIMIT", "Execution limit reached.");
      this.executed++;
      frame.index++;
      this.execute(frame, instruction);
      return true;
    } catch (error) {
      frame.index = point.instructionIndex;
      const fault = error instanceof RuntimeError ? error : new RuntimeError("RUN_INVALID_STATE", "The interpreter could not complete this instruction.");
      const { position, functionName, instructionIndex } = point;
      this.failure = {
        code: fault.code, message: fault.message, binisayaMessage: fault.binisayaMessage,
        position, functionName, instructionIndex,
      };
      return false;
    }
  }

  // Create storage for one function call.
  private frame(body: TacFunction, result: number | null, parameters: Map<string, Cell>): Frame {
    return { body, index: 0, result, scopes: [parameters], values: new Map(), addresses: new Map() };
  }

  // Search the scopes within one frame, starting at its innermost block.
  private local(frame: Frame, name: string): Cell | undefined {
    for (let index = frame.scopes.length - 1; index >= 0; index--) {
      const cell = frame.scopes[index]?.get(name);
      if (cell) return cell;
    }
    return undefined;
  }

  // Read a saved expression result.
  private value(frame: Frame, register: number): RuntimeValue {
    const value = frame.values.get(register);
    if (!value) throw new RuntimeError("RUN_INVALID_STATE", `Missing value for temporary ${register}.`, {
      binisayaMessage: `Walay bili ang temporary register ${register}.`,
    });
    return value;
  }

  // Read a saved storage location.
  private cell(frame: Frame, register: number): Cell {
    const cell = frame.addresses.get(register);
    if (!cell) throw new RuntimeError("RUN_INVALID_STATE", `Missing address for temporary ${register}.`, {
      binisayaMessage: `Walay address ang temporary register ${register}.`,
    });
    return cell;
  }

  // Resolve a storage address and check array bounds and record fields.
  private address(frame: Frame, target: Address): Cell {
    if ("name" in target) {
      const cell = this.local(frame, target.name) ?? this.globals.get(target.name);
      if (!cell) {
        throw new RuntimeError("RUN_INVALID_REFERENCE", `No storage for '${target.name}'.`, {
          binisayaMessage: `Wala makit-i ang variable nga '${target.name}'.`,
        });
      }
      return cell;
    }
    const base = this.cell(frame, target.base);
    const value = base.value;
    if ("index" in target) {
      if (value.kind !== "array" || typeof base.type === "string") {
        throw new RuntimeError("RUN_TYPE_MISMATCH", "Only arrays can be indexed.", {
          binisayaMessage: "Sa array ra mahimong mogamit og index.",
        });
      }
      const index = this.value(frame, target.index);
      if (index.kind !== "tibuok" || index.value < 0 || index.value >= value.items.length) {
        const received = formatValue(index);
        const length = value.items.length;
        const binisayaMessage = index.kind === "tibuok"
          ? `Ang index nga ${received} wala sa sakop sa array nga adunay ${length} ka elemento.`
          : `Kinahanglan og tibuok nga numero ang index. ${received} ang nakuha.`;
        throw new RuntimeError("RUN_ARRAY_BOUNDS", `Index ${received} is invalid for an array of length ${length}.`, { binisayaMessage });
      }
      const offset = index.value;
      return {
        type: base.type.element, mutable: base.mutable,
        get value() { return value.items[offset]!; },
        set value(item) { value.items[offset] = item; },
      };
    }
    if (value.kind !== "record") {
      throw new RuntimeError("RUN_TYPE_MISMATCH", "Only records have fields.", {
        binisayaMessage: "Ang record ra ang naay mga field.",
      });
    }
    const field = recordFields(value.name, this.program.types).find(field => field.name === target.field);
    if (!field) {
      throw new RuntimeError("RUN_INVALID_REFERENCE", `Record '${value.name}' has no field '${target.field}'.`, {
        binisayaMessage: `Walay field nga '${target.field}' sa record nga '${value.name}'.`,
      });
    }
    return {
      type: resolveType(field.type, this.program.types), mutable: base.mutable,
      get value() { return value.fields.get(field.name)!; },
      set value(item) { value.fields.set(field.name, item); },
    };
  }

  // Reject changes to constants, including through a reference.
  private requireMutable(cell: Cell): void {
    if (!cell.mutable) {
      throw new RuntimeError("RUN_INVALID_REFERENCE", "Cannot change constant storage.", {
        binisayaMessage: "Dili puwede usbon ang value sa constant.",
      });
    }
  }

  // Bind call arguments and enter a new function frame.
  private call(frame: Frame, instruction: Extract<Instruction, { op: "call" }>): void {
    const body = this.program.functions.get(instruction.name);
    if (!body) {
      throw new RuntimeError("RUN_INVALID_REFERENCE", `Unknown function '${instruction.name}'.`, {
        binisayaMessage: `Wala mailhi ang function nga '${instruction.name}'.`,
      });
    }
    if (body.parameters.length !== instruction.args.length) {
      throw new RuntimeError("RUN_TYPE_MISMATCH", `Function '${body.name}' expects ${body.parameters.length} arguments.`, {
        binisayaMessage: `Kinahanglan og ${body.parameters.length} ka argument ang function nga '${body.name}'.`,
      });
    }
    if (this.frames.length >= 512) throw new RuntimeError("RUN_EXECUTION_LIMIT", "Function call limit reached.", {
      binisayaMessage: "Naabot na ang kinutoban sa giladmon sa mga tawag sa function.",
    });
    const parameters = new Map<string, Cell>();
    for (const [index, parameter] of body.parameters.entries()) {
      const argument = instruction.args[index]!;
      const type = resolveType(parameter.type, this.program.types);
      if (parameter.mode === "reference") {
        if (!argument.reference) {
          throw new RuntimeError("RUN_INVALID_REFERENCE", `Argument '${parameter.name}' needs mutable storage.`, {
            binisayaMessage: `Kinahanglan og variable nga puwedeng usbon para sa argument nga '${parameter.name}'.`,
          });
        }
        const cell = this.cell(frame, argument.register);
        this.requireMutable(cell);
        if (!sameType(cell.type, type)) {
          throw new RuntimeError("RUN_TYPE_MISMATCH", `Reference to '${parameter.name}' has the wrong type.`, {
            binisayaMessage: `Sayop ang type sa gi-pass sa '${parameter.name}'.`,
          });
        }
        parameters.set(parameter.name, cell);
      } else {
        const value = valueForType(this.value(frame, argument.register), type);
        parameters.set(parameter.name, { type, mutable: true, value });
      }
    }
    this.frames.push(this.frame(body, instruction.dest, parameters));
  }

  // Validate a return value and pass it back to the caller.
  private returnFrom(frame: Frame, source: number | null): void {
    const type = frame.body.returnType === null ? "walay" : resolveType(frame.body.returnType, this.program.types);
    const value = valueForType(source === null ? { kind: "walay" } : this.value(frame, source), type);
    if (frame.result !== null && value.kind === "walay") {
      throw new RuntimeError("RUN_TYPE_MISMATCH", "A walay function cannot be used as a value.", {
        binisayaMessage: "Walay value nga gi-return ang walay nga function.",
      });
    }
    this.frames.pop();
    if (frame.result !== null) this.frames.at(-1)!.values.set(frame.result, value);
  }

  // Read and validate input before changing the target.
  private read(cell: Cell): void {
    this.requireMutable(cell);
    let line: string | undefined;
    try { line = this.io.read(); }
    catch (cause) { throw new RuntimeError("RUN_INPUT_ERROR", "Could not read input for dawat.", { cause }); }
    cell.value = parseInput(line, cell.type);
  }

  // Write a complete output line and report any output failure.
  private print(frame: Frame, sources: number[]): void {
    const line = sources.map(source => formatValue(this.value(frame, source))).join(" ");
    try { this.io.write(line); }
    catch (cause) { throw new RuntimeError("RUN_OUTPUT_ERROR", "Could not write output for ipakita.", { cause }); }
  }

  // Apply the operation for the current instruction.
  private execute(frame: Frame, instruction: Instruction): void {
    switch (instruction.op) {
      case "trace": break;
      case "enterScope": frame.scopes.push(new Map()); break;
      case "leaveScope": frame.scopes.pop(); break;
      case "literal": frame.values.set(instruction.dest, literal(instruction.type, instruction.value)); break;
      case "address": frame.addresses.set(instruction.dest, this.address(frame, instruction.target)); break;
      case "load": frame.values.set(instruction.dest, copyValue(this.cell(frame, instruction.address).value)); break;
      case "store": {
        const cell = this.cell(frame, instruction.address);
        this.requireMutable(cell);
        cell.value = valueForType(this.value(frame, instruction.source), cell.type);
        break;
      }
      case "declare": {
        const scope = instruction.global ? this.globals : frame.scopes.at(-1)!;
        if (scope.has(instruction.name)) throw new RuntimeError("RUN_INVALID_REFERENCE", `Duplicate declaration '${instruction.name}'.`, {
          binisayaMessage: `Na-declare na ang '${instruction.name}' diri sa scope.`,
        });
        const type = resolveType(instruction.type, this.program.types);
        const value = instruction.source === null
          ? defaultValue(type, this.program.types)
          : valueForType(this.value(frame, instruction.source), type);
        scope.set(instruction.name, { type, value, mutable: !instruction.constant });
        break;
      }
      case "array": frame.values.set(instruction.dest, { kind: "array", items: instruction.elements.map(element => this.value(frame, element)) }); break;
      case "binary": frame.values.set(instruction.dest, binary(instruction.operator, this.value(frame, instruction.left), this.value(frame, instruction.right))); break;
      case "unary": frame.values.set(instruction.dest, unary(instruction.operator, this.value(frame, instruction.source))); break;
      case "cast": frame.values.set(instruction.dest, cast(this.value(frame, instruction.source), resolveType(instruction.type, this.program.types))); break;
      case "boolean": frame.values.set(instruction.dest, { kind: "buleyano", value: booleanValue(this.value(frame, instruction.source)) }); break;
      case "checkInteger": valueForType(this.value(frame, instruction.source), "tibuok"); break;
      case "jump": frame.index = instruction.target; break;
      case "branch":
        if (booleanValue(this.value(frame, instruction.source)) === instruction.when) frame.index = instruction.target;
        break;
      case "call": this.call(frame, instruction); break;
      case "return": this.returnFrom(frame, instruction.source); break;
      case "read": this.read(this.cell(frame, instruction.address)); break;
      case "print": this.print(frame, instruction.sources); break;
    }
  }
}
