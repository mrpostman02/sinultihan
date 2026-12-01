# Sinultihan

Sinultihan is a statically typed programming language with Cebuano keywords such as `sugod` for the program entry point, `dawat` for input, and `ipakita` for output. Its TypeScript implementation includes a command-line interpreter and a browser IDE where you can edit, run, debug, and inspect `.sin` programs.

- [User manual](USER_MANUAL.md) for language syntax and IDE controls

## Get started

Use Node.js 22.12 or later on the 22.x line, or Node.js 24.x. Open a terminal in the project folder that contains `package.json`.

```sh
npm install
npm run run -- samples/final/debug.sin
```

The sample prints `12`. To run your own file, create a UTF-8 file named `hello.sin` in the project folder.

```sinultihan
sugod() {
    teksto ngalan;
    ipakita("Unsa imong ngalan?");
    dawat(ngalan);
    ipakita("Maayong adlaw,", ngalan);
}
```

```sh
npm run run -- hello.sin
```

When prompted, type `Ana` and press Enter. The program prints `Maayong adlaw, Ana`. Each `dawat` call reads one input line. Quote the file path if it contains spaces.

## Language features

- **Types and declarations.** Whole numbers (`tibuok`), decimals (`tipik`), text (`teksto`), characters (`letra`), and Booleans (`buleyano`) with values `tinuod` and `bakak`. Programs support global and local variables, global constants (`kanunay`), and block scope.
- **Expressions and control flow.** Arithmetic, comparisons, parentheses, and logical operators (`ug`, `o`, `dili`). The operators `ug` and `o` short-circuit. Use `kung`, `apan kung`, and `kundili` for branches and `alang`, `samtang`, and `balik ... hangtod` for loops.
- **Functions and data.** Use `buhat` to declare functions, `ibalik` to return a value, and `walay` for a void return type. Parameters receive values by default. A `tudlo` parameter can update mutable storage in the caller. Use `[]` for zero-based arrays, `matang` for type aliases, and `talaan` for records.
- **Input and output.** Use `dawat` to read a value into a typed target and `ipakita` to print values.

| Try it | Command |
| --- | --- |
| Conditionals and loops | `npm run run -- samples/parser/04-control-flow.sin` |
| Function calls and a `tudlo` parameter | `npm run run -- samples/parser/03-functions.sin` |
| Arrays, type aliases, and records | `npm run run -- samples/parser/06-arrays-records.sin` |

## From source code to execution

```text
.sin source
    -> Lexer
    -> Parser and abstract syntax tree (AST)
    -> Semantic checks
    -> Three-address code (TAC)
    -> Optional TAC optimization
    -> Interpreter
```

| Stage | What it does | How to try it |
| --- | --- | --- |
| Lexer | Groups characters into tokens for keywords, identifiers, literals, operators, and delimiters. Reports malformed tokens with line and column positions. | `npm run scan -- samples/final/debug.sin` |
| Parser | Uses handwritten recursive descent to check grammar, apply operator precedence, and build the AST. | `npm run parse -- samples/final/debug.sin --ast` |
| Semantic analyzer | Checks rules such as duplicate declarations, selected uses of undeclared names, assignments to constants, and certain type mismatches. | `npm run check -- samples/final/debug.sin` |
| TAC generator | Lowers the checked AST to instructions for global initialization, `sugod()`, and user-defined functions. | Open a valid sample in the IDE and select **View IR**. |
| TAC optimizer | Applies constant propagation, constant folding, and dead-code elimination to eligible instructions. | Compare the **Original IR** and **Optimized IR** panes in **View IR**. |
| Interpreter | Executes TAC, runs functions, manages scopes, handles input and output, and reports runtime errors. | `npm run run -- samples/final/debug.sin` |

The semantic analyzer implements a subset of static checks. The interpreter also validates storage types, function arguments and return values, array indexes, and input during execution.

### Save reports and try diagnostics

```sh
npm run scan -- samples/final/debug.sin --summary --out output/scan.txt
npm run parse -- samples/final/debug.sin --ast --out output/parse.txt
```

`--summary` hides the token table in the terminal and still saves the full scan report. Omit `--ast` for a parser summary without the tree.

| Command | What to look for |
| --- | --- |
| `npm run scan -- samples/05-errors.sin --summary` | Lexical errors such as an unterminated string and an unknown symbol |
| `npm run parse -- samples/parser/07-syntax-errors.sin` | Syntax errors such as a missing semicolon |
| `npm run check -- samples/semantic/long-invalid.sin` | Semantic errors such as a duplicate declaration |
| `npm run run -- samples/final/runtime-errors/division-by-zero.sin` | `RUN_DIVISION_BY_ZERO` at the expression that failed |

## Use the browser IDE

```sh
npm run ide
```

Open [127.0.0.1:5173](http://127.0.0.1:5173/) and leave the terminal running. Press **Ctrl+C** in the terminal to stop the server.

| Action | How to use it |
| --- | --- |
| Open, switch, and save | Use **Ablihi ang file** (**Open file**) to load a `.sin` file, **Pili og program** (**Switch program**) to move between open files and built-in samples, and **I-download** (**Download**) to save a copy of the current source. |
| Edit code | The editor highlights syntax as you type. Press **Ctrl+Space** for suggestions for keywords, language constructs, and declared functions. Use **I-insert ang template** (**Insert template**) to add common code patterns. |
| Run a program | Enter one value per line in **Input** if the program uses `dawat`. Select **I-run** (**Run**) and read the **Console**. |
| Locate an error | Select a diagnostic in the **Console** to jump to its line and column. Built-in samples demonstrate division by zero, out-of-bounds array access, and invalid input. |
| Change language | Use the header menu to switch the IDE labels between Bisaya and English. Error messages are in Bisaya. |

### Debug a program

1. Select the built-in `debug.sin` and add `base`, `ihap`, and `kantidad` to **Bantayi** (**Watch**).
2. Select **I-debug** (**Start debug**). The highlighted line is the next one to execute. Select **Step into** twice to reach the call to `dugang(ihap)` on line 10.
3. Select **Step into** again to enter `dugang()` and see `kantidad = 2`. To try **Step over**, restart and return to line 10. Stepping over the call pauses on line 11 with `ihap = 12`.
4. Select **Padayon** (**Continue**) to finish or **Hunong** (**Stop**) to end the debug session.

### Compare and run optimized TAC

Open a file from `samples/optimization/` in the IDE and select **Tan-awa ang IR** (**View IR**). The viewer displays original and optimized TAC side by side with source line references and instruction counts.

| Sample | What it demonstrates | Original → optimized instructions | Program output |
| --- | --- | --- | --- |
| [01-constant-folding.sin](samples/optimization/01-constant-folding.sin) | Evaluates arithmetic with known constant operands | 9 → 5 | `11` |
| [02-constant-propagation.sin](samples/optimization/02-constant-propagation.sin) | Substitutes a known global constant in eligible code | 11 → 9 | `15` |
| [03-dead-code-elimination.sin](samples/optimization/03-dead-code-elimination.sin) | Removes unused numeric literal instructions after folding | 9 → 5 | `17` |

The terminal runner and the IDE **Run** and **Start debug** controls use unoptimized TAC. To execute optimized TAC, save the following as `run-optimized.mts` in the project folder.

```ts
import { readFileSync } from "node:fs";
import { compileSource, Interpreter } from "./src/index.ts";

const source = readFileSync("samples/optimization/01-constant-folding.sin", "utf8");
const result = compileSource(source, { optimize: true });
if (result.program === null) {
    throw new Error(result.diagnostics.map(diagnostic => diagnostic.binisayaMessage ?? "Naay sayop sa programa.").join("\n"));
}

const interpreter = new Interpreter(result.program, { read: () => undefined, write: console.log });
const error = interpreter.run();
if (error !== null) throw new Error(error.binisayaMessage);
```

Run `node --import tsx ./run-optimized.mts`. The optimized program prints `11`.

## Development commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the built-in lexer demonstration |
| `npm run gen:large -- 1000 output/large.sin` | Generate a large lexer sample. Scan it with `npm run scan -- output/large.sin --summary`. |
| `npm run ide:build` | Build the browser IDE in `dist/ide/` |
| `npm test` | Run the test suite once |
| `npm run test:watch` | Re-run tests as files change |
| `npm run typecheck` | Check the TypeScript source |

## Project layout

| Path | Contents |
| --- | --- |
| `src/lexer/` and `src/parser/` | Tokenization, grammar, and AST |
| `src/semantic/` | Symbol tables, scopes, and static checks |
| `src/compile.ts` and `src/ir/` | Compilation pipeline, TAC generation, optimization, and formatting |
| `src/runtime/` and `src/debug/` | TAC interpreter, runtime diagnostics, source-level stepping, and watches |
| `src/cli/` and `src/ide/` | Command-line tools and browser IDE |
| `samples/` and `tests/` | Example programs and automated tests |
