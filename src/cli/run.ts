import { readFileSync, readSync, writeSync } from "node:fs";
import { StringDecoder } from "node:string_decoder";
import { compileSource, type CompileDiagnostic } from "../compile.js";
import { Interpreter } from "../runtime/Interpreter.js";
import { formatFileError } from "./format.js";

// Read one input line when the program asks for it.
function stdinReader(): () => string | undefined {
  const buffer = Buffer.alloc(4096);
  const decoder = new StringDecoder("utf8");
  let pending = "";
  let end = false;

  return () => {
    let newline = pending.indexOf("\n");
    while (newline < 0 && !end) {
      const length = readSync(0, buffer, 0, buffer.length, null);
      end = length === 0;
      pending += end ? decoder.end() : decoder.write(buffer.subarray(0, length));
      newline = pending.indexOf("\n");
    }
    if (newline < 0 && pending.length === 0) return undefined;
    const line = newline < 0 ? pending : pending.slice(0, newline);
    pending = newline < 0 ? "" : pending.slice(newline + 1);
    return line.replace(/\r$/, "");
  };
}

// Write all bytes to standard output and let the interpreter catch failures.
function stdoutLine(line: string): void {
  const bytes = Buffer.from(`${line}\n`, "utf8");
  let offset = 0;
  while (offset < bytes.length) {
    const written = writeSync(1, bytes, offset, bytes.length - offset);
    if (written === 0) throw new Error("No output was written.");
    offset += written;
  }
}

// Print a source diagnostic to standard error.
function report(file: string, { code, position, binisayaMessage }: CompileDiagnostic): void {
  console.error(`${file}:${position.line}:${position.column}: [${code}] ${binisayaMessage ?? "Naay sayop sa programa."}`);
}

// Read, compile, and execute one source file.
function main(args: string[]): number {
  const file = args[0];
  if (args.length !== 1 || file === undefined || file.startsWith("--")) {
    console.error("Paggamit: npm run run -- <file.sin>");
    return 1;
  }

  let source: string;
  try { source = readFileSync(file, "utf8"); }
  catch (error) {
    console.error(formatFileError("read", file, error));
    return 1;
  }

  const { program, diagnostics } = compileSource(source);
  if (program === null) {
    for (const diagnostic of diagnostics) report(file, diagnostic);
    return 1;
  }
  const diagnostic = new Interpreter(program, { read: stdinReader(), write: stdoutLine }).run();
  if (diagnostic !== null) {
    report(file, diagnostic);
    return 1;
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
