import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
/** Preinstalled Playwright (global). */
export const { chromium, devices } = require("playwright");
