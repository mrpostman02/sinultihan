
import { describe, expect, it } from "vitest";
import { compileSource } from "../../src/compile.js";
import { Interpreter } from "../../src/runtime/Interpreter.js";

const arithmeticSource = `
sugod() {
  ipakita(5 + 3 * 2);
}
`;

function binaryCount(
  instructions: readonly { op: string }[]
): number {
  return instructions.filter(
    instruction => instruction.op === "binary"
  ).length;
}

describe("Optimizer Compiler Integration", () => {
  it("keeps optimization disabled by default", () => {
    const defaultResult = compileSource(arithmeticSource);
    const explicitOriginal = compileSource(
      arithmeticSource,
      { optimize: false }
    );

    expect(defaultResult.diagnostics).toEqual([]);
    expect(defaultResult.program).toEqual(
      explicitOriginal.program
    );

    expect(defaultResult.program).not.toBeNull();

    if (!defaultResult.program) return;

    expect(
      binaryCount(defaultResult.program.entry.instructions)
    ).toBe(2);
  });

  it("optimizes TAC when explicitly enabled", () => {
    const result = compileSource(
      arithmeticSource,
      { optimize: true }
    );

    expect(result.diagnostics).toEqual([]);
    expect(result.program).not.toBeNull();

    if (!result.program) return;

    expect(
      binaryCount(result.program.entry.instructions)
    ).toBe(0);
  });

  it("keeps the original and optimized programs separate", () => {
    const before = compileSource(arithmeticSource);
    const after = compileSource(
      arithmeticSource,
      { optimize: true }
    );

    expect(before.program).not.toBeNull();
    expect(after.program).not.toBeNull();

    if (!before.program || !after.program) return;

    expect(before.program.entry.instructions).not.toEqual(
      after.program.entry.instructions
    );

    expect(
      binaryCount(before.program.entry.instructions)
    ).toBe(2);
  });


it("still reports semantic errors with optimization enabled", () => {
  const source = `
sugod() {
  tibuok number = 18;
  number = "hello";
  ipakita(number);
}
`;

  const original = compileSource(source);
  const optimized = compileSource(source, { optimize: true });

  expect(original.program).toBeNull();
  expect(optimized.program).toBeNull();

  expect(original.diagnostics.length).toBeGreaterThan(0);
  expect(optimized.diagnostics).toEqual(original.diagnostics);

  expect(
    optimized.diagnostics.some(
      diagnostic => diagnostic.code === "TYPE_MISMATCH"
    )
  ).toBe(true);
});


  it("preserves unoptimized compilation after optimizing", () => {
    compileSource(
      arithmeticSource,
      { optimize: true }
    );

    const original = compileSource(arithmeticSource);

    expect(original.program).not.toBeNull();

    if (!original.program) return;

    expect(
      binaryCount(original.program.entry.instructions)
    ).toBe(2);
  });
});



describe("Optimized TAC Execution", () => {
  it("executes optimized TAC and preserves the correct output", () => {
    const source = `
      sugod() {
        ipakita(5 + 3 * 2);
      }
    `;

    const result = compileSource(source, {
      optimize: true,
    });

    expect(result.diagnostics).toEqual([]);
    expect(result.program).not.toBeNull();

    if (!result.program) {
      throw new Error("Compilation failed.");
    }

    const output: string[] = [];

    const interpreter = new Interpreter(
      result.program,
      {
        read: () => undefined,
        write: line => output.push(line),
      },
      10000
    );

    const diagnostic = interpreter.run();

    expect(diagnostic).toBeNull();
    expect(output).toEqual(["11"]);

    // Confirm the interpreter received optimized TAC.
    const binaryCount = result.program.entry.instructions
      .filter(instruction => instruction.op === "binary")
      .length;

    expect(binaryCount).toBe(0);
  });
});


describe("Global Constant Propagation", () => {
  it("propagates an immutable global constant into main", () => {
    const source = `
      kanunay tibuok LIMIT = 10;

      sugod() {
        ipakita(LIMIT + 5);
      }
    `;

    const original = compileSource(source);
    const optimized = compileSource(source, {
      optimize: true,
    });

    expect(original.diagnostics).toEqual([]);
    expect(optimized.diagnostics).toEqual([]);

    expect(original.program).not.toBeNull();
    expect(optimized.program).not.toBeNull();

    if (!original.program || !optimized.program) {
      throw new Error("Compilation failed.");
    }

    const originalBinaryCount =
      original.program.entry.instructions.filter(
        instruction => instruction.op === "binary"
      ).length;

    const optimizedBinaryCount =
      optimized.program.entry.instructions.filter(
        instruction => instruction.op === "binary"
      ).length;

    // Original TAC still performs LIMIT + 5.
    expect(originalBinaryCount).toBe(1);

    // After safe propagation and folding,
    // the addition should become a literal.
    expect(optimizedBinaryCount).toBe(0);

    expect(
      optimized.program.entry.instructions.some(
        instruction =>
          instruction.op === "literal" &&
          instruction.value === 15
      )
    ).toBe(true);
  });
});


describe("Global Constant Propagation Safety", () => {
  function runSource(
    source: string,
    optimize: boolean
  ): string[] {
    const result = compileSource(source, { optimize });

    expect(result.diagnostics).toEqual([]);
    expect(result.program).not.toBeNull();

    if (!result.program) {
      throw new Error("Compilation failed.");
    }

    const output: string[] = [];

    const interpreter = new Interpreter(
      result.program,
      {
        read: () => undefined,
        write: line => output.push(line),
      },
      10000
    );

    const error = interpreter.run();

    expect(error).toBeNull();

    return output;
  }

  it("preserves local shadowing of a global constant", () => {
    const source = `
      kanunay tibuok LIMIT = 10;

      sugod() {
        tibuok LIMIT = 25;
        ipakita(LIMIT);
      }
    `;

    const original = runSource(source, false);
    const optimized = runSource(source, true);

    expect(original).toEqual(["25"]);
    expect(optimized).toEqual(original);
  });

  it("preserves nested shadowing of a global constant", () => {
    const source = `
      kanunay tibuok LIMIT = 10;

      sugod() {
        {
          tibuok LIMIT = 30;
          ipakita(LIMIT);
        }

        ipakita(LIMIT);
      }
    `;

    const original = runSource(source, false);
    const optimized = runSource(source, true);

    expect(original).toEqual(["30", "10"]);
    expect(optimized).toEqual(original);
  });

  it("propagates a global constant with unrelated local variables", () => {
    const source = `
      kanunay tibuok LIMIT = 10;

      sugod() {
        tibuok extra = 5;
        ipakita(LIMIT + 5);
      }
    `;

    const original = compileSource(source);
    const optimized = compileSource(source, {
      optimize: true,
    });

    expect(original.program).not.toBeNull();
    expect(optimized.program).not.toBeNull();

    if (!original.program || !optimized.program) return;

    const optimizedBinaryCount =
      optimized.program.entry.instructions.filter(
        instruction => instruction.op === "binary"
      ).length;

    expect(optimizedBinaryCount).toBe(0);

    expect(runSource(source, false)).toEqual(["15"]);
    expect(runSource(source, true)).toEqual(["15"]);
  });
});

