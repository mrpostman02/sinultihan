# Sinultihan

Sinultihan is a Cebuano-oriented, statically typed programming language. The TypeScript implementation includes a command-line interpreter and a local browser IDE for editing, running, and debugging `.sin` files.

For language syntax and IDE controls, see the [Sinultihan User Manual](USER_MANUAL.md).

```text
source -> lexer -> parser -> semantic checks -> three-address code (TAC) -> interpreter
```

## Run the system

Use Node.js 22.12 or later on the 22.x LTS line, or a newer LTS release.

1. Open a terminal in the Sinultihan project folder, where `package.json` is located.
2. Install the project dependencies.

   ```sh
   npm install
   ```

3. Start the browser IDE. Leave this terminal open while using the IDE.

   ```sh
   npm run ide
   ```

4. Open [127.0.0.1:5173](http://127.0.0.1:5173/) in your browser.
5. Use **Ablihi ang file** (**Open file**) to load a `.sin` file. Use **Pili og program** (**Switch program**) to select an open program.
6. If your program uses `dawat`, enter one value per line in **Input**. Click **I-run** (**Run**) to execute the program and read the results in the **Console**.
7. To stop the IDE server, press **Ctrl+C** in the terminal where it is running.

## Run a file from the command line

1. Open a terminal in the project folder and install the dependencies if needed.
2. Run the interpreter with the path to your `.sin` file. Replace `path/to/program.sin` with the actual file path.

   ```sh
   npm run run -- "path/to/program.sin"
   ```

3. If the program uses `dawat`, type each input value and press Enter. Program output appears in the terminal.

## What the system does

- **Language support** covers declarations, constants, expressions, conditionals, loops, functions, arrays, type aliases, and records. Function arguments are passed by value unless their parameter uses `tudlo` to refer to mutable storage.
- **Browser editing** provides syntax highlighting, autocomplete for keywords and declared functions, and code templates. The language menu switches between Bisaya and English. **I-download** saves a copy of the current source.
- **Debugging** highlights the next executable line and shows watched variables and their scope in **Bantayi**. **Step into** follows a function call into its body. **Step over** executes the call and pauses on the next executable line in the caller.
- **Error reporting** includes a source line and column. Console errors in the IDE open the reported source location when clicked. The interpreter handles runtime failures such as division by zero, invalid array indexes, invalid input, and failed I/O.
- **Command-line inspection** exposes the lexer, parser, and semantic checks separately for examining source code before execution.

The parser uses handwritten recursive descent and builds an abstract syntax tree. The semantic analyzer performs a subset of the language's static checks. Storage types, function arguments, and return values also receive runtime checks.

## Other commands

Replace `<file.sin>` with the path to your source file.

| Command | Purpose |
| --- | --- |
| `npm run scan -- <file.sin>` | Show tokens, lexical errors, and scan statistics |
| `npm run scan -- <file.sin> --summary` | Show scan statistics and errors with the token table hidden |
| `npm run parse -- <file.sin> --ast` | Show syntax diagnostics and the abstract syntax tree |
| `npm run check -- <file.sin>` | Run the lexer, parser, and semantic checks |
| `npm run ide:build` | Build the browser IDE in `dist/ide/` |

## Verify the system

Run these commands from the project folder after installing the dependencies.

```sh
npm test
npm run typecheck
```

## Project layout

| Path | Contents |
| --- | --- |
| `src/lexer/` | Tokenization and lexical diagnostics |
| `src/parser/` | Grammar, abstract syntax tree, and parse diagnostics |
| `src/semantic/` | Scopes and static checks |
| `src/ir/` | Three-address code and source positions |
| `src/runtime/` | Interpreter, values, input, output, and runtime diagnostics |
| `src/debug/` | Watch values and source-level stepping |
| `src/ide/` | Browser editor and language tools |
| `src/cli/` | Scan, parse, check, and run commands |
| `tests/` | Unit and integration tests |
