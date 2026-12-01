import type { LexerResult } from "../lexer/Lexer.js";
import { formatLexerError, type LexerError } from "../lexer/LexerError.js";
import type { Token } from "../lexer/Token.js";

// Keep the file and the operating system error code in a Bisaya message.
export function formatFileError(action: "read" | "write", file: string, error: unknown): string {
  const verb = action === "read" ? "mabasa" : "masulat";
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return `Dili ${verb} ang file nga "${file}"${code ? ` (${code})` : ""}.`;
}

const MAX_CELL = 40;

// Shorten text to fit a token table cell.
function cell(text: string): string {
  return text.length > MAX_CELL ? `${text.slice(0, MAX_CELL - 1)}…` : text;
}

// Show a literal with escapes visible in the report.
function literalText(token: Token): string {
  if (token.literal === undefined) return "";
  return typeof token.literal === "string" ? JSON.stringify(token.literal) : String(token.literal);
}

// Build a table with one row per token.
export function formatTokenTable(tokens: readonly Token[]): string {
  const header = ["TYPE", "LEXEME", "LITERAL", "LINE", "COLUMN"];
  const rows = tokens.map((t) => [
    t.type,
    cell(t.lexeme),
    cell(literalText(t)),
    String(t.line),
    String(t.column),
  ]);

  // plain loop: spreading huge row arrays into Math.max overflows the stack
  const widths = header.map((h) => h.length);
  for (const row of rows) {
    row.forEach((c, i) => {
      if (c.length > widths[i]!) widths[i] = c.length;
    });
  }
  // Pad each column to line up with the header.
  const line = (cols: string[]) =>
    cols.map((c, i) => (i === cols.length - 1 ? c : c.padEnd(widths[i]! + 2))).join("");
  const rule = "-".repeat(widths.reduce((sum, w) => sum + w + 2, -2));

  return [line(header), rule, ...rows.map(line)].join("\n");
}

// Combine lexical errors into a numbered list.
export function formatErrorList(errors: readonly LexerError[]): string {
  if (errors.length === 0) return "None";
  return errors.map((e, i) => `${i + 1}. ${formatLexerError(e)}`).join("\n");
}

export interface ReportInput {
  file: string;
  source: string;
  result: LexerResult;
  elapsedMs: number;
  showTokens: boolean;
}

// Format a file size using readable units.
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB (${bytes} bytes)`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB (${bytes} bytes)`;
}

// Build the full scan report with errors and statistics.
export function formatReport({ file, source, result, elapsedMs, showTokens }: ReportInput): string {
  const lines = source.length === 0 ? 0 : source.split("\n").length;
  const parts = [`Reading: ${file}`, ""];

  if (showTokens) parts.push("Tokens:", formatTokenTable(result.tokens), "");

  parts.push(
    "Lexical Errors:",
    formatErrorList(result.errors),
    "",
    `Source size: ${formatBytes(Buffer.byteLength(source, "utf8"))}`,
    `Characters: ${source.length}`,
    `Lines: ${lines}`,
    `Total tokens: ${result.tokens.length}`,
    `Errors: ${result.errors.length}`,
    `Scan time: ${elapsedMs.toFixed(2)} ms`,
  );
  return parts.join("\n");
}
