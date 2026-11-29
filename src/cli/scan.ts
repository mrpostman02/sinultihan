import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { performance } from "node:perf_hooks";
import { Lexer } from "../lexer/Lexer.js";
import { formatReport } from "./format.js";

const USAGE = `Usage: npm run scan -- <file.sin> [--out <report.txt>] [--summary]

  --out <path>   Also save the full report (tokens, errors, stats) to a file.
  --summary      Hide the token table in the console (useful for large files).`;

interface Options {
  file: string;
  out?: string;
  summary: boolean;
}

// Read the scan command options or return an error message.
function parseArgs(argv: string[]): Options | string {
  let file: string | undefined;
  let out: string | undefined;
  let summary = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "--help" || arg === "-h") return USAGE;
    if (arg === "--summary") summary = true;
    else if (arg === "--out") {
      out = argv[++i];
      if (out === undefined) return "Missing path after --out.";
    } else if (arg.startsWith("--")) return `Unknown option: ${arg}`;
    else if (file === undefined) file = arg;
    else return `Unexpected argument: ${arg}`;
  }

  if (file === undefined) return USAGE;
  return out === undefined ? { file, summary } : { file, out, summary };
}

// Scan the file and print or save the report.
function main(): number {
  const options = parseArgs(process.argv.slice(2));
  if (typeof options === "string") {
    console.error(options);
    return 1;
  }

  let source: string;
  try {
    source = readFileSync(options.file, "utf8");
  } catch (err) {
    console.error(`Cannot read ${options.file}: ${(err as Error).message}`);
    return 1;
  }

  const lexer = new Lexer(source);
  const start = performance.now();
  const result = lexer.scanTokens();
  const elapsedMs = performance.now() - start;

  const report = { file: options.file, source, result, elapsedMs };
  console.log(formatReport({ ...report, showTokens: !options.summary }));

  if (options.out !== undefined) {
    mkdirSync(dirname(options.out), { recursive: true });
    writeFileSync(options.out, formatReport({ ...report, showTokens: true }) + "\n", "utf8");
    console.log(`\nReport saved to: ${options.out}`);
  }
  return 0; // lexical errors are reported, not fatal
}

process.exitCode = main();
