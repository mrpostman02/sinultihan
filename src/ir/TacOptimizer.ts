
import { TokenType } from "../lexer/TokenType.js";
import { binary, literal } from "../runtime/RuntimeValue.js";
import type { RuntimeValue } from "../runtime/RuntimeValue.js";
import type {
  Instruction,
  TacFunction,
  TacProgram,
} from "./Tac.js";


const arithmeticOperators = new Set(["+", "-", "*", "/", "%"]);

/**
 * Optimization 1: Constant Folding
 *
 * Replace safe arithmetic operations involving known
 * constant values with equivalent literal instructions.
 *
 * This version:
 * - Preserves instruction positions and jump targets.
 * - Never changes the original TAC function.
 * - Does not fold expressions that raise runtime errors.
 * - Clears tracked constants at control-flow boundaries.
 */
export function foldConstants(func: TacFunction): TacFunction {
  const instructions = func.instructions;
  const optimized: Instruction[] = [];

  // Track known register values in the current straight-line region.
  const known = new Map<number, RuntimeValue>();

  // Any jump or branch destination may be entered from another path.
  const targets = new Set<number>();

  for (const instruction of instructions) {
    if (instruction.op === "jump" || instruction.op === "branch") {
      targets.add(instruction.target);
    }
  }

  for (let index = 0; index < instructions.length; index++) {
    const instruction = instructions[index];
    if (!instruction) continue;

    // Avoid using constants established on another path.
    if (targets.has(index)) known.clear();

    if (instruction.op === "literal") {
      optimized.push(instruction);

      try {
        known.set(
          instruction.dest,
          literal(instruction.type, instruction.value)
        );
      } catch {
        known.delete(instruction.dest);
      }

      continue;
    }

    if (
      instruction.op === "binary" &&
      arithmeticOperators.has(instruction.operator)
    ) {
      const left = known.get(instruction.left);
      const right = known.get(instruction.right);

      if (left && right) {
        try {
          // Use Sinultihan's existing runtime semantics.
          const result = binary(instruction.operator, left, right);

          if (result.kind === "tibuok" || result.kind === "tipik") {
            const replacement: Instruction = {
              op: "literal",
              dest: instruction.dest,
              type:
                result.kind === "tibuok"
                  ? TokenType.INTEGER_LITERAL
                  : TokenType.FLOAT_LITERAL,
              value: result.value,
              position: instruction.position,
            };

            optimized.push(replacement);
            known.set(instruction.dest, result);
            continue;
          }
        } catch {
          // Preserve operations that could raise runtime errors.
        }
      }

      optimized.push(instruction);
      known.delete(instruction.dest);
      continue;
    }

    optimized.push(instruction);

    if (instruction.op === "trace") {
  // Debug trace does not change register values.
  continue;
}

if (instruction.op === "address") {
  // Computing an address does not change previously
  // known numeric register values.
  // Invalidate only the destination register.
  known.delete(instruction.dest);
  continue;
}


    // Conservative barrier for loads, stores, calls,
    // branches, jumps, and other operations.
    known.clear();
  }

  return {
    ...func,
    instructions: optimized,
  };
}


/**
 * Optimization 2: Constant Propagation
 *
 * Propagates known constants from local immutable
 * declarations to subsequent load instructions.
 *
 * This pass:
 * - Does not optimize mutable or global variables.
 * - Preserves instruction indices and source positions.
 * - Does not modify the original TAC.
 * - Invalidates knowledge at control-flow and
 *   potential mutation boundaries.
 */

type NumericConstant = {
  type:
    | typeof TokenType.INTEGER_LITERAL
    | typeof TokenType.FLOAT_LITERAL;
  value: number;
};

export function propagateConstants(func: TacFunction): TacFunction {
  const instructions = func.instructions;
  const optimized: Instruction[] = [];

  const registerConstants = new Map<number, NumericConstant>();
  const variableConstants = new Map<string, NumericConstant>();
  const registerAddresses = new Map<number, string>();

  const jumpTargets = new Set<number>();

  for (const instruction of instructions) {
    if (instruction.op === "jump" || instruction.op === "branch") {
      jumpTargets.add(instruction.target);
    }
  }

  function clearKnowledge(): void {
    registerConstants.clear();
    variableConstants.clear();
    registerAddresses.clear();
  }

  function numericLiteral(
    instruction: Instruction
  ): NumericConstant | null {
    if (instruction.op !== "literal") return null;
    if (typeof instruction.value !== "number") return null;
    if (!Number.isFinite(instruction.value)) return null;

    if (
      instruction.type !== TokenType.INTEGER_LITERAL &&
      instruction.type !== TokenType.FLOAT_LITERAL
    ) {
      return null;
    }

    return {
      type: instruction.type,
      value: instruction.value,
    };
  }

  for (let index = 0; index < instructions.length; index++) {
    const instruction = instructions[index];
    if (!instruction) continue;

    // A jump destination may be reached from another path.
    if (jumpTargets.has(index)) {
      clearKnowledge();
    }

    // Registers may be reused, so invalidate old values.
    if (
      "dest" in instruction &&
      typeof instruction.dest === "number"
    ) {
      registerConstants.delete(instruction.dest);
      registerAddresses.delete(instruction.dest);
    }

    switch (instruction.op) {
      case "literal": {
        const known = numericLiteral(instruction);

        if (known) {
          registerConstants.set(instruction.dest, known);
        }

        optimized.push(instruction);
        break;
      }

      case "address": {
        if ("name" in instruction.target) {
          registerAddresses.set(
            instruction.dest,
            instruction.target.name
          );
        }

        optimized.push(instruction);
        break;
      }

      case "declare": {
        // Never reuse a previous binding with the same name.
        variableConstants.delete(instruction.name);

        if (
          instruction.constant &&
          !instruction.global &&
          instruction.source !== null &&
          instruction.type.kind === "PrimitiveType"
        ) {
          const known = registerConstants.get(
            instruction.source
          );

          const matchingType =
            (instruction.type.name === "tibuok" &&
              known?.type === TokenType.INTEGER_LITERAL) ||
            (instruction.type.name === "tipik" &&
              known?.type === TokenType.FLOAT_LITERAL);

          if (known && matchingType) {
            variableConstants.set(instruction.name, known);
          }
        }

        optimized.push(instruction);
        break;
      }

      case "load": {
        const name = registerAddresses.get(
          instruction.address
        );

        const known =
          name === undefined
            ? undefined
            : variableConstants.get(name);

        if (known) {
          const replacement: Instruction = {
            op: "literal",
            dest: instruction.dest,
            type: known.type,
            value: known.value,
            position: instruction.position,
          };

          optimized.push(replacement);
          registerConstants.set(instruction.dest, known);
        } else {
          optimized.push(instruction);
        }

        break;
      }

      case "jump":
      case "branch":
      case "call":
      case "store":
      case "read":
      case "enterScope":
      case "leaveScope": {
        optimized.push(instruction);
        clearKnowledge();
        break;
      }

      default: {
        // Other operations are preserved unchanged.
        optimized.push(instruction);
        break;
      }
    }
  }

  return {
    ...func,
    instructions: optimized,
  };
}


/**
 * Optimization 3: Dead Temporary-Code Elimination
 *
 * Removes unused, safe numeric literal instructions.
 *
 * Liveness analysis follows the control-flow graph,
 * including conditional and unconditional jumps.
 *
 * This first version deliberately preserves:
 * - Arithmetic that might raise a runtime error
 * - Function calls and memory operations
 * - Scope and debugging instructions
 * - All source positions on retained instructions
 *
 * Jump targets are remapped after removal.
 */

function registersRead(instruction: Instruction): number[] {
  switch (instruction.op) {
    case "address":
      if ("base" in instruction.target) {
        if ("index" in instruction.target) {
          return [instruction.target.base, instruction.target.index];
        }
        return [instruction.target.base];
      }
      return [];

    case "load":
    case "read":
      return [instruction.address];

    case "store":
      return [instruction.address, instruction.source];

    case "declare":
      return instruction.source === null
        ? []
        : [instruction.source];

    case "array":
      return [...instruction.elements];

    case "binary":
      return [instruction.left, instruction.right];

    case "unary":
    case "cast":
    case "boolean":
    case "checkInteger":
    case "branch":
      return [instruction.source];

    case "call":
      return instruction.args.map(arg => arg.register);

    case "return":
      return instruction.source === null
        ? []
        : [instruction.source];

    case "print":
      return [...instruction.sources];

    default:
      return [];
  }
}

function registerWritten(instruction: Instruction): number | null {
  if ("dest" in instruction && typeof instruction.dest === "number") {
    return instruction.dest;
  }
  return null;
}

function successors(
  instructions: readonly Instruction[],
  index: number
): number[] {
  const instruction = instructions[index];
  if (!instruction) return [];

  const count = instructions.length;
  const next = index + 1;

  if (instruction.op === "return") {
    return [];
  }

  if (instruction.op === "jump") {
    return instruction.target >= 0 && instruction.target < count
      ? [instruction.target]
      : [];
  }

  if (instruction.op === "branch") {
    const result: number[] = [];

    if (next < count) result.push(next);

    if (instruction.target >= 0 && instruction.target < count) {
      result.push(instruction.target);
    }

    return [...new Set(result)];
  }

  return next < count ? [next] : [];
}

function removableLiteral(instruction: Instruction): boolean {
  return (
    instruction.op === "literal" &&
    typeof instruction.value === "number" &&
    Number.isFinite(instruction.value) &&
    (
      instruction.type === TokenType.INTEGER_LITERAL ||
      instruction.type === TokenType.FLOAT_LITERAL
    )
  );
}

export function eliminateDeadCode(func: TacFunction): TacFunction {
  const instructions = func.instructions;
  const count = instructions.length;

  // liveIn[i]: registers needed before instruction i.
  // liveOut[i]: registers needed after instruction i.
  const liveIn: Array<Set<number>> = Array.from(
    { length: count },
    () => new Set<number>()
  );

  const liveOut: Array<Set<number>> = Array.from(
    { length: count },
    () => new Set<number>()
  );

  let changed = true;

  // Fixed-point liveness analysis handles loops and branches.
  while (changed) {
    changed = false;

    for (let i = count - 1; i >= 0; i--) {
      const instruction = instructions[i];
      if (!instruction) continue;

      const nextOut = new Set<number>();

      for (const successor of successors(instructions, i)) {
        for (const register of liveIn[successor] ?? []) {
          nextOut.add(register);
        }
      }

      const nextIn = new Set<number>(registersRead(instruction));
      const written = registerWritten(instruction);

      for (const register of nextOut) {
        if (register !== written) {
          nextIn.add(register);
        }
      }

      const oldIn = liveIn[i]!;
      const oldOut = liveOut[i]!;

      const inChanged =
        oldIn.size !== nextIn.size ||
        [...nextIn].some(register => !oldIn.has(register));

      const outChanged =
        oldOut.size !== nextOut.size ||
        [...nextOut].some(register => !oldOut.has(register));

      if (inChanged || outChanged) {
        liveIn[i] = nextIn;
        liveOut[i] = nextOut;
        changed = true;
      }
    }
  }

  // Determine which instructions can be safely removed.
  const keep = instructions.map((instruction, index) => {
    const dest = registerWritten(instruction);

    if (
      removableLiteral(instruction) &&
      dest !== null &&
      !liveOut[index]!.has(dest)
    ) {
      return false;
    }

    return true;
  });

  // oldToNew[i] is the new location corresponding to
  // original instruction i, or the next retained instruction.
  const oldToNew: number[] = new Array(count + 1);
  let nextIndex = 0;

  for (let i = 0; i < count; i++) {
    oldToNew[i] = nextIndex;

    if (keep[i]) {
      nextIndex++;
    }
  }

  oldToNew[count] = nextIndex;

  const optimized: Instruction[] = [];

  for (let i = 0; i < count; i++) {
    if (!keep[i]) continue;

    const instruction = instructions[i];
    if (!instruction) continue;

    if (instruction.op === "jump" || instruction.op === "branch") {
      const target = instruction.target;

      const remappedTarget =
        target >= 0 && target <= count
          ? oldToNew[target]!
          : target;

      optimized.push({
        ...instruction,
        target: remappedTarget,
      });
    } else {
      optimized.push(instruction);
    }
  }

  return {
    ...func,
    instructions: optimized,
  };
}


/**
 * Combined IR optimization pipeline.
 *
 * Order:
 * 1. Constant Propagation
 * 2. Constant Folding
 * 3. Dead-Code Elimination
 *
 * Returns a new TacFunction without modifying the original.
 */
export function optimizeTacFunction(
  func: TacFunction
): TacFunction {
  const propagated = propagateConstants(func);
  const folded = foldConstants(propagated);
  const optimized = eliminateDeadCode(folded);

  return optimized;
}


/**
 * Collect simple, numeric, immutable global constants.
 *
 * Only accepts an immediate literal initializer:
 *   literal r0 = 10
 *   declare const LIMIT = r0 [global]
 *
 * Other global initialization patterns are left alone.
 */
function collectSafeGlobalConstants(
  program: TacProgram
): Map<string, NumericConstant> {
  const constants = new Map<string, NumericConstant>();
  const instructions = program.startup.instructions;

  // Do not make assumptions about global initialization
  // if it involves calls, mutations, or control flow.
  if (
    instructions.some(instruction =>
      instruction.op === "call" ||
      instruction.op === "store" ||
      instruction.op === "read" ||
      instruction.op === "jump" ||
      instruction.op === "branch"
    )
  ) {
    return constants;
  }

  const declarations = new Map<string, number>();

  for (const instruction of instructions) {
    if (instruction.op === "declare" && instruction.global) {
      declarations.set(
        instruction.name,
        (declarations.get(instruction.name) ?? 0) + 1
      );
    }
  }

  for (let index = 1; index < instructions.length; index++) {
    const declaration = instructions[index];
    const previous = instructions[index - 1];

    if (
      !declaration ||
      declaration.op !== "declare" ||
      !declaration.global ||
      !declaration.constant ||
      declaration.source === null ||
      declaration.type.kind !== "PrimitiveType" ||
      declarations.get(declaration.name) !== 1 ||
      !previous ||
      previous.op !== "literal" ||
      previous.dest !== declaration.source ||
      typeof previous.value !== "number" ||
      !Number.isFinite(previous.value)
    ) {
      continue;
    }

    const integerMatch =
      declaration.type.name === "tibuok" &&
      previous.type === TokenType.INTEGER_LITERAL;

    const floatMatch =
      declaration.type.name === "tipik" &&
      previous.type === TokenType.FLOAT_LITERAL;

    if (!integerMatch && !floatMatch) {
      continue;
    }

    constants.set(declaration.name, {
      type: previous.type as NumericConstant["type"],
      value: previous.value,
    });
  }

  return constants;
}

/**
 * Replace loads of proven global constants in sugod().
 *
 * Conservative restrictions:
 * - No calls or reference-based mutation in the main TAC.
 * - No branches or jumps.
 * - No local declaration with the same name.
 * - The address and load must be adjacent.
 *
 * These restrictions avoid ambiguous storage identities
 * and control-flow paths.
 */
function propagateSafeGlobals(
  func: TacFunction,
  globals: ReadonlyMap<string, NumericConstant>
): TacFunction {
  if (globals.size === 0) return func;

  const instructions = func.instructions;

  if (
    instructions.some(instruction =>
      instruction.op === "call" ||
      instruction.op === "store" ||
      instruction.op === "read" ||
      instruction.op === "jump" ||
      instruction.op === "branch"
    )
  ) {
    return func;
  }

  // Never replace a global reference when the same name
  // can resolve to a local declaration.
  const localNames = new Set(
    instructions
      .filter(
        (instruction): instruction is Extract<
          Instruction,
          { op: "declare" }
        > => instruction.op === "declare"
      )
      .map(instruction => instruction.name)
  );

  const optimized: Instruction[] = [];

  for (let index = 0; index < instructions.length; index++) {
    const instruction = instructions[index];

    if (!instruction) continue;

    if (instruction.op === "load" && index > 0) {
      const previous = instructions[index - 1];

      if (
        previous?.op === "address" &&
        previous.dest === instruction.address &&
        "name" in previous.target
      ) {
        const name = previous.target.name;
        const known = globals.get(name);

        if (known && !localNames.has(name)) {
          optimized.push({
            op: "literal",
            dest: instruction.dest,
            type: known.type,
            value: known.value,
            position: instruction.position,
          });

          continue;
        }
      }
    }

    optimized.push(instruction);
  }

  return {
    ...func,
    instructions: optimized,
  };
}


/**
 * Program-level optimization pipeline.
 *
 * Optimizes:
 * - Global initialization
 * - Main function (sugod)
 * - User-defined functions
 *
 * Global constant propagation is applied conservatively
 * to sugod() before the existing three passes.
 *
 * The original TacProgram remains unchanged.
 */
export function optimizeTacProgram(
  program: TacProgram
): TacProgram {
  const globals = collectSafeGlobalConstants(program);

  const entryWithGlobals = propagateSafeGlobals(
    program.entry,
    globals
  );

  const optimizedFunctions = new Map(
    Array.from(program.functions, ([name, func]) => [
      name,
      optimizeTacFunction(func),
    ] as const)
  );

  return {
    ...program,
    startup: optimizeTacFunction(program.startup),
    entry: optimizeTacFunction(entryWithGlobals),
    functions: optimizedFunctions,
  };
}



