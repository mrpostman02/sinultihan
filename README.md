# Sinultihan

Lexer and parser for the Sinultihan language, written in TypeScript.
Sinultihan - A Cebuano-Oriented, Statically Typed Imperative Programming Language.

```text
source -> Lexer -> Token[] -> Parser -> Program AST + ParserError[]
```

## Setup

```bash
npm install
npm run gen:large   # creates samples/large.sin (not committed)
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Scan a built-in example (`tibuok edad = 18; ipakita(edad);`) |
| `npm run scan -- <file.sin>` | Scan a file and print tokens, errors, and stats |
| `npm run scan -- <file.sin> --out output/report.txt` | Also save the full report to a file |
| `npm run scan -- <file.sin> --summary` | Hide the token table in the console (for large files) |
| `npm run gen:large -- [blocks] [outFile]` | Regenerate `samples/large.sin` (default 1000 blocks = 6000 statements) |
| `npm run parse -- <file.sin> [--ast] [--out report.txt]` | Parse a file; optionally display the AST or save a report |
| `npm test` | Run the unit tests |
| `npm run typecheck` | Type-check with `tsc` |

## Demo

```bash
npm run scan -- samples/01-basic.sin
npm run scan -- samples/02-control-flow.sin
npm run scan -- samples/03-literals-comments.sin
npm run scan -- samples/04-arrays-records.sin
npm run scan -- samples/05-errors.sin --out output/05-errors.scan.txt
npm run scan -- samples/large.sin --summary
```

## Layout

```text
src/lexer/   TokenType, Token, LexerError, keywords, Lexer
src/parser/  Parser, ParserError, AST types
src/cli/     scan.ts, parse.ts, format.ts (CLI and reports)
src/index.ts public API + `npm run dev` demo
samples/     demo programs (05-errors.sin has intentional errors)
tests/       vitest suites
```

## Usage as a library

```ts
import { scan, TokenType } from "./src/index.js";

const { tokens, errors } = scan("tibuok edad = 18;");
```

Each token has `type`, `lexeme`, `literal` (for literals), `line`, and `column` (1-based).

## Lexical rules worth knowing

- Keywords are matched case-sensitively on the full word only (`kungValue` is an identifier).
- `ug`, `o`, `dili` become `AND`, `OR`, `NOT`; `tinuod`/`bakak` carry `true`/`false` as their literal.
- Integers have no leading zeros (`01` is an error). Floats need digits on both sides of the dot (`.5` and `5.` are errors).
- A number followed by letters or `_` is one malformed token (`32432bace12awf`, `99.5abc`).
- Strings use `"`, must close on the same line, and support `\n \t \" \\`.
- Characters use `'`, hold exactly one character or one of `\n \t \' \\`.
- `//` line comments and `/* */` block comments (not nested) are skipped.
- Lone `!` is an unknown symbol; only `!=` is an operator.
- Errors don't stop scanning. The scanner reports each one and keeps going.

## Parser

Sinultihan uses a **handwritten, top-down predictive recursive descent parser**
to construct an Abstract Syntax Tree (AST). Grammar rules are methods that call
one another. Custom helpers such as `peek()` inspect tokens and `consume()`
require expected tokens. The complete parser uses additional lookahead to
distinguish user-defined array declarations from array access.

The parser supports expressions with precedence, assignments, input/output,
conditionals, loops, functions, reference parameters, returns, arrays, aliases,
and records. It follows the supplied development guide, including `apan kung`
and `alang tibuok i gikan 1 hangtod 5 { ... }`.

```bash
npm run parse -- samples/parser/01-minimal.sin
npm run parse -- samples/parser/08-full-program.sin --ast
npm run parse -- samples/parser/07-syntax-errors.sin
```

The CLI rejects lexical errors before parsing. Syntax errors include line/column
and exit with status 1. Recovery collects multiple syntax errors. Library API:
`parse(scan(source).tokens)` returns `{ ast, errors }`; check lexer errors first.
Invalid syntax produces a null AST. Semantic analysis remains a separate phase.
