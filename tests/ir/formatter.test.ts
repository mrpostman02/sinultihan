
import { describe, expect, it } from "vitest";
import { compileSource } from "../../src/compile.js";
import {
  formatInstruction,
  formatTacFunction,
  formatTacProgram,
} from "../../src/ir/TacFormatter.js";

const position = { line: 1, column: 1 };

describe("TAC Formatter", () => {
  it("formats a numeric literal", () => {
    expect(
      formatInstruction({
        op: "literal",
        dest: 0,
        type: "INTEGER_LITERAL",
        value: 5,
        position,
      })
    ).toBe("r0 = 5");
  });

  it("formats a binary operation", () => {
    expect(
      formatInstruction({
        op: "binary",
        dest: 2,
        left: 0,
        right: 1,
        operator: "+",
        position,
      })
    ).toBe("r2 = r0 + r1");
  });

  it("formats jump targets", () => {
    expect(
      formatInstruction({
        op: "jump",
        target: 7,
        position,
      })
    ).toBe("jump 7");
  });

  it("formats branch instructions", () => {
    expect(
      formatInstruction({
        op: "branch",
        source: 1,
        when: false,
        target: 10,
        position,
      })
    ).toBe("branch r1 == false -> 10");
  });

  it("formats the main function", () => {
    const result = compileSource(`
      sugod() {
        ipakita(5 + 3);
      }
    `);

    expect(result.program).not.toBeNull();
    if (!result.program) return;

    const text = formatTacFunction(result.program.entry);

    expect(text).toContain("FUNCTION sugod");
    expect(text).toContain("r");
    expect(text).toContain("print");
    expect(text).toContain("[line");
  });

  it("formats all program sections", () => {
    const result = compileSource(`
      buhat tibuok add(tibuok a, tibuok b) {
        ibalik a + b;
      }

      sugod() {
        ipakita(add(2, 3));
      }
    `);

    expect(result.program).not.toBeNull();
    if (!result.program) return;

    const text = formatTacProgram(result.program);

    expect(text).toContain("FUNCTION <globals>");
    expect(text).toContain("FUNCTION sugod");
    expect(text).toContain("FUNCTION add");
  });

  it("formats original and optimized TAC differently", () => {
    const source = `
      sugod() {
        ipakita(5 + 3);
      }
    `;

    const original = compileSource(source);
    const optimized = compileSource(source, {
      optimize: true,
    });

    expect(original.program).not.toBeNull();
    expect(optimized.program).not.toBeNull();

    if (!original.program || !optimized.program) return;

    const before = formatTacProgram(original.program);
    const after = formatTacProgram(optimized.program);

    expect(before).toContain(" + ");
    expect(after).not.toContain(" + ");
    expect(after).toContain("8");
    expect(before).not.toEqual(after);
  });
});
