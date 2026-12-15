// Entry of the Node-side public-exposure check; all logic is in src/publicEnvComposition.ts.
import { main, processIo } from "../src/publicEnvComposition.ts";

process.exitCode = main(process.argv.slice(2), processIo, process.cwd());
