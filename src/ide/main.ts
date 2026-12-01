/// <reference lib="dom" />
/// <reference types="vite/client" />

import debugSample from "../../samples/final/debug.sin?raw";
import arrayBoundsSample from "../../samples/final/runtime-errors/array-bounds.sin?raw";
import divisionSample from "../../samples/final/runtime-errors/division-by-zero.sin?raw";
import invalidInputSample from "../../samples/final/runtime-errors/invalid-input.sin?raw";
import scoreSample from "../../samples/demo/score-report.sin?raw";
import lexicalSample from "../../samples/05-errors.sin?raw";
import syntaxSample from "../../samples/parser/07-syntax-errors.sin?raw";
import semanticSample from "../../samples/demo/semantic-errors.sin?raw";
import argumentSample from "../../samples/demo/argument-errors.sin?raw";
import efficiencySample from "../../samples/optimization/02-constant-propagation.sin?raw";
import { compileSource, type CompileDiagnostic } from "../compile.js";
import { formatTacProgram } from "../ir/TacFormatter.js";
import type { TacProgram } from "../ir/Tac.js";
import { Debugger } from "../debug/Debugger.js";
import { Interpreter, type ExecutionPoint } from "../runtime/Interpreter.js";
import { complete, indentSnippet, inspectSource, sourceOffset, templates, type TemplateName } from "./languageService.js";
import { formatIdeDiagnostic, ideLocales, type GuideName, type IdeLanguage, type Label } from "./locale.js";
import { planTemplate } from "./templateInsertion.js";

const editor = document.querySelector<HTMLTextAreaElement>("#source")!;
const paint = document.querySelector<HTMLPreElement>("#paint")!;
const gutter = document.querySelector<HTMLPreElement>("#gutter")!;
const menu = document.querySelector<HTMLDivElement>("#completions")!;
const template = document.querySelector<HTMLSelectElement>("#template")!;
const status = document.querySelector<HTMLParagraphElement>("#status")!;
const input = document.querySelector<HTMLTextAreaElement>("#stdin")!;
const output = document.querySelector<HTMLPreElement>("#output")!;
const watchName = document.querySelector<HTMLInputElement>("#watch-name")!;
const watchList = document.querySelector<HTMLUListElement>("#watches")!;
const openFile = document.querySelector<HTMLInputElement>("#open-file")!;
const languagePicker = document.querySelector<HTMLSelectElement>("#ui-language")!;
const filename = document.querySelector<HTMLHeadingElement>("#filename")!;
const programPicker = document.querySelector<HTMLSelectElement>("#program-picker")!;
const programGuide = document.querySelector<HTMLDivElement>("#program-guide")!;
const programTitle = document.querySelector<HTMLHeadingElement>("#program-title")!;
const programDescription = document.querySelector<HTMLParagraphElement>("#program-description")!;
const programResult = document.querySelector<HTMLElement>("#program-result")!;
const run = document.querySelector<HTMLButtonElement>("#run")!;
const debug = document.querySelector<HTMLButtonElement>("#debug")!;

const viewIrButton =
  document.querySelector<HTMLButtonElement>("#view-ir")!;

const irPanel =
  document.querySelector<HTMLElement>("#ir-panel")!;

const irClose =
  document.querySelector<HTMLButtonElement>("#ir-close")!;

const irDescription =
  document.querySelector<HTMLElement>("#ir-description")!;

const irSummary =
  document.querySelector<HTMLElement>("#ir-summary")!;

const originalIr =
  document.querySelector<HTMLPreElement>("#original-ir")!;

const optimizedIr =
  document.querySelector<HTMLPreElement>("#optimized-ir")!;

const originalIrCount =
  document.querySelector<HTMLElement>("#original-ir-count")!;

const optimizedIrCount =
  document.querySelector<HTMLElement>("#optimized-ir-count")!;

const debugControls = document.querySelector<HTMLDivElement>("#debug-controls")!;
const stop = document.querySelector<HTMLButtonElement>("#stop")!;
const step = document.querySelector<HTMLButtonElement>("#step")!;
const next = document.querySelector<HTMLButtonElement>("#next")!;
const resume = document.querySelector<HTMLButtonElement>("#resume")!;

interface WorkspaceProgram {
  name: string;
  source: string;
  input: string;
  guide?: { name: GuideName; expected: string };
}

type IdeStatus =
  | { kind: "ready" | "finished" | "runtimeFailed" | "sourceFailed" | "debugStopped" | "mainExists" | "incompleteMain" }
  | { kind: "paused"; line: number; functionName: string }
  | { kind: "openFailed"; file: string };

const demoPrograms = [
  {
    name: "debug.sin",
    source: debugSample,
    input: "",
    guide: { name: "debug", expected: "12" },
  },
  {
    name: "division-by-zero.sin",
    source: divisionSample,
    input: "",
    guide: { name: "division", expected: "RUN_DIVISION_BY_ZERO" },
  },
  {
    name: "array-bounds.sin",
    source: arrayBoundsSample,
    input: "",
    guide: { name: "bounds", expected: "RUN_ARRAY_BOUNDS" },
  },
  {
    name: "invalid-input.sin",
    source: invalidInputSample,
    input: "abc",
    guide: { name: "input", expected: "RUN_INVALID_INPUT" },
  },
  {
    name: "score-report.sin",
    source: scoreSample,
    input: "Ana\n13",
    guide: { name: "score", expected: "Total and passing scores: 48 2" },
  },
  {
    name: "05-errors.sin",
    source: lexicalSample,
    input: "",
    guide: { name: "lexical", expected: "UNKNOWN_SYMBOL" },
  },
  {
    name: "07-syntax-errors.sin",
    source: syntaxSample,
    input: "",
    guide: { name: "syntax", expected: "PARSE_ERROR" },
  },
  {
    name: "semantic-errors.sin",
    source: semanticSample,
    input: "",
    guide: { name: "semantic", expected: "DUPLICATE_DECLARATION" },
  },
  {
    name: "argument-errors.sin",
    source: argumentSample,
    input: "1",
    guide: { name: "arguments", expected: "RUN_TYPE_MISMATCH" },
  },
  {
    name: "02-constant-propagation.sin",
    source: efficiencySample,
    input: "",
    guide: { name: "efficiency", expected: "15" },
  },
] satisfies WorkspaceProgram[];
const programs: WorkspaceProgram[] = [...demoPrograms];

let currentProgram: WorkspaceProgram | undefined;
let sourceInfo = inspectSource("");
let suggestions: ReturnType<typeof complete> | null = null;
let choice = 0;
let activeLine: { line: number; error: boolean } | null = null;
let session: { interpreter: Interpreter; debugger: Debugger } | null = null;
const watchNames = new Set<string>();
const diagnosticLines = new Map<HTMLButtonElement, CompileDiagnostic>();
const languagePreference = "sinultihan.ide.language";
let language: IdeLanguage = "ceb";
let locale = ideLocales.ceb;
let currentStatus: IdeStatus = { kind: "ready" };

// Read a saved language choice when browser storage is available.
function preferredLanguage(): IdeLanguage {
  try { return localStorage.getItem(languagePreference) === "en" ? "en" : "ceb"; }
  catch { return "ceb"; }
}

// Translate the controls and current readings without restarting execution.
function applyLanguage(selection: IdeLanguage): void {
  language = selection;
  locale = ideLocales[language];
  updateIrLanguage();
  document.documentElement.lang = language;
  languagePicker.value = language;
  for (const node of document.querySelectorAll<HTMLElement>("[data-copy], [data-copy-label], [data-copy-placeholder]")) {
    const { copy, copyLabel, copyPlaceholder } = node.dataset;
    if (copy) node.textContent = locale.labels[copy as Label];
    if (copyLabel) node.setAttribute("aria-label", locale.labels[copyLabel as Label]);
    if (copyPlaceholder) node.setAttribute("placeholder", locale.labels[copyPlaceholder as Label]);
  }

  const names = Object.keys(templates) as TemplateName[];
  const snippetOptions = document.createElement("optgroup");
  snippetOptions.label = locale.labels.codeTemplates;
  snippetOptions.append(...names.map(name => new Option(locale.templates[name], name)));
  const demoOptions = document.createElement("optgroup");
  demoOptions.label = locale.labels.demoSamples;
  demoOptions.append(...demoPrograms.map(program => new Option(locale.guides[program.guide.name].title, program.name)));
  template.replaceChildren(new Option(locale.labels.insertTemplate, ""), snippetOptions, demoOptions);
  for (const [index, item] of (suggestions?.items ?? []).entries()) {
    const label = menu.children[index]?.querySelector("small");
    if (label) label.textContent = locale.completionKinds[item.kind];
  }
  output.dataset.emptyMessage = locale.labels.emptyOutput;
  for (const [button, error] of diagnosticLines) renderDiagnostic(button, error);
  renderProgramGuide();
  renderWatches();
  renderStatus();
}

// Keep the syntax colors and line numbers aligned with the text area.
function syncScroll(): void {
  paint.scrollTop = editor.scrollTop;
  paint.scrollLeft = editor.scrollLeft;
  gutter.scrollTop = editor.scrollTop;
}

// Paint the lexer spans in order and mark the current source line.
function renderSource(): void {
  const lines = editor.value.split("\n");
  const code = document.createDocumentFragment();
  const numbers = document.createDocumentFragment();
  let spanIndex = 0;
  let offset = 0;
  for (const [index, line] of lines.entries()) {
    const lineNumber = index + 1;
    const number = document.createElement("span");
    number.textContent = String(lineNumber);
    const row = document.createElement("span");
    row.className = "source-line";
    if (lineNumber === activeLine?.line) {
      row.classList.add("active");
      number.classList.add("active");
      if (activeLine.error) {
        row.classList.add("error");
        number.classList.add("error");
      }
    }

    const end = offset + line.length;
    let cursor = offset;
    while (cursor < end) {
      const span = sourceInfo.spans[spanIndex];
      if (span === undefined || span.start >= end) {
        row.append(editor.value.slice(cursor, end));
        break;
      }
      if (span.end <= cursor) {
        spanIndex++;
        continue;
      }
      if (span.start > cursor) row.append(editor.value.slice(cursor, span.start));
      const token = document.createElement("span");
      token.className = `token-${span.category}`;
      cursor = Math.max(cursor, span.start);
      token.textContent = editor.value.slice(cursor, Math.min(span.end, end));
      row.append(token);
      cursor = Math.min(span.end, end);
    }
    offset = end + 1;
    code.append(row);
    numbers.append(number);
  }
  paint.replaceChildren(code);
  gutter.replaceChildren(numbers);
  syncScroll();
}

// Scroll the editor to the active line if it is outside the viewport.
function revealLine(): HTMLElement | null {
  const row = paint.querySelector<HTMLElement>(".active");
  if (!row) return null;
  if (row.offsetTop < editor.scrollTop || row.offsetTop + row.offsetHeight > editor.scrollTop + editor.clientHeight) {
    editor.scrollTop = row.offsetTop - editor.clientHeight / 3;
    syncScroll();
  }
  return row;
}

// Scroll to the logged column using the rendered source text.
function revealColumn(row: HTMLElement, offset: number): void {
  const textNodes = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
  let node = textNodes.nextNode();
  while (node instanceof Text && offset > node.length) {
    offset -= node.length;
    node = textNodes.nextNode();
  }
  if (node instanceof Text) {
    const caret = document.createRange();
    caret.setStart(node, offset);
    caret.collapse(true);
    const left = caret.getBoundingClientRect().left - editor.getBoundingClientRect().left;
    if (left < 12 || left > editor.clientWidth - 12) editor.scrollLeft += left - editor.clientWidth / 3;
  } else {
    editor.scrollLeft = 0;
  }
  syncScroll();
}

// Store the execution state so it can be shown in either language.
function setStatus(state: IdeStatus): void {
  currentStatus = state;
  renderStatus();
}

// Show the localized status and its matching color.
function renderStatus(): void {
  if (currentStatus.kind === "paused") {
    const { line, functionName } = currentStatus;
    const location = functionName === "<globals>" ? locale.labels.globalInit : `${functionName}()`;
    status.textContent = locale.paused(line, location);
    status.className = "status paused";
  } else if (currentStatus.kind === "openFailed") {
    status.textContent = locale.couldNotOpen(currentStatus.file);
    status.className = "status failed";
  } else {
    status.textContent = locale.labels[currentStatus.kind];
    status.className = currentStatus.kind === "runtimeFailed" || currentStatus.kind === "sourceFailed" ? "status failed" : "status";
  }
}

// Append program output as plain text.
function writeLine(line: string): void {
  output.append(`${line}\n`);
}

// Update the error text and navigation hint for the selected language.
function renderDiagnostic(button: HTMLButtonElement, error: CompileDiagnostic): void {
  button.textContent = `${formatIdeDiagnostic(error, language)}\n`;
  button.title = locale.jumpToError(error.position.line, error.position.column);
}

// Move focus and the caret to the location reported by this error.
function jumpToDiagnostic({ position }: CompileDiagnostic): void {
  closeCompletions();
  activeLine = { line: position.line, error: true };
  renderSource();
  const offset = sourceOffset(editor.value, position);
  editor.focus({ preventScroll: true });
  editor.setSelectionRange(offset, offset);
  const row = revealLine();
  const lineStart = offset === 0 ? 0 : editor.value.lastIndexOf("\n", offset - 1) + 1;
  if (row) revealColumn(row, offset - lineStart);
  editor.scrollIntoView({ block: "nearest" });
}

// Add a keyboard-accessible error in the console.
function report(error: CompileDiagnostic): void {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "diagnostic";
  renderDiagnostic(button, error);
  button.addEventListener("click", () => jumpToDiagnostic(error));
  diagnosticLines.set(button, error);
  output.append(button);
}

// Clear output and discard the stored error messages.
function clearOutput(): void {
  output.replaceChildren();
  diagnosticLines.clear();
}

// Render current readings and let the user remove each watched name.
function renderWatches(): void {
  const readings = new Map(session?.debugger.readWatches().map(watch => [watch.name, watch.reading]));
  const items = document.createDocumentFragment();
  for (const name of watchNames) {
    const reading = readings.get(name);
    const row = document.createElement("li");
    const value = document.createElement("code");
    value.textContent = reading ? `${name} = ${reading.value}` : name;
    const scope = document.createElement("small");
    scope.textContent = locale.labels[reading?.scope ?? "outOfScope"];
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = locale.labels.remove;
    remove.setAttribute("aria-label", locale.removeWatch(name));
    remove.addEventListener("click", () => {
      watchNames.delete(name);
      session?.debugger.unwatch(name);
      renderWatches();
      watchName.focus();
    });
    row.append(value, scope, remove);
    items.append(row);
  }
  watchList.replaceChildren(items);
}

// Show a pause, completion, or runtime failure after a debugger action.
function showExecution(point: ExecutionPoint | null, idle = false): void {
  const diagnostic = session?.interpreter.diagnostic;
  const paused = point !== null;
  activeLine = point ? { line: point.position.line, error: false }
    : diagnostic ? { line: diagnostic.position.line, error: true } : null;
  const traceControlFocused = debugControls.contains(document.activeElement);
  debugControls.hidden = !paused;
  for (const control of [step, next, resume, stop]) control.disabled = !paused;
  if (!paused && traceControlFocused) debug.focus();
  editor.readOnly = paused;
  template.disabled = paused;
  document.querySelector<HTMLButtonElement>("#suggest")!.disabled = paused;
  if (diagnostic) {
    report(diagnostic);
    setStatus({ kind: "runtimeFailed" });
  } else if (point) {
    setStatus({ kind: "paused", line: point.position.line, functionName: point.functionName });
  } else {
    setStatus({ kind: idle ? "ready" : "finished" });
  }
  renderSource();
  revealLine();
  renderWatches();
  output.scrollTop = output.scrollHeight;
}

// Reset execution and remove error locations tied to the previous source.
function resetExecution(): void {
  session = null;
  for (const button of diagnosticLines.keys()) button.remove();
  diagnosticLines.clear();
  showExecution(null, true);
}

// Compile the editor contents and start a fresh run or debug session.

/**
 * IR Viewer
 *
 * Compares the original and optimized TAC.
 * Does not affect normal Run or Debug execution.
 */

function countTacInstructions(program: TacProgram): number {
  let count =
    program.startup.instructions.length +
    program.entry.instructions.length;

  for (const func of program.functions.values()) {
    count += func.instructions.length;
  }

  return count;
}

function updateIrLanguage(): void {
  const isEnglish = language === "en";

  viewIrButton.textContent = isEnglish
    ? "View IR"
    : "Tan-awa ang IR";

  irDescription.textContent = isEnglish
    ? "Compare TAC before and after optimization."
    : "Itandi ang TAC sa dili pa ug human sa optimization.";

  irClose.setAttribute(
    "aria-label",
    isEnglish ? "Close IR viewer" : "Isira ang IR viewer"
  );
}

function closeIrViewer(): void {
  irPanel.hidden = true;
  viewIrButton.setAttribute("aria-expanded", "false");
}

function showIrViewer(): void {
  closeCompletions();

  // Compile without optimization.
  const originalResult = compileSource(editor.value, {
    optimize: false,
  });

  // Compile with all three optimization passes.
  const optimizedResult = compileSource(editor.value, {
    optimize: true,
  });

  irPanel.hidden = false;
  viewIrButton.setAttribute("aria-expanded", "true");

  if (
    originalResult.program === null ||
    optimizedResult.program === null
  ) {
    const diagnostics = originalResult.diagnostics.length > 0
      ? originalResult.diagnostics
      : optimizedResult.diagnostics;

    const message = diagnostics
      .map(diagnostic => {
        const position = diagnostic.position;
        const text =
          language === "ceb"
            ? diagnostic.binisayaMessage ?? diagnostic.message
            : diagnostic.message;

        return `Line ${position.line}, column ${position.column}: ${text}`;
      })
      .join("\n");

    irSummary.textContent =
      language === "en"
        ? "Unable to generate IR. Fix the source errors first."
        : "Dili mahimo ang IR. Ayuha una ang mga sayop sa code.";

    originalIr.textContent = message;
    optimizedIr.textContent = message;

    originalIrCount.textContent = "";
    optimizedIrCount.textContent = "";
    return;
  }

  const before = originalResult.program;
  const after = optimizedResult.program;

  // Format both programs into readable TAC text.
  originalIr.textContent = formatTacProgram(before);
  optimizedIr.textContent = formatTacProgram(after);

  const originalCount = countTacInstructions(before);
  const optimizedCount = countTacInstructions(after);

  const removed = originalCount - optimizedCount;

  originalIrCount.textContent = `${originalCount} instructions`;
  optimizedIrCount.textContent = `${optimizedCount} instructions`;

  irSummary.textContent =
    language === "en"
      ? `Original: ${originalCount} | Optimized: ${optimizedCount} | Removed: ${removed}`
      : `Original: ${originalCount} | Optimized: ${optimizedCount} | Natangtang: ${removed}`;
}

function startExecution(trace: boolean): void {
  closeCompletions();
  resetExecution();
  clearOutput();
  const { program, diagnostics } = compileSource(editor.value);
  if (program === null) {
    for (const diagnostic of diagnostics) report(diagnostic);
    const first = diagnostics[0];
    if (first) activeLine = { line: first.position.line, error: true };
    setStatus({ kind: "sourceFailed" });
    renderSource();
    revealLine();
    return;
  }
  const inputs = input.value.length === 0 ? [] : input.value.split("\n");
  if (input.value.endsWith("\n")) inputs.pop();
  let inputIndex = 0;
  const interpreter = new Interpreter(program, { read: () => inputs[inputIndex++], write: writeLine }, 100_000);
  const tools = new Debugger(interpreter);
  session = { interpreter, debugger: tools };
  for (const name of watchNames) tools.watch(name);
  if (trace) showExecution(tools.start());
  else {
    tools.resume();
    showExecution(null);
  }
}

// Hide suggestions and release their saved insertion range.
function closeCompletions(): void {
  suggestions = null;
  menu.hidden = true;
}

// Move the selection and keep the chosen suggestion visible.
function selectCompletion(index: number): void {
  choice = index;
  for (const [position, button] of Array.from(menu.children).entries()) {
    button.classList.toggle("selected", position === choice);
    button.setAttribute("aria-pressed", String(position === choice));
  }
  menu.children[choice]?.scrollIntoView({ block: "nearest" });
}

// Replace a word or selection and refresh the source colors.
function insert(text: string, start: number, end: number, caret?: number): void {
  editor.setRangeText(text, start, end, "end");
  if (caret !== undefined) editor.setSelectionRange(start + caret, start + caret);
  sourceInfo = inspectSource(editor.value);
  closeCompletions();
  resetExecution();
  editor.focus();
}

// Insert a selected completion in the saved word range.
function insertCompletion(index: number): void {
  const item = suggestions?.items[index];
  if (suggestions && item) {
    insert(indentSnippet(item.text, editor.value, suggestions.start), suggestions.start, suggestions.end, item.caret);
  }
}

// Insert a template at a valid source location or point to the existing main block.
function insertTemplate(name: TemplateName): void {
  const edit = planTemplate(editor.value, name, editor.selectionStart, editor.selectionEnd);
  if (edit.kind === "insert") {
    insert(edit.text, edit.start, edit.end);
  } else {
    editor.focus();
    editor.setSelectionRange(edit.cursor, edit.cursor);
    setStatus({ kind: edit.kind });
  }
}

// Offer lexer keywords, constructs, and declared function names.
function showCompletions(): void {
  if (editor.readOnly) return;
  const result = complete(editor.value, editor.selectionStart, sourceInfo);
  if (result.items.length === 0) {
    closeCompletions();
    return;
  }
  suggestions = result;
  const buttons = result.items.map((item, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "completion";
    const kind = document.createElement("small");
    kind.textContent = locale.completionKinds[item.kind];
    button.append(item.label, kind);
    button.addEventListener("click", () => insertCompletion(index));
    return button;
  });
  menu.replaceChildren(...buttons);
  menu.hidden = false;
  selectCompletion(0);
}

// Handle suggestion shortcuts while keeping normal editor keys available.
function editorKeys(event: KeyboardEvent): void {
  if ((event.ctrlKey || event.metaKey) && event.code === "Space") {
    event.preventDefault();
    showCompletions();
    return;
  }
  if (!suggestions) return;
  if (event.key === "Escape") {
    closeCompletions();
  } else if (event.key === "Enter" || event.key === "Tab") {
    event.preventDefault();
    insertCompletion(choice);
  } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    event.preventDefault();
    const count = suggestions.items.length;
    selectCompletion((choice + count + (event.key === "ArrowUp" ? -1 : 1)) % count);
  } else if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
    closeCompletions();
  }
}

// Show the guide for the active sample in the selected language.
function renderProgramGuide(): void {
  const guide = currentProgram?.guide;
  programGuide.hidden = guide === undefined;
  if (guide) {
    const { title, description } = locale.guides[guide.name];
    programTitle.textContent = title;
    programDescription.textContent = description;
    programResult.textContent = guide.expected;
  }
}

// Keep drafts while switching programs and show the selected sample guide.
function switchProgram(program: WorkspaceProgram): void {
  if (program === currentProgram) return;
  if (currentProgram !== undefined) {
    currentProgram.source = editor.value;
    currentProgram.input = input.value;
  }
  currentProgram = program;
  programPicker.selectedIndex = programs.indexOf(program);
  editor.value = program.source;
  input.value = program.input;
  filename.textContent = program.name;
  renderProgramGuide();
  sourceInfo = inspectSource(editor.value);
  closeCompletions();
  clearOutput();
  resetExecution();
  editor.scrollTop = 0;
  editor.scrollLeft = 0;
  syncScroll();
}

// Open a source file chosen by the user.
async function loadFile(): Promise<void> {
  const file = openFile.files?.[0];
  if (!file) return;
  try {
    const program = { name: file.name, source: await file.text(), input: "" };
    programs.push(program);
    programPicker.add(new Option(program.name));
    switchProgram(program);
  } catch {
    setStatus({ kind: "openFailed", file: file.name });
  } finally {
    openFile.value = "";
  }
}

// Save the current editor contents as a source file download.
function download(): void {
  const url = URL.createObjectURL(new Blob([editor.value], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.textContent || "program.sin";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

applyLanguage(preferredLanguage());
for (const program of programs) programPicker.add(new Option(program.name));
switchProgram(programs[0]!);

languagePicker.addEventListener("change", () => {
  applyLanguage(languagePicker.value === "en" ? "en" : "ceb");
  try { localStorage.setItem(languagePreference, language); }
  catch { /* The language can still be changed for this visit. */ }
});
programPicker.addEventListener("change", () => {
  const program = programs[programPicker.selectedIndex];
  if (program) switchProgram(program);
});
editor.addEventListener("scroll", syncScroll);
editor.addEventListener("keydown", editorKeys);
editor.addEventListener("click", closeCompletions);
editor.addEventListener("input", () => {
  sourceInfo = inspectSource(editor.value);
  resetExecution();
  if (suggestions) showCompletions();
});
template.addEventListener("change", () => {
  const selection = template.value;
  template.value = "";
  if (!selection) return;
  const demo = demoPrograms.find(program => program.name === selection);
  if (demo) switchProgram(demo);
  else insertTemplate(selection as TemplateName);
});
document.querySelector("#suggest")!.addEventListener("click", () => {
  editor.focus();
  showCompletions();
});
openFile.addEventListener("change", loadFile);
document.querySelector("#download")!.addEventListener("click", download);
document.querySelector("#watch-form")!.addEventListener("submit", event => {
  event.preventDefault();
  const name = watchName.value;
  if (!name) return;
  watchNames.add(name);
  session?.debugger.watch(name);
  watchName.value = "";
  watchName.focus();
  renderWatches();
});

run.addEventListener("click", () => startExecution(false));
debug.addEventListener("click", () => startExecution(true));

viewIrButton.addEventListener("click", () => {
  if (irPanel.hidden) {
    showIrViewer();
  } else {
    closeIrViewer();
  }
});

irClose.addEventListener("click", closeIrViewer);

// An IR comparison belongs to the source version
// that was compiled. Hide it when the source changes.
editor.addEventListener("input", closeIrViewer);

// Switching programs or importing a file invalidates
// the previously displayed IR.
programPicker.addEventListener("change", closeIrViewer);
openFile.addEventListener("change", closeIrViewer);

stop.addEventListener("click", () => {
  resetExecution();
  setStatus({ kind: "debugStopped" });
});
step.addEventListener("click", () => showExecution(session?.debugger.step("into") ?? null));
next.addEventListener("click", () => showExecution(session?.debugger.step("over") ?? null));
resume.addEventListener("click", () => {
  session?.debugger.resume();
  showExecution(null);
});
