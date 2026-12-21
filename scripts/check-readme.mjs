#!/usr/bin/env node
// README gate: required sections, local links/images, and diagram assets.
// Exit 0 and "readme check: ok", else one line per finding and exit 1.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const README = join(ROOT, "README.md");
const REQUIRED_SECTIONS = [
  "Overview",
  "Architecture",
  "Request and data flow",
  "Quickstart",
  "Tests and gates",
  "Extension recipes",
  "Use recommendations",
  "Troubleshooting",
  "License",
];

const findings = [];
if (!existsSync(README)) {
  console.error("README.md: missing");
  process.exit(1);
}
const text = readFileSync(README, "utf8");

for (const section of REQUIRED_SECTIONS) {
  if (!new RegExp(`^## ${section}\\s*$`, "m").test(text)) {
    findings.push(`README.md: missing section "## ${section}"`);
  }
}

const links = [...text.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)].map((match) => match[1].trim());
for (const link of links) {
  if (/^(?:https?:|mailto:|#)/.test(link)) {
    continue;
  }
  const target = link.split("#")[0];
  if (target === "") {
    continue;
  }
  const path = resolve(ROOT, target);
  if (!existsSync(path)) {
    findings.push(`README.md: broken link ${link}`);
  }
}

const design = join(ROOT, "docs/design");
if (existsSync(design)) {
  for (const file of readdirSync(design).filter((name) => name.endsWith(".drawio"))) {
    const source = join(design, file);
    const svg = `${source}.svg`;
    if (!existsSync(svg)) {
      findings.push(`${relative(ROOT, svg)}: missing SVG export`);
      continue;
    }
    const svgText = readFileSync(svg, "utf8");
    if (!/<svg[^<>]*content=/.test(svgText)) {
      findings.push(`${relative(ROOT, svg)}: SVG has no embedded draw.io source`);
    }
    const sourceText = readFileSync(source, "utf8");
    if (!sourceText.includes("<mxfile") || !sourceText.includes("<diagram") || !sourceText.includes("<mxGraphModel")) {
      findings.push(`${relative(ROOT, source)}: not a draw.io diagram source`);
    }
  }
}

for (const image of links.filter((link) => link.endsWith(".drawio.svg"))) {
  const source = resolve(dirname(README), image).replace(/\.svg$/, "");
  if (!existsSync(source)) {
    findings.push(`README.md: diagram ${image} has no source ${relative(ROOT, source)}`);
  }
}

for (const finding of findings) {
  console.error(finding);
}
console.log(findings.length === 0 ? "readme check: ok" : `readme check: ${findings.length} finding(s)`);
process.exitCode = findings.length === 0 ? 0 : 1;
