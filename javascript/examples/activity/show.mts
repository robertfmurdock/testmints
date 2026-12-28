import { readRun } from "@continuous-excellence/testmints-js/node";
import { report } from "./query.ts";

const directory = process.argv[2];
if (!directory) throw new Error("Supply a saved run directory");
const run = await readRun(directory);
if (run.incomplete) console.warn("Incomplete run", run.diagnostics);
console.log(JSON.stringify(await report(directory, run), null, 2));
