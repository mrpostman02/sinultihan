import type { TypeDefinition } from "../ir/Tac.js";
import type { LiteralValue } from "../lexer/Token.js";
import { TokenType } from "../lexer/TokenType.js";
import type { TypeNode } from "../parser/AST.js";
import { RuntimeError } from "./RuntimeError.js";

export type RuntimeValue =
  | { kind: "tibuok" | "tipik"; value: number }
  | { kind: "teksto" | "letra"; value: string }
  | { kind: "buleyano"; value: boolean }
  | { kind: "array"; items: RuntimeValue[] }
  | { kind: "record"; name: string; fields: Map<string, RuntimeValue> }
  | { kind: "walay" };

export type ValueType = string | { element: ValueType };

const primitives = new Set(["tibuok", "tipik", "teksto", "letra", "buleyano", "walay"]);

// Resolve type aliases and keep named record types intact.
export function resolveType(type: TypeNode, types: ReadonlyMap<string, TypeDefinition>, seen = new Set<string>()): ValueType {
  if (type.kind === "VoidType") return "walay";
  if (type.kind === "PrimitiveType") return type.name;
  if (type.kind === "ArrayType") return { element: resolveType(type.elementType, types, seen) };
  const definition = types.get(type.name);
  if (definition === undefined) {
    throw new RuntimeError("RUN_TYPE_MISMATCH", `Unknown type '${type.name}'.`, {
      binisayaMessage: `Wala mailhi ang type nga '${type.name}'.`,
    });
  }
  if ("fields" in definition) return type.name;
  if (seen.has(type.name)) {
    throw new RuntimeError("RUN_TYPE_MISMATCH", `Circular type alias '${type.name}'.`, {
      binisayaMessage: `Nagbalik-balik ang reference sa type nga '${type.name}'.`,
    });
  }
  seen.add(type.name);
  return resolveType(definition.alias, types, seen);
}

// Get the fields declared for a record type.
export function recordFields(name: string, types: ReadonlyMap<string, TypeDefinition>) {
  const definition = types.get(name);
  if (definition === undefined || !("fields" in definition)) {
    throw new RuntimeError("RUN_INVALID_STATE", `Missing record definition for '${name}'.`, {
      binisayaMessage: `Wala makit-i ang deklarasyon sa record nga '${name}'.`,
    });
  }
  return definition.fields;
}

// Create the default value for a variable declared without an initializer.
export function defaultValue(type: ValueType, types: ReadonlyMap<string, TypeDefinition>, path = new Set<string>()): RuntimeValue {
  if (typeof type !== "string") return { kind: "array", items: [] };
  switch (type) {
    case "tibuok":
    case "tipik": return { kind: type, value: 0 };
    case "teksto": return { kind: type, value: "" };
    case "letra": return { kind: type, value: "\0" };
    case "buleyano": return { kind: type, value: false };
    case "walay": return { kind: type };
  }
  if (path.has(type)) {
    throw new RuntimeError("RUN_TYPE_MISMATCH", `Circular record '${type}' has no default value.`, {
      binisayaMessage: `Walay default value ang record nga '${type}' kay nag-reference kini sa iyang kaugalingon.`,
    });
  }
  const next = new Set(path).add(type);
  const fields = new Map<string, RuntimeValue>();
  for (const field of recordFields(type, types)) {
    fields.set(field.name, defaultValue(resolveType(field.type, types), types, next));
  }
  return { kind: "record", name: type, fields };
}

// Show the name of a type in a diagnostic.
function typeName(type: ValueType): string {
  return typeof type === "string" ? type : `${typeName(type.element)}[]`;
}

// Check whether two storage locations have the same declared type.
export function sameType(left: ValueType, right: ValueType): boolean {
  if (typeof left === "string" || typeof right === "string") return left === right;
  return sameType(left.element, right.element);
}

// Copy a value so later changes to its original storage cannot change the copy.
export function copyValue(value: RuntimeValue): RuntimeValue {
  if (value.kind === "array") return { kind: "array", items: value.items.map(copyValue) };
  if (value.kind === "record") {
    return { kind: "record", name: value.name, fields: new Map(Array.from(value.fields, ([name, field]) => [name, copyValue(field)])) };
  }
  return value;
}

// Check a value before it enters typed storage and widen integers to floats.
export function valueForType(value: RuntimeValue, type: ValueType): RuntimeValue {
  if (typeof type !== "string" && value.kind === "array") {
    return { kind: "array", items: value.items.map(item => valueForType(item, type.element)) };
  }
  if (type === "tipik" && value.kind === "tibuok") return { kind: "tipik", value: value.value };
  if (typeof type === "string" && primitives.has(type) && value.kind === type) return value;
  if (value.kind === "record" && value.name === type) return copyValue(value);
  const actual = value.kind === "record" ? value.name : value.kind;
  const expected = typeName(type);
  throw new RuntimeError("RUN_TYPE_MISMATCH", `Expected ${expected}, got ${actual}.`, {
    binisayaMessage: `${expected} ang kinahanglan, pero ${actual} ang nakuha.`,
  });
}

// Reject numeric results that JavaScript cannot represent as Sinultihan numbers.
function numberValue(kind: "tibuok" | "tipik", value: number): RuntimeValue {
  if (!Number.isFinite(value) || (kind === "tibuok" && !Number.isSafeInteger(value))) {
    throw new RuntimeError("RUN_TYPE_MISMATCH", `Number is outside the range of ${kind}.`, {
      binisayaMessage: `Wala sa range sa ${kind} ang numero.`,
    });
  }
  return { kind, value };
}

// Convert a checked lexer literal to a runtime value.
export function literal(type: string, value: LiteralValue): RuntimeValue {
  if (typeof value === "number") return numberValue(type === TokenType.INTEGER_LITERAL ? "tibuok" : "tipik", value);
  if (typeof value === "boolean") return { kind: "buleyano", value };
  return { kind: type === TokenType.CHAR_LITERAL ? "letra" : "teksto", value };
}

// Require a Boolean value for a condition or logical operation.
export function booleanValue(value: RuntimeValue): boolean {
  if (value.kind === "buleyano") return value.value;
  throw new RuntimeError("RUN_TYPE_MISMATCH", "Expected a buleyano value.", {
    binisayaMessage: "Kinahanglan og buleyano nga value.",
  });
}

// Check whether a value can be used in arithmetic.
function isNumber(value: RuntimeValue): value is Extract<RuntimeValue, { value: number }> {
  return value.kind === "tibuok" || value.kind === "tipik";
}

// Evaluate negation or Boolean inversion.
export function unary(operator: string, value: RuntimeValue): RuntimeValue {
  if (operator === "dili") return { kind: "buleyano", value: !booleanValue(value) };
  if (operator === "-" && isNumber(value)) return numberValue(value.kind, -value.value);
  throw new RuntimeError("RUN_TYPE_MISMATCH", `Invalid operand for '${operator}'.`, {
    binisayaMessage: `Dili magamit ang value sa operator nga '${operator}'.`,
  });
}

// Evaluate arithmetic and comparisons with checked operands.
export function binary(operator: string, left: RuntimeValue, right: RuntimeValue): RuntimeValue {
  if (operator === "==" || operator === "!=") {
    if (!("value" in left) || !("value" in right) ||
        (left.kind !== right.kind && !(isNumber(left) && isNumber(right)))) {
      throw new RuntimeError("RUN_TYPE_MISMATCH", `Invalid operands for '${operator}'.`, {
        binisayaMessage: `Dili ma-compare ang values gamit ang '${operator}'.`,
      });
    }
    return { kind: "buleyano", value: (left.value === right.value) === (operator === "==") };
  }
  if (operator === "+" && left.kind === "teksto" && right.kind === "teksto") {
    return { kind: "teksto", value: left.value + right.value };
  }
  if (!isNumber(left) || !isNumber(right)) {
    throw new RuntimeError("RUN_TYPE_MISMATCH", `Invalid operands for '${operator}'.`, {
      binisayaMessage: `Dili magamit ang values sa operator nga '${operator}'.`,
    });
  }

  const kind = left.kind === "tipik" || right.kind === "tipik" ? "tipik" : "tibuok";
  const a = left.value;
  const b = right.value;
  if ((operator === "/" || operator === "%") && b === 0) {
    throw new RuntimeError("RUN_DIVISION_BY_ZERO", operator === "/" ? "Division by zero." : "Remainder by zero.", {
      binisayaMessage: operator === "/" ? "Dili puwede i-divide sa zero." : "Dili puwedeng kuhaon ang nahibilin sa pagbahin sa sero.",
    });
  }
  switch (operator) {
    case "+": return numberValue(kind, a + b);
    case "-": return numberValue(kind, a - b);
    case "*": return numberValue(kind, a * b);
    case "/": return numberValue(kind, kind === "tibuok" ? Math.trunc(a / b) : a / b);
    case "%": return numberValue(kind, a % b);
    case "<": return { kind: "buleyano", value: a < b };
    case "<=": return { kind: "buleyano", value: a <= b };
    case ">": return { kind: "buleyano", value: a > b };
    case ">=": return { kind: "buleyano", value: a >= b };
    default: throw new RuntimeError("RUN_INVALID_STATE", `Unknown operator '${operator}'.`, {
      binisayaMessage: `Wala mailhi ang operator nga '${operator}'.`,
    });
  }
}

// Parse a full input line according to the target's declared type.
export function parseInput(line: string | undefined, type: ValueType): RuntimeValue {
  if (line === undefined) {
    throw new RuntimeError("RUN_INVALID_INPUT", "No input is available for dawat.", {
      binisayaMessage: "Walay input para sa dawat.",
    });
  }
  const text = line.trim();
  if (type === "teksto") return { kind: type, value: line };
  if (type === "letra" && line.length === 1) return { kind: type, value: line };
  if (type === "buleyano" && (text === "tinuod" || text === "bakak")) return { kind: type, value: text === "tinuod" };
  if (type === "tibuok" && /^[+-]?\d+$/.test(text) && Number.isSafeInteger(Number(text))) return { kind: type, value: Number(text) };
  if (type === "tipik" && /^[+-]?\d+(?:\.\d+)?$/.test(text) && Number.isFinite(Number(text))) return { kind: type, value: Number(text) };
  const expected = typeName(type);
  throw new RuntimeError("RUN_INVALID_INPUT", `Expected input of type ${expected}.`, {
    binisayaMessage: `Sayop ang input. ${expected} ang kinahanglan.`,
  });
}

// Apply an explicit conversion to a primitive value.
export function cast(value: RuntimeValue, type: ValueType): RuntimeValue {
  if (value.kind === type) return value;
  if (type === "teksto" && "value" in value) return { kind: type, value: formatValue(value) };
  if (isNumber(value) && (type === "tibuok" || type === "tipik")) {
    return numberValue(type, type === "tibuok" ? Math.trunc(value.value) : value.value);
  }
  if (value.kind === "teksto") {
    try { return parseInput(value.value, type); }
    catch (error) {
      if (!(error instanceof RuntimeError) || error.code !== "RUN_INVALID_INPUT") throw error;
    }
  }
  const expected = typeName(type);
  throw new RuntimeError("RUN_TYPE_MISMATCH", `Cannot convert ${value.kind} to ${expected}.`, {
    binisayaMessage: `Dili ma-convert ang ${value.kind} to ${expected}.`,
  });
}

// Print values in the same form for program output and the Watch panel.
export function formatValue(value: RuntimeValue): string {
  switch (value.kind) {
    case "array": return `[${value.items.map(formatValue).join(", ")}]`;
    case "record": return `${value.name} { ${Array.from(value.fields, ([name, field]) => `${name} = ${formatValue(field)}`).join(", ")} }`;
    case "walay": return "walay";
    case "buleyano": return value.value ? "tinuod" : "bakak";
    default: return String(value.value);
  }
}
