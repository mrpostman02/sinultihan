
import type {
  Address,
  Instruction,
  TacFunction,
  TacProgram,
} from "./Tac.js";

/**
 * Converts Sinultihan TAC into human-readable text.
 *
 * Instruction numbers are zero-based, matching the
 * actual jump and branch targets.
 */

function reg(index: number): string {
  return `r${index}`;
}

function typeName(type: { kind: string; name?: string }): string {
  return type.name ?? type.kind;
}

function formatAddress(target: Address): string {
  if ("name" in target) {
    return target.name;
  }

  if ("index" in target) {
    return `${reg(target.base)}[${reg(target.index)}]`;
  }

  return `${reg(target.base)}.${target.field}`;
}

export function formatInstruction(
  instruction: Instruction
): string {
  switch (instruction.op) {
    case "trace":
      return "trace";

    case "enterScope":
      return "enter_scope";

    case "leaveScope":
      return "leave_scope";

    case "literal":
      return `${reg(instruction.dest)} = ${JSON.stringify(
        instruction.value
      )}`;

    case "address":
      return `${reg(instruction.dest)} = &${formatAddress(
        instruction.target
      )}`;

    case "load":
      return `${reg(instruction.dest)} = load ${reg(
        instruction.address
      )}`;

    case "store":
      return `store ${reg(instruction.address)}, ${reg(
        instruction.source
      )}`;

    case "declare":
      return `declare ${instruction.constant ? "const " : ""}${
        instruction.name
      }: ${typeName(instruction.type)}${
        instruction.source === null
          ? ""
          : ` = ${reg(instruction.source)}`
      }${instruction.global ? " [global]" : ""}`;

    case "array":
      return `${reg(instruction.dest)} = [${instruction.elements
        .map(reg)
        .join(", ")}]`;

    case "binary":
      return `${reg(instruction.dest)} = ${reg(
        instruction.left
      )} ${instruction.operator} ${reg(instruction.right)}`;

    case "unary":
      return `${reg(instruction.dest)} = ${instruction.operator} ${reg(
        instruction.source
      )}`;

    case "cast":
      return `${reg(instruction.dest)} = cast<${typeName(
        instruction.type
      )}> ${reg(instruction.source)}`;

    case "boolean":
      return `${reg(instruction.dest)} = bool ${reg(
        instruction.source
      )}`;

    case "checkInteger":
      return `check_integer ${reg(instruction.source)}`;

    case "jump":
      return `jump ${instruction.target}`;

    case "branch":
      return `branch ${reg(instruction.source)} == ${
        instruction.when
      } -> ${instruction.target}`;

    case "call": {
      const args = instruction.args
        .map(arg =>
          arg.reference ? `ref ${reg(arg.register)}` : reg(arg.register)
        )
        .join(", ");

      const call = `call ${instruction.name}(${args})`;

      return instruction.dest === null
        ? call
        : `${reg(instruction.dest)} = ${call}`;
    }

    case "return":
      return instruction.source === null
        ? "return"
        : `return ${reg(instruction.source)}`;

    case "read":
      return `read ${reg(instruction.address)}`;

    case "print":
      return `print ${instruction.sources.map(reg).join(", ")}`;
  }
}

export function formatTacFunction(func: TacFunction): string {
  const lines: string[] = [];

  lines.push(`FUNCTION ${func.name}`);
  lines.push("-".repeat(45));

  for (const [index, instruction] of func.instructions.entries()) {
    const number = String(index).padStart(3, "0");
    const code = formatInstruction(instruction);
    const line = instruction.position.line;

    lines.push(`${number} | ${code}    [line ${line}]`);
  }

  return lines.join("\n");
}

export function formatTacProgram(program: TacProgram): string {
  const sections: string[] = [];

  sections.push(formatTacFunction(program.startup));
  sections.push(formatTacFunction(program.entry));

  for (const func of program.functions.values()) {
    sections.push(formatTacFunction(func));
  }

  return sections.join("\n\n");
}
