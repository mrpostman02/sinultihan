
import type { TacProgram } from "./ir/Tac.js";
import { generateTac } from "./ir/TacGenerator.js";
import { optimizeTacProgram } from "./ir/TacOptimizer.js";
import { scan } from "./lexer/Lexer.js";
import { lexerErrorMessage } from "./lexer/LexerError.js";
import type { Position } from "./parser/AST.js";
import { parse } from "./parser/Parser.js";
import { parserErrorBinisaya } from "./parser/ParserError.js";
import { SemanticAnalyzer } from "./semantic/SemanticAnalyzer.js";

export interface CompileDiagnostic {
  code: string;
  message: string;
  binisayaMessage?: string;
  position: Position;
}

export type CompileResult =
  | { program: TacProgram; diagnostics: [] }
  | { program: null; diagnostics: CompileDiagnostic[] };

export interface CompileOptions {
  /**
   * Enable the three IR optimization passes.
   *
   * Defaults to false to preserve existing behavior.
   */
  optimize?: boolean;
}

// Scan, parse, and check the source before generating TAC.
export function compileSource(
  source: string,
  options: CompileOptions = {}
): CompileResult {
  const lexical = scan(source);

  if (lexical.errors.length > 0) {
    const diagnostics = lexical.errors.map(
      ({ kind, message, lexeme, line, column }) => ({
        code: kind,
        message,
        binisayaMessage: lexerErrorMessage(
          kind,
          lexeme,
          "ceb"
        ),
        position: { line, column },
      })
    );

    return { program: null, diagnostics };
  }

  const parsed = parse(lexical.tokens);

  if (parsed.ast === null) {
    const diagnostics = parsed.errors.map(error => ({
      code: "PARSE_ERROR",
      message: `${error.message} Found: ${error.found}`,
      binisayaMessage: parserErrorBinisaya(error),
      position: {
        line: error.line,
        column: error.column,
      },
    }));

    return { program: null, diagnostics };
  }

  const analyzer = new SemanticAnalyzer(parsed.ast);
  analyzer.analyze();

  if (analyzer.diagnostics.length > 0) {
    return {
      program: null,
      diagnostics: analyzer.diagnostics,
    };
  }

  // Generate the original, unoptimized TAC.
  const originalProgram = generateTac(parsed.ast);

  // Optimization remains optional.
  const program = options.optimize
    ? optimizeTacProgram(originalProgram)
    : originalProgram;

  return {
    program,
    diagnostics: [],
  };
}
