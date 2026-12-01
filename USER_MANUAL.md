# Sinultihan User Manual

Sinultihan is a Cebuano-oriented programming language with a browser IDE and a command-line interpreter. Use the IDE to write, run, and debug `.sin` files. Use the command line to run files directly or inspect their tokens, syntax, and semantic diagnostics.

## Installation and setup

Use Node.js 22.12 or later on the 22.x LTS line, or a newer LTS release. Open a terminal in the project folder that contains `package.json`.

```sh
node --version
npm --version
npm install
```

## Run your first program

Create a plain text file named `hello.sin` in the project folder. Save it with the `.sin` extension and UTF-8 encoding. Type the following program into it.

```sinultihan
sugod() {
    teksto ngalan;
    ipakita("Unsa imong ngalan?");
    dawat(ngalan);
    ipakita("Maayong adlaw,", ngalan);
}
```

### Run in the browser IDE

1. Run `npm run ide` in the project folder. Leave that terminal open.
2. Open [127.0.0.1:5173](http://127.0.0.1:5173/) in your browser.
3. Click **Ablihi ang file** (**Open file**) and select `hello.sin`.
4. Type `Ana` in **Input** and click **I-run** (**Run**).
5. The **Console** shows `Unsa imong ngalan?` followed by `Maayong adlaw, Ana` on the next line.

Press **Ctrl+C** in the server terminal when you finish using the IDE.

### Run in a terminal

```sh
npm run run -- ./hello.sin
```

When the terminal displays the question, type `Ana` and press Enter. If your file is stored elsewhere, pass its path after `--`. Put quotes around paths containing spaces.

Each `dawat` call consumes one input line and converts it to the variable's declared type. In the IDE, enter the input lines in order before running. Enter whole numbers for `tibuok`, decimal numbers for `tipik`, and `tinuod` or `bakak` for `buleyano`. `ipakita` writes each call on its own line and separates multiple arguments with spaces.

## Edit and save in the IDE

- **Pili og program** (**Switch program**) switches among the open files and built-in programs. Each open program keeps its edits and input while you switch within the current browser session.
- **I-download** (**Download**) saves a copy of the current source. Download your edits before refreshing or closing the page.
- **Mga suggestion** (**Autocomplete**) shows matching keywords, language constructs, and declared functions. Type a prefix, press **Ctrl+Space**, and use the arrow keys to choose a suggestion. Press Enter or Tab to insert it.
- **I-insert ang template** (**Insert template**) adds a main block, function, conditional, loop, or record declaration. Function and record declarations go before `sugod()`. Statement templates go inside executable blocks.
- **Mga sample sa demo** (**Demo samples**) in the same picker opens a complete example as a separate program. Select **I-run** (**Run**) with the preset input or change it to try another case.

The editor colors tokens as you type. The header language menu switches the interface labels between Bisaya and English. Diagnostics are in Bisaya.

## Watch and trace a program

1. Select `debug.sin` in **Pili og program**. Add `base`, `ihap`, and `kantidad` under **Bantayi** (**Watch**).
2. Click **I-debug** (**Start debug**). The highlight marks the next executable line. Click **Step into** twice to reach the call on line 10. Watch shows the global `base` as `10` and the local `ihap` as `2`.
3. Click **Step into** to see the call enter `dugang()`. The editor highlights line 4 and shows `kantidad = 2` in the function's local scope. The caller's `ihap` is out of scope while the function runs.
4. To see **Step over**, restart debugging, move to line 10 again, and click **Step over**. The call finishes and the editor pauses on line 11 with `ihap = 12`.
5. Click **Padayon** (**Continue**) to finish, or **Hunong** (**Stop**) to end the session. Use **Tangtanga** (**Remove**) beside a variable to remove it from Watch.

## Write Sinultihan code

### Program structure and declarations

Put global variables, constants, functions, and user-defined types before the `sugod()` block. Global initializers run in source order before `sugod()`. Use braces for blocks and semicolons after declarations, assignments, function calls used as statements, and input or output statements. Keywords and identifiers are case-sensitive.

Declare a variable with its type followed by its name, such as `tibuok ihap = 0;`. Add `kanunay` to declare a global constant, such as `kanunay tibuok limit = 3;`.

| Type | Value | Literal |
| --- | --- | --- |
| `tibuok` | Whole number | `42` |
| `tipik` | Decimal number | `3.5` |
| `teksto` | Text in double quotes | `"Ana"` |
| `letra` | A character in single quotes | `'A'` |
| `buleyano` | A Boolean value | `tinuod` or `bakak` |

### Conditions and loops

Use `kung` for a condition, `apan kung` for another condition, and `kundili` for the final else branch. The condition inside parentheses must evaluate to a `buleyano` value.

```sinultihan
kanunay tibuok limit = 3;

sugod() {
    alang tibuok i gikan 1 hangtod limit {
        kung (i == limit) {
            ipakita("Human na", i);
        } kundili {
            ipakita(i);
        }
    }
}
```

This program prints `1`, `2`, and `Human na 3` on separate lines. `alang` runs from its first value through its last value, increasing the counter by one. `samtang (condition) { ... }` checks its condition before each pass. `balik { ... } hangtod (condition);` runs its body first and repeats until the condition is true.

### Functions and user defined types

Declare a function with `buhat`, its return type, its name, and its typed parameters. A function that returns a value uses `ibalik value;`. A function with return type `walay` can finish at the closing brace or use `ibalik;` to return early.

Arguments are copied into function parameters by default. Put `tudlo` before a parameter type to pass a reference to mutable storage. A `tudlo` argument can be a variable, array element, or record field, so changes through the parameter affect that value in the caller.

```sinultihan
matang Ihap = tibuok;
matang Estudyante = talaan {
    teksto ngalan;
    Ihap puntos;
};

buhat walay dugangi(tudlo Ihap puntos) {
    puntos = puntos + 1;
}

sugod() {
    Ihap[] mgaPuntos = [10, 20, 30];
    Estudyante estudyante;
    estudyante.ngalan = "Ana";
    estudyante.puntos = mgaPuntos[0];
    dugangi(estudyante.puntos);
    ipakita(estudyante.ngalan, estudyante.puntos);
}
```

This program prints `Ana 11`. `Ihap` is an alias for `tibuok`. `talaan` defines the fields of a record, accessed with `.`. An array type uses `[]`, and the first element is at index `0`.

### Operators and precedence

Parentheses group subexpressions first. Without parentheses, the following groups bind from highest to lowest precedence.

| Operators | Purpose |
| --- | --- |
| `-` before a value, `dili` | Negation and logical NOT |
| `*`, `/`, `%` | Multiplication, division, and remainder |
| `+`, `-` | Addition and subtraction. `+` also joins two `teksto` values. |
| `<`, `<=`, `>`, `>=` | Numeric comparisons |
| `==`, `!=` | Equality and inequality |
| `ug` | Logical AND |
| `o` | Logical OR |

Integer division truncates toward zero. Arithmetic with a `tipik` operand produces a `tipik` result. Use `tibuok(value)` to explicitly convert a decimal number to a whole number. `ug` and `o` skip the right operand when the left operand already determines the answer.

## Read and fix errors

The IDE reports errors in the **Console**. Click a diagnostic, or Tab to it and press Enter, to jump to the reported line and column. The command-line interpreter prints Bisaya diagnostics with the file name, line, column, and error code.

| Category | What to check |
| --- | --- |
| Lexical | Check the spelling, quotes, or symbols at the reported position. |
| Syntax | Check the statement structure and punctuation. |
| Semantic | Check declarations, types, and assignments to constants. The semantic analyzer covers a subset of static checks. |
| Runtime | Check values, indexes, and inputs used by the running program. Storage types, function arguments, and return values also receive runtime checks. |

| Runtime code | What to do |
| --- | --- |
| `RUN_DIVISION_BY_ZERO` | Use a nonzero divisor for `/` or `%`. |
| `RUN_ARRAY_BOUNDS` | Check that the index is a whole number between `0` and the last index. |
| `RUN_INVALID_INPUT` | Supply an input line that matches the type declared for the `dawat` target. |
| `RUN_EXECUTION_LIMIT` | Check loop conditions and recursive calls. The browser IDE limits a run to 100,000 TAC instructions. |

After correcting an error, start a fresh run with **I-run**. If the terminal says port `5173` is in use and the IDE is already open at that address, use the running server or stop it with **Ctrl+C** before starting another.

## Command line reference

Run the commands from the project folder. Replace `hello.sin` with the source file you want to use.

| Command | Purpose |
| --- | --- |
| `npm run run -- hello.sin` | Compile and execute a program |
| `npm run scan -- hello.sin` | List tokens, positions, and lexical diagnostics |
| `npm run scan -- hello.sin --summary` | Show the scan report with the token table hidden in the terminal |
| `npm run scan -- hello.sin --out output/scan.txt` | Save the full scan report |
| `npm run parse -- hello.sin --ast` | Show the parse diagnostics and abstract syntax tree |
| `npm run parse -- hello.sin --ast --out output/parse.txt` | Save the parser report and tree |
| `npm run check -- hello.sin` | Run the lexer, parser, and semantic checks |
| `npm run ide:build` | Build the browser IDE in `dist/ide/` |
| `npm test` | Run the project's tests |
| `npm run typecheck` | Check the TypeScript source |
