/**
 * Browser entry: styles, then the composition root.
 */

import "@/style.css";
import { start } from "@/composition.ts";

await start(document);
