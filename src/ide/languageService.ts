import { KEYWORDS } from "../lexer/keywords.js";
import { scan, type LexicalSpan } from "../lexer/Lexer.js";
import type { Token } from "../lexer/Token.js";
import { TokenType as T } from "../lexer/TokenType.js";
import type { Position } from "../parser/AST.js";

const types = new Set([T.TIBUOK, T.TIPIK, T.TEKSTO, T.LETRA, T.BULEYANO, T.WALAY]);
const words = new Set(KEYWORDS.values());
const wordOperators = new Set([T.AND, T.OR, T.NOT]);
const delimiters = new Set([T.LEFT_PAREN, T.RIGHT_PAREN, T.LEFT_BRACE, T.RIGHT_BRACE, T.LEFT_BRACKET, T.RIGHT_BRACKET, T.COMMA, T.DOT, T.SEMICOLON]);

export const templates = {
  "Main program": "sugod() {\n    ipakita(\"Maayong adlaw!\");\n}",
  "Function": "buhat tibuok dugang(tibuok a, tibuok b) {\n    ibalik a + b;\n}",
  "If / else": "kung (tinuod) {\n    ipakita(\"Tinuod\");\n} kundili {\n    ipakita(\"Bakak\");\n}",
  "While loop": "{\n    tibuok ihap = 3;\n    samtang (ihap > 0) {\n        ipakita(ihap);\n        ihap = ihap - 1;\n    }\n}",
  "For loop": "alang tibuok i gikan 1 hangtod 5 {\n    ipakita(i);\n}",
  "Repeat until": "{\n    tibuok ihap = 0;\n    balik {\n        ihap = ihap + 1;\n        ipakita(ihap);\n    } hangtod (ihap >= 5);\n}",
  "Record": "matang Estudyante = talaan {\n    teksto ngalan;\n    tibuok edad;\n};",
} as const;

export type TemplateName = keyof typeof templates;

export interface Completion {
  label: string;
  text: string;
  kind: "Keyword" | "Construct" | "Function";
  caret?: number;
}

const constructs: Completion[] = [
  { label: "sugod()", text: templates["Main program"], kind: "Construct" },
  { label: "buhat function", text: templates.Function, kind: "Construct" },
  { label: "kung / kundili", text: templates["If / else"], kind: "Construct" },
  { label: "apan kung", text: "apan kung (tinuod) {\n    ipakita(\"Tinuod\");\n}", kind: "Construct" },
  { label: "samtang loop", text: templates["While loop"], kind: "Construct" },
  { label: "alang loop", text: templates["For loop"], kind: "Construct" },
  { label: "balik loop", text: templates["Repeat until"], kind: "Construct" },
  { label: "matang record", text: templates.Record, kind: "Construct" },
  { label: "ipakita()", text: "ipakita();", kind: "Construct", caret: 8 },
  { label: "dawat()", text: "dawat();", kind: "Construct", caret: 6 },
];

const keywords: Completion[] = Array.from(KEYWORDS.keys(), word => ({ label: word, text: word, kind: "Keyword" }));

// Choose an editor color based on the lexer token type.
function category(type: LexicalSpan["type"]): string {
  if (type === "COMMENT") return "comment";
  if (types.has(type)) return "type";
  if (type === T.TINUOD || type === T.BAKAK) return "boolean";
  if (type === T.INTEGER_LITERAL || type === T.FLOAT_LITERAL) return "number";
  if (type === T.STRING_LITERAL || type === T.CHAR_LITERAL) return "string";
  if (type === T.IDENTIFIER) return "identifier";
  if (delimiters.has(type)) return "delimiter";
  if (wordOperators.has(type)) return "operator";
  return words.has(type) ? "keyword" : "operator";
}

// Get highlight ranges and tokens from the same lexer pass.
export function inspectSource(source: string) {
  const spans: (LexicalSpan & { category: string })[] = [];
  const { tokens } = scan(source, span => spans.push({ ...span, category: category(span.type) }));
  return { tokens, spans };
}

// Convert a lexer position to a text area offset.
export function sourceOffset(source: string, { line, column }: Position): number {
  let offset = source.charCodeAt(0) === 0xfeff ? 1 : 0;
  for (let current = 1; current < line; current++) {
    const newline = source.indexOf("\n", offset);
    if (newline === -1) return source.length;
    offset = newline + 1;
  }
  for (let current = 1; current < column && offset < source.length && source[offset] !== "\n"; current++) {
    offset += source.codePointAt(offset)! > 0xffff ? 2 : 1;
  }
  return offset;
}

// Read function names from declaration tokens, even while a body is incomplete.
function functions(tokens: readonly Token[]): Completion[] {
  const names = new Set<string>();
  for (const [index, token] of tokens.entries()) {
    if (token.type !== T.BUHAT) continue;
    const type = tokens[index + 1];
    if (!type || (!types.has(type.type) && type.type !== T.IDENTIFIER)) continue;
    const nameIndex = tokens[index + 2]?.type === T.LEFT_BRACKET && tokens[index + 3]?.type === T.RIGHT_BRACKET ? index + 4 : index + 2;
    const name = tokens[nameIndex];
    if (name?.type === T.IDENTIFIER && tokens[nameIndex + 1]?.type === T.LEFT_PAREN) names.add(name.lexeme);
  }
  return Array.from(names, name => ({ label: `${name}()`, text: `${name}()`, kind: "Function", caret: name.length + 1 }));
}

// Find matching completions and the word range that insertion should replace.
export function complete(source: string, cursor: number, inspection = inspectSource(source)) {
  const blocked = inspection.spans.some(span => span.start < cursor && cursor <= span.end &&
    (span.type === "COMMENT" || (span.category === "string" && cursor < span.end)));
  if (blocked) return { start: cursor, end: cursor, items: [] };
  const before = source.slice(0, cursor);
  const word = before.match(/[A-Za-z0-9_]*$/)?.[0] ?? "";
  const prefix = /\bapan[ \t]+[A-Za-z_]*$/.test(before) ? `apan ${word}` : word;
  const start = prefix.startsWith("apan ") ? before.search(/\bapan[ \t]+[A-Za-z_]*$/) : cursor - word.length;
  const end = cursor + (source.slice(cursor).match(/^[A-Za-z0-9_]*/)?.[0].length ?? 0);
  const items = [...constructs, ...functions(inspection.tokens), ...keywords].filter(item => item.label.startsWith(prefix));
  return { start, end, items };
}

// Match the indentation of a snippet to the insertion line.
export function indentSnippet(text: string, source: string, start: number): string {
  const lineStart = start === 0 ? 0 : source.lastIndexOf("\n", start - 1) + 1;
  const indentation = source.slice(lineStart, start).match(/^[ \t]*/)?.[0] ?? "";
  return text.replaceAll("\n", `\n${indentation}`);
}
