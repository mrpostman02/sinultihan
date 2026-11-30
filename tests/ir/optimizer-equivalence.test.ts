
import { describe, expect, it } from "vitest";

import { compileSource } from "../../src/compile.js";
import { optimizeTacFunction } from "../../src/ir/TacOptimizer.js";
import type { TacProgram } from "../../src/ir/Tac.js";
import { Interpreter } from "../../src/runtime/Interpreter.js";

function optimizeProgram(program: TacProgram): TacProgram {
  const functions = new Map(
    Array.from(program.functions, ([name, func]) => [
      name,
      optimizeTacFunction(func),
    ] as const)
  );

  return {
    ...program,
    startup: optimizeTacFunction(program.startup),
    entry: optimizeTacFunction(program.entry),
    functions,
  };
}

function execute(program: TacProgram, inputs: string[] = []) {
  const output: string[] = [];
  let inputIndex = 0;

  const interpreter = new Interpreter(
    program,
    {
      read: () => inputs[inputIndex++],
      write: line => output.push(line),
    },
    10000
  );

  const diagnostic = interpreter.run();

  return {
    output,
    errorCode: diagnostic?.code ?? null,
    errorPosition: diagnostic?.position ?? null,
  };
}

function compareExecution(source: string, inputs: string[] = []) {
  const result = compileSource(source);

  expect(result.diagnostics).toEqual([]);
  expect(result.program).not.toBeNull();

  if (!result.program) {
    throw new Error("Expected a compiled TAC program.");
  }

  const original = result.program;
  const optimized = optimizeProgram(original);

  const before = execute(original, inputs);
  const after = execute(optimized, inputs);

  expect(after).toEqual(before);

  // Verify the optimizer leaves the original program intact.
  expect(compileSource(source).program).toEqual(original);

  return { before, after, original, optimized };
}

describe("Optimizer Runtime Equivalence", () => {
  it("preserves arithmetic results", () => {
    const result = compareExecution(`
      sugod() {
        tibuok a = 5;
        tibuok b = 3;
        ipakita(a + b * 2);
      }
    `);

    expect(result.before.output).toEqual(["11"]);
    expect(result.before.errorCode).toBeNull();
  });

  it("preserves conditional execution", () => {
    const result = compareExecution(`
      sugod() {
        tibuok edad = 18;

        kung (edad >= 18) {
          ipakita("Adult");
        } kundili {
          ipakita("Minor");
        }
      }
    `);

    expect(result.before.output).toEqual(["Adult"]);
    expect(result.before.errorCode).toBeNull();
  });

  it("preserves while and for loops", () => {
    const result = compareExecution(`
      sugod() {
        tibuok ihap = 0;

        alang tibuok i gikan 1 hangtod 3 {
          ihap = ihap + i;
        }

        samtang (ihap < 8) {
          ihap = ihap + 1;
        }

        ipakita(ihap);
      }
    `);

    expect(result.before.output).toEqual(["8"]);
    expect(result.before.errorCode).toBeNull();
  });

  it("preserves variable shadowing", () => {
    const result = compareExecution(`
      sugod() {
        tibuok number = 10;

        {
          tibuok number = 20;
          ipakita(number);
        }

        ipakita(number);
      }
    `);

    expect(result.before.output).toEqual(["20", "10"]);
    expect(result.before.errorCode).toBeNull();
  });

  it("preserves function calls and recursion", () => {
    const result = compareExecution(`
      buhat tibuok factorial(tibuok n) {
        kung (n <= 1) {
          ibalik 1;
        }

        ibalik n * factorial(n - 1);
      }

      sugod() {
        ipakita(factorial(5));
      }
    `);

    expect(result.before.output).toEqual(["120"]);
    expect(result.before.errorCode).toBeNull();
  });

  it("preserves division-by-zero diagnostics", () => {
    const result = compareExecution(`
      sugod() {
        tibuok a = 10;
        tibuok b = 0;
        ipakita(a / b);
      }
    `);

    expect(result.before.errorCode).toBe(
      "RUN_DIVISION_BY_ZERO"
    );
  });

  it("preserves short-circuit evaluation", () => {
    const result = compareExecution(`
      sugod() {
        kung (bakak ug 1 / 0 > 2) {
          ipakita("bad");
        } kundili {
          ipakita("safe");
        }
      }
    `);

    expect(result.before.output).toEqual(["safe"]);
    expect(result.before.errorCode).toBeNull();
  });
});


describe("Optimizer Integration Safety", () => {
  it("actually reduces arithmetic instructions", () => {
    const result = compareExecution(`
      sugod() {
        ipakita(5 + 3 * 2);
      }
    `);

    const originalInstructions = result.original.entry.instructions;
    const optimizedInstructions = result.optimized.entry.instructions;

    const originalBinaryCount = originalInstructions.filter(
      instruction => instruction.op === "binary"
    ).length;

    const optimizedBinaryCount = optimizedInstructions.filter(
      instruction => instruction.op === "binary"
    ).length;

    expect(result.before.output).toEqual(["11"]);

    // Prove that Constant Folding was applied.
    expect(originalBinaryCount).toBe(2);
    expect(optimizedBinaryCount).toBe(0);

    // Prove that Dead-Code Elimination reduced instruction count.
    expect(optimizedInstructions.length).toBeLessThan(
      originalInstructions.length
    );
  });

  it("preserves values across nested scopes", () => {
    const result = compareExecution(`
      sugod() {
        tibuok value = 3;

        {
          tibuok value = 8;
          ipakita(value + 1);
        }

        ipakita(value);
      }
    `);

    expect(result.before.output).toEqual(["9", "3"]);
    expect(result.before.errorCode).toBeNull();
  });

  it("preserves repeated calculations inside a loop", () => {
    const result = compareExecution(`
      sugod() {
        tibuok number = 1;

        samtang (number < 4) {
          ipakita(number + 2);
          number = number + 1;
        }

        ipakita(number);
      }
    `);

    expect(result.before.output).toEqual([
      "3",
      "4",
      "5",
      "4",
    ]);

    expect(result.before.errorCode).toBeNull();
  });

  it("preserves runtime errors in conditional paths", () => {
    const result = compareExecution(`
      sugod() {
        tibuok number = 0;

        kung (number == 0) {
          ipakita(10 / number);
        } kundili {
          ipakita("safe");
        }
      }
    `);

    expect(result.before.errorCode).toBe(
      "RUN_DIVISION_BY_ZERO"
    );
  });
});
