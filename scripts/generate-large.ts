// usage: npm run gen:large -- [statementBlocks] [outFile]
import { writeFileSync } from "node:fs";

const blocks = Number(process.argv[2] ?? 1000);
const outFile = process.argv[3] ?? "samples/large.sin";

if (!Number.isInteger(blocks) || blocks <= 0) {
  console.error("statementBlocks must be a positive integer.");
  process.exit(1);
}

const lines: string[] = ["// large.sin: generated for the scan-speed demo", "sugod {"];
for (let i = 1; i <= blocks; i++) {
  lines.push(
    `    tibuok edad_${i} = ${i};`,
    `    tipik grado_${i} = ${i}.5;`,
    `    teksto ngalan_${i} = "Estudyante ${i}\\n";`,
    `    letra marka_${i} = 'A';`,
    `    kung (edad_${i} >= 18 ug grado_${i} != 0.0) { ipakita(ngalan_${i}); } // komento`,
    `    /* block */ edad_${i} = edad_${i} * 2 + ${i} % 7;`,
  );
}
lines.push("}", "");

const text = lines.join("\n");
writeFileSync(outFile, text, "utf8");
console.log(`Wrote ${outFile}: ${blocks * 6} statements, ${text.length} characters.`);
