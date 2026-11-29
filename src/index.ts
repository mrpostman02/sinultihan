import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { formatErrorList, formatTokenTable } from "./cli/format.js";
import { scan } from "./lexer/Lexer.js";

export { Lexer, scan, type LexerResult, type LexicalSpan } from "./lexer/Lexer.js";
export {
  formatLexerError,
  LexerErrorKind,
  lexerErrorMessage,
  type LexerError,
} from "./lexer/LexerError.js";
export { KEYWORDS, lookupKeyword } from "./lexer/keywords.js";
export type { LiteralValue, Token } from "./lexer/Token.js";
export { TokenType } from "./lexer/TokenType.js";

// `npm run dev`: scan a built-in example
const isMain =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  const source = "tibuok edad = 18;\nipakita(edad);";
  const result = scan(source);
  console.log(`Source:\n${source}\n`);
  console.log(formatTokenTable(result.tokens));
  console.log(`\nLexical Errors:\n${formatErrorList(result.errors)}`);
}
export { Parser, parse, type ParserResult } from "./parser/Parser.js";
export { ParserError } from "./parser/ParserError.js";
export type * from "./parser/AST.js";
export { compileSource, type CompileDiagnostic, type CompileResult } from "./compile.js";
export { Debugger, type Watch } from "./debug/Debugger.js";
export { Interpreter, type ExecutionPoint, type RuntimeIO } from "./runtime/Interpreter.js";
export type { RuntimeDiagnostic, RuntimeErrorCode } from "./runtime/RuntimeError.js";
