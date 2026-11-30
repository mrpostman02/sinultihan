# Sinultihan — Intermediate Representation Optimization

## 1. Overview

The Sinultihan interpreter includes an optional optimization stage that improves its Three-Address Code (TAC) Intermediate Representation before execution.

The optimizer implements three techniques:

1. **Constant Folding**
2. **Constant Propagation**
3. **Dead-Code Elimination**

The original and optimized TAC are viewable through the Sinultihan IDE's IR Optimization Viewer.

Optimization is optional to preserve compatibility with existing interpreter and debugger functionality.

## 2. Optimization Pipeline

The Sinultihan processing pipeline follows:

**Source Code → Lexical Analysis → Parsing → Semantic Analysis → TAC Generation → Optional TAC Optimization → Interpretation**

The optimizer applies the following passes in sequence:

**Constant Propagation → Constant Folding → Dead-Code Elimination**

For eligible programs, global constant propagation is performed conservatively before the existing function-level optimization passes.

## 3. Optimization Techniques

### 3.1 Constant Folding

Constant Folding evaluates arithmetic expressions with known constant operands during optimization instead of evaluating those operations at runtime.

Example:

```text
Original TAC:
r1 = 5
r2 = 3
r3 = r1 + r2

Optimized TAC:
r3 = 8
```

The implementation uses Sinultihan's existing arithmetic semantics and retains operations that could raise runtime errors.

**Demonstration:** `01-constant-folding.sin`

- Original instructions: 9
- Optimized instructions: 5
- Console output: 11

### 3.2 Constant Propagation

Constant Propagation substitutes known constant values into eligible TAC instructions.

The optimizer supports selected local immutable declarations and simple numeric global constants. Global propagation is restricted to cases where the optimizer can conservatively establish that the substitution is safe.

**Demonstration:** `02-constant-propagation.sin`

```text
kanunay tibuok LIMIT = 10;

sugod() {
    ipakita(LIMIT + 5);
}
```

The optimizer substitutes the known constant value, allowing subsequent Constant Folding to calculate the final result.

- Original instructions: 11
- Optimized instructions: 9
- Console output: 15

### 3.3 Dead-Code Elimination

Dead-Code Elimination removes unused numeric literal instructions after analyzing register usage.

The implementation uses backward liveness analysis with control-flow successors. When instructions are removed, jump targets are remapped to preserve control-flow addresses.

The implementation conservatively retains operations with potential side effects or runtime errors.

**Demonstration:** `03-dead-code-elimination.sin`

- Original instructions: 9
- Optimized instructions: 5
- Console output: 17

In this demonstration, Constant Folding first simplifies the arithmetic expression, and Dead-Code Elimination subsequently removes unused intermediate literals.

## 4. IDE Integration

The Sinultihan IDE includes an **IR Optimization Viewer** that displays:

- Original TAC before optimization
- Optimized TAC after optimization
- Instruction counts
- Number of instructions removed
- Source line references

The viewer uses the existing compilation pipeline and a TAC formatter.

The standard Run and Debug controls continue using unoptimized TAC by default. Optimized TAC execution is available through the compiler's optional optimization setting.

## 5. Testing and Validation

The implementation was validated using Vitest and TypeScript type checking.

**Latest verified results:**

| Validation | Result |
|---|---|
| TypeScript typecheck | PASS |
| Constant Folding | 7 tests passed |
| Constant Propagation | 6 tests passed |
| Dead-Code Elimination | 8 tests passed |
| Combined optimizer pipeline | 3 tests passed |
| Runtime equivalence and safety | 11 tests passed |
| Compiler integration and global propagation | 10 tests passed |
| TAC formatter | 7 tests passed |
| Full project regression suite | 366/366 tests passed |
| Test files | 28/28 passed |

Runtime-equivalence testing covered selected arithmetic expressions, conditions, loops, variable shadowing, function calls, recursion, division-by-zero diagnostics, and short-circuit evaluation.

The debugger was also manually checked after IDE integration.

## 6. Safety and Limitations

The optimizer prioritizes preserving observable program behavior.

Current limitations include:

- Global constant propagation is restricted to simple numeric immutable globals and selected straight-line main-program cases.
- Propagation is conservatively disabled when potentially unsafe calls, writes, branches, or shadowing conditions are present.
- Dead-Code Elimination currently focuses on unused safe numeric literal instructions rather than arbitrary instructions.
- Optimized execution is optional and is not the default IDE Run mode.
- Passing tests establish correctness for tested cases, not a formal proof of correctness for all possible programs.

## 7. Conclusion

The Sinultihan interpreter now includes three IR optimization techniques, an optional optimized compilation path, and a viewable before-and-after TAC comparison in the IDE.

The implementation demonstrates that selected programs can execute with fewer TAC instructions while preserving the tested outputs and runtime diagnostics.