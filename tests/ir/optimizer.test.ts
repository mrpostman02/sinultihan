
import { describe, expect, it } from "vitest";
import { TokenType } from "../../src/lexer/TokenType.js";
import type {
  Instruction,
  TacFunction,
} from "../../src/ir/Tac.js";
import {
  foldConstants,
  propagateConstants,
  eliminateDeadCode,
  optimizeTacFunction,
} from "../../src/ir/TacOptimizer.js";

const position = { line: 1, column: 1 };

function makeFunction(instructions: Instruction[]): TacFunction {
  return {
    name: "test",
    parameters: [],
    returnType: null,
    instructions,
  };
}

function int(dest: number, value: number): Instruction {
  return {
    op: "literal",
    dest,
    type: TokenType.INTEGER_LITERAL,
    value,
    position,
  };
}

function arithmetic(
  dest: number,
  operator: string,
  left: number,
  right: number
): Instruction {
  return {
    op: "binary",
    dest,
    operator,
    left,
    right,
    position,
  };
}

describe("Constant Folding", () => {
  it("folds constant addition", () => {
    const func = makeFunction([
      int(1, 5),
      int(2, 3),
      arithmetic(3, "+", 1, 2),
    ]);

    const result = foldConstants(func);

    expect(result.instructions[2]).toMatchObject({
      op: "literal",
      dest: 3,
      value: 8,
      type: TokenType.INTEGER_LITERAL,
    });
  });

  it("preserves integer division semantics", () => {
    const func = makeFunction([
      int(1, 7),
      int(2, 2),
      arithmetic(3, "/", 1, 2),
    ]);

    const result = foldConstants(func);

    expect(result.instructions[2]).toMatchObject({
      op: "literal",
      value: 3,
      type: TokenType.INTEGER_LITERAL,
    });
  });

  it("does not fold division by zero", () => {
    const func = makeFunction([
      int(1, 10),
      int(2, 0),
      arithmetic(3, "/", 1, 2),
    ]);

    const result = foldConstants(func);

    expect(result.instructions[2]).toMatchObject({
      op: "binary",
      operator: "/",
    });
  });

  it("does not reuse constants across a jump target", () => {
    const func = makeFunction([
      int(1, 10),
      {
        op: "jump",
        target: 3,
        position,
      },
      int(1, 20),
      arithmetic(2, "+", 1, 1),
    ]);

    const result = foldConstants(func);

    expect(result.instructions[3]?.op).toBe("binary");
  });

  it("tracks a register overwritten by another literal", () => {
    const func = makeFunction([
      int(1, 5),
      int(1, 9),
      int(2, 3),
      arithmetic(3, "+", 1, 2),
    ]);

    const result = foldConstants(func);

    expect(result.instructions[3]).toMatchObject({
      op: "literal",
      value: 12,
    });
  });

  it("preserves the original instructions", () => {
    const func = makeFunction([
      int(1, 5),
      int(2, 3),
      arithmetic(3, "+", 1, 2),
    ]);

    foldConstants(func);

    expect(func.instructions[2]?.op).toBe("binary");
  });

  it("preserves instruction count and positions", () => {
    const func = makeFunction([
      int(1, 5),
      int(2, 3),
      arithmetic(3, "*", 1, 2),
    ]);

    const result = foldConstants(func);

    expect(result.instructions).toHaveLength(3);
    expect(result.instructions[2]?.position).toEqual(position);
    expect(result.instructions[2]).toMatchObject({
      op: "literal",
      value: 15,
    });
  });
});


const intType = {
  kind: "PrimitiveType" as const,
  name: "tibuok" as const,
  position,
  span: { start: position, end: position },
};

function declareVariable(
  name: string,
  source: number,
  constant: boolean
): Instruction {
  return {
    op: "declare",
    name,
    type: intType,
    source,
    constant,
    global: false,
    position,
  };
}

function addressOf(
  dest: number,
  name: string
): Instruction {
  return {
    op: "address",
    dest,
    target: { name },
    position,
  };
}

function load(
  dest: number,
  address: number
): Instruction {
  return {
    op: "load",
    dest,
    address,
    position,
  };
}

describe("Constant Propagation", () => {
  it("propagates a local immutable integer", () => {
    const func = makeFunction([
      int(1, 10),
      declareVariable("limit", 1, true),
      addressOf(2, "limit"),
      load(3, 2),
      {
        op: "print",
        sources: [3],
        position,
      },
    ]);

    const result = propagateConstants(func);

    expect(result.instructions[3]).toMatchObject({
      op: "literal",
      dest: 3,
      value: 10,
      type: TokenType.INTEGER_LITERAL,
    });
  });

  it("does not propagate mutable variables", () => {
    const func = makeFunction([
      int(1, 10),
      declareVariable("counter", 1, false),
      addressOf(2, "counter"),
      load(3, 2),
    ]);

    const result = propagateConstants(func);

    expect(result.instructions[3]?.op).toBe("load");
  });

  it("does not propagate across function calls", () => {
    const func = makeFunction([
      int(1, 10),
      declareVariable("limit", 1, true),
      {
        op: "call",
        name: "update",
        args: [],
        dest: null,
        position,
      },
      addressOf(2, "limit"),
      load(3, 2),
    ]);

    const result = propagateConstants(func);

    expect(result.instructions[4]?.op).toBe("load");
  });

  it("does not propagate across a jump target", () => {
    const func = makeFunction([
      int(1, 10),
      declareVariable("limit", 1, true),
      {
        op: "jump",
        target: 4,
        position,
      },
      int(1, 20),
      addressOf(2, "limit"),
      load(3, 2),
    ]);

    const result = propagateConstants(func);

    expect(result.instructions[5]?.op).toBe("load");
  });

  it("does not propagate outside the current scope", () => {
    const func = makeFunction([
      { op: "enterScope", position },
      int(1, 10),
      declareVariable("limit", 1, true),
      { op: "leaveScope", position },
      addressOf(2, "limit"),
      load(3, 2),
    ]);

    const result = propagateConstants(func);

    expect(result.instructions[5]?.op).toBe("load");
  });

  it("preserves the original TAC and instruction count", () => {
    const func = makeFunction([
      int(1, 10),
      declareVariable("limit", 1, true),
      addressOf(2, "limit"),
      load(3, 2),
    ]);

    const result = propagateConstants(func);

    expect(func.instructions[3]?.op).toBe("load");
    expect(result.instructions).toHaveLength(
      func.instructions.length
    );
    expect(result.instructions[3]?.position).toEqual(
      position
    );
  });
});


describe("Dead-Code Elimination", () => {
  it("removes unused numeric literals", () => {
    const func = makeFunction([
      int(1, 5),
      int(2, 10),
      int(3, 20),
      { op: "print", sources: [3], position },
    ]);

    const result = eliminateDeadCode(func);

    expect(result.instructions).toHaveLength(2);
    expect(result.instructions[0]).toMatchObject({
      op: "literal",
      dest: 3,
      value: 20,
    });
    expect(result.instructions[1]?.op).toBe("print");
  });

  it("preserves literals used by output", () => {
    const func = makeFunction([
      int(1, 5),
      { op: "print", sources: [1], position },
    ]);

    const result = eliminateDeadCode(func);

    expect(result.instructions).toHaveLength(2);
    expect(result.instructions[0]?.op).toBe("literal");
  });

  it("preserves registers used by a branch", () => {
    const func = makeFunction([
      int(1, 1),
      {
        op: "branch",
        source: 1,
        when: true,
        target: 4,
        position,
      },
      int(2, 99),
      { op: "jump", target: 5, position },
      int(3, 22),
      { op: "print", sources: [3], position },
      { op: "return", source: null, position },
    ]);

    const result = eliminateDeadCode(func);

    expect(result.instructions).toHaveLength(6);
    expect(result.instructions[0]).toMatchObject({
      op: "literal",
      dest: 1,
    });
    expect(result.instructions[1]).toMatchObject({
      op: "branch",
      target: 3,
    });
    expect(result.instructions[2]).toMatchObject({
      op: "jump",
      target: 4,
    });
  });

  it("remaps backward jumps after removing dead code", () => {
    const func = makeFunction([
      int(1, 99),
      { op: "trace", position },
      int(2, 20),
      { op: "jump", target: 1, position },
      { op: "return", source: null, position },
    ]);

    const result = eliminateDeadCode(func);

    expect(result.instructions).toHaveLength(3);
    expect(result.instructions[0]?.op).toBe("trace");
    expect(result.instructions[1]).toMatchObject({
      op: "jump",
      target: 0,
    });
  });

  it("preserves arithmetic that could raise an error", () => {
    const func = makeFunction([
      int(1, 10),
      int(2, 0),
      arithmetic(3, "/", 1, 2),
      { op: "return", source: null, position },
    ]);

    const result = eliminateDeadCode(func);

    expect(result.instructions).toHaveLength(4);
    expect(result.instructions[2]).toMatchObject({
      op: "binary",
      operator: "/",
    });
  });

  it("removes dead results created by Constant Folding", () => {
    const func = makeFunction([
      int(1, 5),
      int(2, 3),
      arithmetic(3, "+", 1, 2),
      int(4, 20),
      { op: "print", sources: [4], position },
    ]);

    const folded = foldConstants(func);
    const result = eliminateDeadCode(folded);

    expect(result.instructions).toHaveLength(2);
    expect(result.instructions[0]).toMatchObject({
      op: "literal",
      dest: 4,
      value: 20,
    });
    expect(result.instructions[1]?.op).toBe("print");
  });

  it("preserves the original instructions", () => {
    const func = makeFunction([
      int(1, 5),
      int(2, 10),
      { op: "return", source: null, position },
    ]);

    const result = eliminateDeadCode(func);

    expect(func.instructions).toHaveLength(3);
    expect(result.instructions).toHaveLength(1);
    expect(result.instructions[0]?.op).toBe("return");
  });

  it("preserves trace and scope instructions", () => {
    const func = makeFunction([
      { op: "enterScope", position },
      { op: "trace", position },
      int(1, 99),
      { op: "leaveScope", position },
      { op: "return", source: null, position },
    ]);

    const result = eliminateDeadCode(func);

    expect(result.instructions.map(i => i.op)).toEqual([
      "enterScope",
      "trace",
      "leaveScope",
      "return",
    ]);
  });
});


describe("Combined Optimization Pipeline", () => {
  it("runs propagation, folding, and elimination together", () => {
    const func = makeFunction([
      int(1, 10),
      declareVariable("limit", 1, true),
      addressOf(2, "limit"),
      load(3, 2),
      int(4, 5),
      arithmetic(5, "+", 3, 4),
      { op: "print", sources: [5], position },
    ]);

    const result = optimizeTacFunction(func);

    expect(
      result.instructions.some(
        instruction =>
          instruction.op === "literal" &&
          instruction.dest === 5 &&
          instruction.value === 15
      )
    ).toBe(true);

    expect(
      result.instructions.some(
        instruction =>
          instruction.op === "binary" &&
          instruction.dest === 5
      )
    ).toBe(false);
  });

  it("preserves the original TAC", () => {
    const func = makeFunction([
      int(1, 5),
      int(2, 3),
      arithmetic(3, "+", 1, 2),
      { op: "print", sources: [3], position },
    ]);

    optimizeTacFunction(func);

    expect(func.instructions[2]?.op).toBe("binary");
    expect(func.instructions).toHaveLength(4);
  });

  it("preserves operations that can cause runtime errors", () => {
    const func = makeFunction([
      int(1, 10),
      int(2, 0),
      arithmetic(3, "/", 1, 2),
      { op: "return", source: null, position },
    ]);

    const result = optimizeTacFunction(func);

    expect(
      result.instructions.some(
        instruction =>
          instruction.op === "binary" &&
          instruction.operator === "/"
      )
    ).toBe(true);
  });
});
