import { Interpreter, type ExecutionPoint, type InspectedValue } from "../runtime/Interpreter.js";

export interface Watch {
  name: string;
  reading: InspectedValue | null;
}

export class Debugger {
  private readonly watches = new Set<string>();

  // Control execution without changing the interpreter's normal run mode.
  constructor(private readonly interpreter: Interpreter) {}

  // Run up to the first executable source line.
  start(): ExecutionPoint | null {
    return this.seek(point => point.trace);
  }

  // Step to the next executable line, entering calls when asked.
  step(mode: "into" | "over"): ExecutionPoint | null {
    const start = this.interpreter.current;
    if (start === null || !this.interpreter.advance()) return null;
    return this.seek(point => {
      if (!point.trace || (mode === "over" && point.depth > start.depth)) return false;
      return point.depth !== start.depth || point.position.line !== start.position.line ||
        point.instructionIndex <= start.instructionIndex;
    });
  }

  // Run the rest of the program without pausing.
  resume(): void {
    this.interpreter.run();
  }

  // Add a name to the watch list.
  watch(name: string): void {
    this.watches.add(name);
  }

  // Remove a name from the watch list.
  unwatch(name: string): void {
    this.watches.delete(name);
  }

  // Read all watched names in the active frame and global scope.
  readWatches(): Watch[] {
    return Array.from(this.watches, name => ({ name, reading: this.interpreter.inspect(name) }));
  }

  // Run until a matching execution point, program exit, or runtime error.
  private seek(stop: (point: ExecutionPoint) => boolean): ExecutionPoint | null {
    while (!this.interpreter.diagnostic) {
      const point = this.interpreter.current;
      if (point === null || stop(point)) return point;
      if (!this.interpreter.advance()) return null;
    }
    return null;
  }
}
