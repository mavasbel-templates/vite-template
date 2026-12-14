/**
 * vite-composition: mount once the document is ready.
 */

import "./style.css";
import { mount } from "./mount.js";

const app = document.querySelector<HTMLElement>("#app");
if (app === null) {
  throw new Error("missing #app mount point");
}
mount(app);
