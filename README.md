# Sinultihan

Lexer (scanner) for the Sinultihan language, written in TypeScript.
Sinultihan - A Cebuano-Oriented, Statically Typed Imperative Programming Language.

```text
source -> Lexer -> Token[] + LexerError[] -> console table / report file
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
src/cli/     scan.ts (CLI), format.ts (table/report)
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
