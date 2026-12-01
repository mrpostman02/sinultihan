
import { readFileSync } from "node:fs";
import { scan } from "../lexer/Lexer.js";
import { lexerErrorMessage } from "../lexer/LexerError.js";
import { parse } from "../parser/Parser.js";
import { parserErrorBinisaya } from "../parser/ParserError.js";
import { SemanticAnalyzer } from "../semantic/SemanticAnalyzer.js";
import { formatFileError } from "./format.js";

const args = process.argv.slice(2);

// Check one file and report errors from each completed phase.
function run(): void {
    const file = args[0];

    if (
        file === undefined ||
        file.startsWith("--") ||
        args.length !== 1
    ) {
        console.error("Paggamit: npm run check -- <file.sin>");
        process.exitCode = 1;
        return;
    }

    let source: string;

    try {
        source = readFileSync(file, "utf8");
    } catch (error) {
        console.error(formatFileError("read", file, error));
        process.exitCode = 1;
        return;
    }

    const lexical = scan(source);

    console.log(`Source: ${file}`);
    console.log(`Lexical errors: ${lexical.errors.length}`);

    for (const error of lexical.errors) {
        console.log(
            `${file}:${error.line}:${error.column}: ${lexerErrorMessage(error.kind, error.lexeme, "ceb")}`
        );
    }

    if (lexical.errors.length > 0) {
        process.exitCode = 1;
        return;
    }

    console.log("Lexical check: SUCCESS");
    const parsed = parse(lexical.tokens);
    console.log(`Syntax errors: ${parsed.errors.length}`);

    for (const error of parsed.errors) {
        console.log(
            `${file}:${error.line}:${error.column}: ${parserErrorBinisaya(error)}`
        );
    }

    if (parsed.errors.length > 0 || parsed.ast === null) {
        console.log("Parse result: FAILED");
        process.exitCode = 1;
        return;
    }

    console.log("Parse result: SUCCESS");

    const analyzer = new SemanticAnalyzer(parsed.ast);
    analyzer.analyze();

    console.log(
        `Semantic errors: ${analyzer.diagnostics.length}`
    );

    for (const diagnostic of analyzer.diagnostics) {
        console.log(
            `${file}:${diagnostic.position.line}:${diagnostic.position.column}: ` +
            `[${diagnostic.code}] ${diagnostic.binisayaMessage}`
        );
    }

    if (analyzer.diagnostics.length > 0) {
        console.log("Semantic check: FAILED");
        process.exitCode = 1;
        return;
    }
    console.log("Semantic check: SUCCESS");
    
}

run();
