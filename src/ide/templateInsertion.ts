import { TokenType as T } from "../lexer/TokenType.js";
import { inspectSource, templates, type TemplateName } from "./languageService.js";

interface Body {
  start: number;
  end: number;
  indentation: string;
}

type TemplateEdit =
  | { kind: "insert"; start: number; end: number; text: string }
  | { kind: "mainExists" | "incompleteMain"; cursor: number };

// Find the start of the line containing this offset.
function lineStart(source: string, offset: number): number {
  return offset === 0 ? 0 : source.lastIndexOf("\n", offset - 1) + 1;
}

// Find the start and end of the main block and other function bodies.
function findBodies(source: string, spans: ReturnType<typeof inspectSource>["spans"]) {
  let main: { start: number; body?: Body } | undefined;
  let header: "main" | "function" | undefined;
  let body: Body | undefined;
  let depth = 0;
  const bodies: Body[] = [];

  for (const span of spans) {
    if (depth === 0) {
      if (span.type === T.SUGOD && main === undefined) {
        main = { start: span.start };
        header = "main";
      } else if (span.type === T.BUHAT) {
        header = "function";
      } else if (span.type === T.SEMICOLON) {
        header = undefined;
      }
    }
    if (span.type === T.LEFT_BRACE) {
      if (depth === 0 && header) {
        const indentation = source.slice(lineStart(source, span.start), span.start).match(/^[ \t]*/)?.[0] ?? "";
        body = { start: span.end, end: source.length, indentation };
        bodies.push(body);
        if (header === "main" && main) main.body = body;
        header = undefined;
      }
      depth++;
    } else if (span.type === T.RIGHT_BRACE && depth > 0) {
      depth--;
      if (depth === 0 && body) {
        body.end = span.start;
        body = undefined;
      }
    }
  }
  return { main, bodies };
}

// Add the same indentation to each line of a template.
function indent(text: string, indentation: string): string {
  return indentation + text.replaceAll("\n", `\n${indentation}`);
}

// Separate a new declaration from the code and comments already in the file.
function append(source: string, text: string): TemplateEdit {
  const separator = source.endsWith("\n") ? "\n" : "\n\n";
  return { kind: "insert", start: source.length, end: source.length, text: `${separator}${text}\n` };
}

// Give a global declaration a name that will not clash with names in the file.
function nameDeclaration(text: string, base: string, tokens: ReturnType<typeof inspectSource>["tokens"]): string {
  const names = new Set(tokens.filter(token => token.type === T.IDENTIFIER).map(token => token.lexeme));
  let name = base;
  for (let suffix = 2; names.has(name); suffix++) name = `${base}${suffix}`;
  return text.replace(base, name);
}

// Keep a statement template on its own line inside a function body.
function placeStatement(source: string, text: string, body: Body, start: number, end: number, spans: ReturnType<typeof inspectSource>["spans"]): TemplateEdit {
  const firstLine = lineStart(source, start);
  const followingLine = source.indexOf("\n", end);
  const lastLine = followingLine === -1 ? source.length : followingLine;
  const leading = source.slice(firstLine, start);
  const trailing = source.slice(end, lastLine);
  const bodyIndent = `${body.indentation}    `;
  const insideComment = spans.some(span => span.type === "COMMENT" && span.start < start && start < span.end);
  let previous: T | undefined;
  let next: T | undefined;
  for (const span of spans) {
    if (span.type === "COMMENT") continue;
    if (span.start >= lastLine) {
      next = span.type;
      break;
    }
    if (span.end <= firstLine) previous = span.type;
  }
  const followsStatement = previous === T.LEFT_BRACE || previous === T.RIGHT_BRACE || previous === T.SEMICOLON;
  const continuesStatement = next === T.APAN || next === T.KUNDILI || next === T.HANGTOD;
  if (followsStatement && !continuesStatement && !insideComment &&
      firstLine >= body.start && lastLine <= body.end && /^[ \t]*$/.test(leading + trailing)) {
    return { kind: "insert", start: firstLine, end: lastLine, text: indent(text, leading || bodyIndent) };
  }

  const closeLine = lineStart(source, body.end);
  const closeOnOwnLine = closeLine >= body.start && /^[ \t]*$/.test(source.slice(closeLine, body.end));
  const at = closeOnOwnLine ? closeLine : body.end;
  const formatted = indent(text, bodyIndent);
  const replacement = closeOnOwnLine ? `${formatted}\n` : `\n${formatted}\n${body.indentation}`;
  return { kind: "insert", start: at, end: at, text: replacement };
}

// Place a template where Sinultihan accepts its declaration or statements.
export function planTemplate(source: string, name: TemplateName, start: number, end: number): TemplateEdit {
  const text = templates[name];
  const global = name === "Function" || name === "Record";
  const standalone = name === "Main program" ? text : global ? `${text}\n\nsugod() {\n}` : `sugod() {\n${indent(text, "    ")}\n}`;
  if (source.trim() === "" || (start === 0 && end === source.length)) {
    return { kind: "insert", start: 0, end: source.length, text: `${standalone}\n` };
  }

  const { tokens, spans } = inspectSource(source);
  const { main, bodies } = findBodies(source, spans);
  if (name === "Main program") {
    return main ? { kind: "mainExists", cursor: main.body?.start ?? main.start } : append(source, text);
  }
  if (global) {
    const declaration = nameDeclaration(text, name === "Function" ? "dugang" : "Estudyante", tokens);
    if (!main) return append(source, declaration);
    const startOfLine = lineStart(source, main.start);
    const ownLine = /^[ \t]*$/.test(source.slice(startOfLine, main.start));
    const at = ownLine ? startOfLine : main.start;
    return { kind: "insert", start: at, end: at, text: `${ownLine ? "" : "\n\n"}${declaration}\n\n` };
  }

  const body = bodies.find(candidate => start >= candidate.start && end <= candidate.end) ?? main?.body;
  if (body) return placeStatement(source, text, body, start, end, spans);
  if (main) return { kind: "incompleteMain", cursor: main.start };
  return append(source, standalone);
}
