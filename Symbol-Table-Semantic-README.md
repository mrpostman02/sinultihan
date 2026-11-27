# Sinultihan Semantic Analysis — Handoff for Eddie

**Status:** Initial, bounded Symbol Table + Semantic Analyzer + semantic-checking CLI. **Not full semantic-rubric coverage.**

**Project:** CSC617M / Sinultihan · **Source branch:** `symbol-table-semantic` · **Last observed HEAD:** `8746ab3` (November 27, 2026). Check Git for the current commit after the documentation changes are pushed.

## Purpose and pipeline

The module receives the **`Program` AST produced by the existing lexer/parser**, registers supported declarations in a Symbol Table, visits supported statements/expressions, and **collects semantic diagnostics**. It does not interpret code or generate TAC.

```text
.sin source  ->  scan(source)  ->  parse(tokens)  ->  Program AST
                                                  |
                                                  v
                                       new SemanticAnalyzer(ast)
                                                  |
                                                  v
                                             analyze()
                                                  |
                              +-------------------+------------------+
                              |                                      |
                        globalScope                            mainScope
                       (declarations)                     (main-body statements)
                              |                                      |
                              +--------- Scope methods --------------+
                                      declare / resolve
                                                  |
                                                  v
                                             diagnostics[]
```

**Important:** No diagnostics means **no errors detected by the implemented checks**, not a proof that the source program is semantically valid under the entire language specification.

## Files in this contribution

| File | Responsibility |
| --- | --- |
| `src/semantic/Scope.ts` | `SymbolInfo`, same-scope declaration registration, local and parent-scope lookup |
| `src/semantic/SemanticAnalyzer.ts` | AST traversal and current semantic checks; accumulates diagnostics |
| `src/cli/check.ts` | Independent source-file checker: Lexer -> Parser -> Semantic Analyzer |
| `tests/semantic/scope.test.ts` | Symbol Table unit tests |
| `tests/semantic/analyzer.test.ts` | Semantic tests using the actual Lexer and Parser |
| `tests/semantic/long-programs.test.ts` | Larger valid/invalid source-program tests |
| `tests/cli/check.test.ts` | Checker CLI tests |
| `samples/semantic/long-valid.sin` | Valid 50-line demonstration fixture |
| `samples/semantic/long-invalid.sin` | Invalid 80-line demonstration fixture with 23 expected diagnostics |
| `package.json` | Adds the `check` npm script |

## Public contracts

The Symbol Table stores metadata about **source-language declarations**, not runtime variable values.

```ts
interface SymbolInfo {
  name: string;
  type: TypeNode;
  mutable: boolean;
  declaredAt: Position;
}
```

- `new Scope(parent?)` — create one scope, optionally linked to an enclosing scope.
- `declare(symbol): boolean` — insert into **this scope only**; returns `false` on a same-scope duplicate and preserves the original entry.
- `lookupLocal(name): SymbolInfo | undefined` — search only the current scope.
- `resolve(name): SymbolInfo | undefined` — search the current scope, then enclosing parent scopes; nearest match wins.

The analyzer's last audited API was:

```ts
interface SemanticDiagnostic {
  code: string;
  message: string;
  position: Position;
}

class SemanticAnalyzer {
  readonly globalScope: Scope;
  readonly mainScope: Scope;
  readonly diagnostics: SemanticDiagnostic[];

  constructor(readonly program: Program);
  analyze(): void;
}
```

`analyze()` returns `void`; **read the public `diagnostics` array after invoking it**. Construct a fresh analyzer for each program and invoke `analyze()` once per instance. Re-running `analyze()` on an existing instance is not currently safe, because scope contents and diagnostics persist.

### How to call it

The existing `src/cli/check.ts` is the working integration example. At a conceptual call site:

```ts
const lexical = scan(source);
const parsed = parse(lexical.tokens);
// Only proceed if the lexer/parser succeeded and parsed.ast is non-null.
const analyzer = new SemanticAnalyzer(parsed.ast);
analyzer.analyze();
const diagnostics = analyzer.diagnostics;
```

A downstream TAC generator/interpreter must decide whether to proceed based on diagnostic results. **The existing `parse` CLI is not automatically changed to include semantic analysis.** No end-to-end interpreter integration was verified in this contribution.

## Supported semantic checks (bounded)

1. **Duplicate declarations:** global variables/constants, local variables, and directly visited blocks; diagnostic `DUPLICATE_DECLARATION`.
2. **Undeclared identifiers:** direct identifiers in print arguments and direct assignment targets; diagnostic `UNDECLARED_IDENTIFIER`.
3. **Constant reassignment:** direct assignment to a resolved global constant; diagnostic `CONSTANT_REASSIGNMENT`.
4. **Limited type mismatches:** one supported primitive assignment case, e.g. `tibuok` target assigned a `teksto` literal; diagnostic `TYPE_MISMATCH`. Compatible integer-literal assignments are accepted.
5. **Error accumulation:** multiple supported errors can be reported in one source file, with codes, messages, and line/column positions.

The analyzer visits `Program`, `MainFunction`, global `Declaration` / `ConstantDeclaration`, and main-body `Declaration`, `PrintStatement`, `BlockStatement`, and direct `AssignmentStatement` nodes. Its expression visitor currently resolves direct `Identifier` nodes; literal classification is used in the restricted assignment type check.

## Known gaps — important for handoff

**None of the five professor-specified semantic-error categories is yet proven complete across the whole language.** Four have tested subcases; **function parameter cardinality/ordinality is not implemented**.

- **Declaration initializers are not type-checked:** `tibuok starting_stock = "twelb";` may pass unchecked.
- **Type checking is narrow:** other primitive pairs, expression result types, array/record types, function returns, etc. are not validated.
- **Expression traversal is incomplete:** `BinaryExpression`, `UnaryExpression`, `FunctionCallExpression`, casts, arrays, field access, and other nested expressions are not generally visited.
- **Control-flow statements are skipped:** `IfStatement`, `WhileStatement`, `ForStatement`, and `RepeatUntilStatement` do not yet have handlers; errors inside their branches/bodies can be missed.
- **Function declarations/calls are not analyzed:** no signature table, argument count/order/type/mode checks, return checking, or recursive-call analysis.
- **Nested `BlockStatement` nodes currently reuse the current Scope.** This may lead to incorrect identifier visibility depending on the reviewed specification's block-scope and shadowing rules.
- **Input and return statements, type aliases, record types, arrays, and user-defined types** are not generally analyzed.
- **Analyzer state persists across repeated `analyze()` calls**, potentially creating spurious duplicate diagnostics.
- **Unsupported AST kinds can be silently skipped.** Do not interpret an empty diagnostic array as complete language validation.

Please reconcile scope, parameter-passing and type-conversion policy with `Sinultihan-reviewed.pdf` before generalizing rules.

## Running and testing

From the repository root:

```bash
npm install
npm run typecheck
npx vitest run tests/semantic/
npx vitest run tests/cli/check.test.ts
npm run check -- samples/semantic/long-valid.sin
npm run check -- samples/semantic/long-invalid.sin
npx vitest run
```

Observed from the November 27 sprint audit (re-run after final changes):

- Focused tests: **16/16 passed** (3 Scope, 9 analyzer, 2 long-program, 2 CLI).
- TypeScript typecheck: **passed**.
- Valid 50-line sample: **0 semantic diagnostics**, exit code `0`.
- Invalid 80-line sample: **23 expected semantic diagnostics**, exit code `1`.
- Last recorded entire repository run: **258/260 passed**, **2 parser tests failed**: `tests/parser/complete.test.ts` (`recovers and reports later errors after malformed blocks`) and `tests/parser/cli.test.ts` (`reports multiple syntax errors and fails`). The audit linked both to changed contents of `samples/parser/07-syntax-errors.sin` in the upstream snapshot; this conclusion is not a substitute for a fresh baseline comparison.
- A full-suite rerun **after** the CLI and long-program additions had **not** been recorded at the time of the audit. Do not claim the final suite is green without running it.

## Recommended next work (post-handoff)

1. Recursive expression traversal for all expression-bearing contexts.
2. Type compatibility and declaration-initializer validation.
3. Function signature registration and parameter cardinality/ordinality validation.
4. Control-flow traversal and specification-compliant nested/function scopes.
5. Composite types, improved diagnostics/recovery, repeated-call lifecycle, exhaustive tests, and interpreter integration.

## Notes for integration and review

- Keep existing Lexer/Parser interfaces intact unless explicitly coordinating changes with Eddie.
- Make semantic behavior **opt-in through the new `check` CLI** until a separate decision is made to integrate it with the interpreter pipeline.
- Avoid staging unrelated sample files, `experiment.sin`, or Windows `:Zone.Identifier` artifacts.
- This file documents the last audited behavior; update any statements made obsolete by later commits before merging.
