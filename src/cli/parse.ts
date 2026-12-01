import { readFileSync, writeFileSync } from "node:fs";
import { scan } from "../lexer/Lexer.js";
import { lexerErrorMessage } from "../lexer/LexerError.js";
import { parse } from "../parser/Parser.js";
import { parserErrorBinisaya } from "../parser/ParserError.js";
import { formatFileError } from "./format.js";
const args = process.argv.slice(2);
const file = args[0];
// Parse the requested file and show or save the report.
function run(): void {
  if (!file || file.startsWith("--")) throw new Error("Paggamit: npm run parse -- <file.sin> [--ast] [--out <report.txt>]");
  let showAst = false;
  let output: string | undefined;
  for (let i = 1; i < args.length; i++) {
    if (args[i] === "--ast") showAst = true;
    else if (args[i] === "--out" && args[i + 1] && !args[i + 1]!.startsWith("--")) output = args[++i];
    else throw new Error(`Wala mailhi o kulang ang opsyon nga "${args[i]}".`);
  }
  let source: string;
  try { source = readFileSync(file, "utf8"); }
  catch (error) { throw new Error(formatFileError("read", file, error)); }

  const lexical = scan(source);
  const result = lexical.errors.length ? null : parse(lexical.tokens);
  // Count nodes in the parsed tree.
  const countNodes = (value: unknown): number => {
    if (Array.isArray(value)) return value.reduce((sum: number, item: unknown) => sum + countNodes(item), 0);
    if (value && typeof value === "object") return ("kind" in value ? 1 : 0) + Object.values(value).reduce<number>((sum, item) => sum + countNodes(item), 0);
    return 0;
  };
  const success = result !== null && result.errors.length === 0;
  const lines = [`Source: ${file}`, `Lexical errors: ${lexical.errors.length}`, `Syntax errors: ${result ? result.errors.length : "not run"}`, `Parse result: ${success ? "SUCCESS" : "FAILED"}`];
  for (const error of lexical.errors) lines.push(`${file}:${error.line}:${error.column}: ${lexerErrorMessage(error.kind, error.lexeme, "ceb")}`);
  for (const error of result?.errors ?? []) lines.push(`${file}:${error.line}:${error.column}: ${parserErrorBinisaya(error)}`);
  if (result?.ast) {
    lines.push(`AST nodes: ${countNodes(result.ast)}`);
    if (showAst) lines.push(JSON.stringify(result.ast, null, 2));
  }
  const report = lines.join("\n") + "\n";
  if (output) {
    try { writeFileSync(output, report, "utf8"); }
    catch (error) { throw new Error(formatFileError("write", output, error)); }
  }
  console.log(report.trimEnd());
  if (!success) process.exitCode = 1;
}
try { run(); } catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
