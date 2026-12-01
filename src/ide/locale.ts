import type { Completion, TemplateName } from "./languageService.js";
import type { CompileDiagnostic } from "../compile.js";

export type IdeLanguage = "ceb" | "en";
export type GuideName = "debug" | "division" | "bounds" | "input" | "score" | "lexical" | "syntax" | "semantic" | "arguments" | "efficiency";

const english = {
  language: "Interface language",
  openFile: "Open file",
  download: "Download",
  sidebar: "Programs and watches",
  program: "Program",
  switchProgram: "Switch program",
  expected: "Expected result",
  watch: "Watch",
  variable: "Variable name",
  add: "Add",
  watchHelp: "Add a variable to inspect it while paused.",
  sourceEditor: "Source editor",
  sourceCode: "Sinultihan source code",
  autocomplete: "Autocomplete",
  insertTemplate: "Insert template",
  codeTemplates: "Code templates",
  demoSamples: "Demo samples",
  codeSuggestions: "Code suggestions",
  shortcutHelp: "for suggestions",
  runControls: "Run controls",
  startDebug: "Start debug",
  run: "Run",
  traceControls: "Trace controls",
  stepInto: "Step into",
  stepOver: "Step over",
  resume: "Continue",
  stop: "Stop",
  console: "Console",
  input: "Input",
  inputHelp: "One value per line",
  output: "Output",
  emptyOutput: "No output yet",
  ready: "Ready",
  finished: "Program finished",
  runtimeFailed: "Execution failed",
  sourceFailed: "Check the source errors",
  debugStopped: "Debugging stopped",
  mainExists: "A sugod() block is already in this file",
  incompleteMain: "Finish the sugod() block before inserting a statement",
  remove: "Remove",
  local: "Local",
  global: "Global",
  outOfScope: "Out of scope",
  globalInit: "global initialization",
};

export type Label = keyof typeof english;

const binisaya: Record<Label, string> = {
  language: "Language sa IDE",
  openFile: "Ablihi ang file",
  download: "I-download",
  sidebar: "Mga program ug variable nga bantayan",
  program: "Programa",
  switchProgram: "Pili og program",
  expected: "Dapat nga resulta",
  watch: "Bantayi",
  variable: "Ngalan sa variable",
  add: "I-add",
  watchHelp: "I-add ang variable para makita ang value kung naka-pause.",
  sourceEditor: "Code editor",
  sourceCode: "Code sa Sinultihan",
  autocomplete: "Mga suggestion",
  insertTemplate: "I-insert ang template",
  codeTemplates: "Mga template sa code",
  demoSamples: "Mga sample sa demo",
  codeSuggestions: "Mga suggestion sa code",
  shortcutHelp: "para sa suggestions",
  runControls: "Run controls",
  startDebug: "I-debug",
  run: "I-run",
  traceControls: "Debug controls",
  stepInto: "Step into",
  stepOver: "Step over",
  resume: "Padayon",
  stop: "Hunong",
  console: "Console",
  input: "Input",
  inputHelp: "Usa ka value kada line",
  output: "Resulta",
  emptyOutput: "Wala pay resulta",
  ready: "Ready na",
  finished: "Human na ang program",
  runtimeFailed: "Nihunong ang program kay naay error",
  sourceFailed: "Naay sayop sa code",
  debugStopped: "Gi-stop ang debug",
  mainExists: "Naa nay sugod() diri sa file",
  incompleteMain: "I-complete una ang sugod() block",
  remove: "Tangtanga",
  local: "Local",
  global: "Global",
  outOfScope: "Wala sa scope",
  globalInit: "pag-set up sa global variables",
};

interface Locale {
  labels: Record<Label, string>;
  templates: Record<TemplateName, string>;
  completionKinds: Record<Completion["kind"], string>;
  guides: Record<GuideName, { title: string; description: string }>;
  paused(line: number, location: string): string;
  couldNotOpen(name: string): string;
  removeWatch(name: string): string;
  jumpToError(line: number, column: number): string;
}

export const ideLocales: Record<IdeLanguage, Locale> = {
  ceb: {
    labels: binisaya,
    templates: {
      "Main program": "Main program (sugod)",
      "Function": "Function",
      "If / else": "Kung / kundili",
      "While loop": "While (samtang)",
      "For loop": "For (alang)",
      "Repeat until": "Repeat (balik)",
      "Record": "Record (talaan)",
    },
    completionKinds: { Keyword: "Keyword", Construct: "Code pattern", Function: "Function" },
    guides: {
      debug: {
        title: "Bantayi ang value",
        description: "I-add ang ihap sa Bantayi, dayon i-debug. Gamita ang Step over sa dugang() para makita nga mahimong 12 ang ihap.",
      },
      division: {
        title: "Gi-divide sa zero",
        description: "I-run ang sample para makita kung asa mohunong ang program.",
      },
      bounds: {
        title: "Sayop nga array index",
        description: "I-run ang sample. Dayon ilisi ang index og 1 ug i-run balik.",
      },
      input: {
        title: "Sayop nga input",
        description: "I-run gamit ang abc. Dayon ilisi og 21 ug i-run balik.",
      },
      score: {
        title: "Report sa mga puntos",
        description: "I-run gamit ang Ana ug 13. Ilisi ang 13 og 14 ug i-run balik para makapasar ang tanang puntos.",
      },
      lexical: {
        title: "Sayop nga mga token",
        description: "I-run para makita ang sayop nga mga literal ug ang simbolong @. I-click ang mensahe para moadto sa linya.",
      },
      syntax: {
        title: "Mga sayop sa syntax",
        description: "I-run para makita ang tulo ka sayop sa usa ka parse.",
      },
      semantic: {
        title: "Mga sayop sa semantics",
        description: "I-run para makita ang upat ka sayop sa declaration ug assignment.",
      },
      arguments: {
        title: "Mga argument sa function",
        description: "I-run gamit ang 1 para sa sayop nga ihap, 2 para sa sayop nga han-ay, ug 0 para sa sakto nga tawag.",
      },
      efficiency: {
        title: "Optimization sa IR",
        description: "Pilia ang Tan-awa ang IR para ikumpara ang 11 ka instruction sa 9. I-run para makita ang 15.",
      },
    },
    // Show where execution is paused.
    paused: (line, location) => `Naka-pause sa line ${line} sa ${location}`,
    // Name the file that the editor could not read.
    couldNotOpen: name => `Dili maablihan ang ${name}`,
    // Name the variable that this control removes.
    removeWatch: name => `Tangtanga ang ${name} sa Bantayi`,
    // Explain what selecting this error does.
    jumpToError: (line, column) => `Adto sa line ${line}, column ${column}`,
  },
  en: {
    labels: english,
    templates: {
      "Main program": "Main program",
      "Function": "Function",
      "If / else": "If / else",
      "While loop": "While loop",
      "For loop": "For loop",
      "Repeat until": "Repeat until",
      "Record": "Record",
    },
    completionKinds: { Keyword: "Keyword", Construct: "Construct", Function: "Function" },
    guides: {
      debug: {
        title: "Watch and trace",
        description: "Add ihap to Watch and start debugging. Step over the call to dugang() to see ihap change from 2 to 12.",
      },
      division: {
        title: "Division by zero",
        description: "Run the program to see where division by zero stops execution.",
      },
      bounds: {
        title: "Array bounds",
        description: "Run the two-element array example. Then change the index to 1 and run it again.",
      },
      input: {
        title: "Invalid input",
        description: "Run with abc in the Input box to see the error. Change the input to 21 to see a successful run.",
      },
      score: {
        title: "Score report",
        description: "Run with Ana and 13. Change 13 to 14 and run again to see all three scores pass.",
      },
      lexical: {
        title: "Lexical errors",
        description: "Run to see malformed literals and the unknown symbol @. Select a diagnostic to jump to its line.",
      },
      syntax: {
        title: "Syntax errors",
        description: "Run to see the parser recover and report three errors in one pass.",
      },
      semantic: {
        title: "Semantic errors",
        description: "Run to see four declaration and assignment errors before execution.",
      },
      arguments: {
        title: "Function arguments",
        description: "Run with 1 for the wrong argument count, 2 for the wrong order, or 0 for a valid call.",
      },
      efficiency: {
        title: "IR optimization",
        description: "Select View IR to compare 11 instructions with 9. Run the sample to see 15.",
      },
    },
    // Show where execution is paused.
    paused: (line, location) => `Paused at line ${line} in ${location}`,
    // Name the file that the editor could not read.
    couldNotOpen: name => `Could not open ${name}`,
    // Name the variable that this control removes.
    removeWatch: name => `Remove ${name} from Watch`,
    // Explain what selecting this error does.
    jumpToError: (line, column) => `Go to line ${line}, column ${column}`,
  },
};

// Keep the source position and error code with either wording.
export function formatIdeDiagnostic({ code, position, message, binisayaMessage }: CompileDiagnostic, language: IdeLanguage): string {
  const text = language === "ceb" ? binisayaMessage ?? "Naay sayop sa program." : message;
  return `${position.line}:${position.column} [${code}] ${text}`;
}
