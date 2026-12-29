// Checks the stylesheet for dark mode coverage, contrast, and custom-property discipline.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const rawCss = await readFile(join(root, "public", "styles.css"), "utf8");
const css = rawCss.replace(/\/\*[\s\S]*?\*\//g, "");

/** Find all blocks matching a selector/at-rule prefix, returning { start, end, body }. */
function findBlocks(source, pattern) {
  const blocks = [];
  const re = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`);
  for (const match of source.matchAll(re)) {
    const openBrace = source.indexOf("{", match.index);
    if (openBrace === -1) continue;
    let depth = 0;
    let i = openBrace;
    for (; i < source.length; i++) {
      if (source[i] === "{") depth++;
      else if (source[i] === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    blocks.push({
      start: match.index,
      end: i + 1,
      body: source.slice(openBrace + 1, i),
    });
  }
  return blocks;
}

/** Parse CSS declarations into an array of [property, value] pairs. */
function parseDeclarationList(blockBody) {
  const list = [];
  for (const match of blockBody.matchAll(/([a-zA-Z0-9_-]+)\s*:\s*([^;{}]+)(?:;|(?=\})|$)/g)) {
    list.push([match[1].trim(), match[2].trim()]);
  }
  return list;
}

/** Parse CSS declarations into a Map of property -> value. */
function parseDeclarations(blockBody) {
  return new Map(parseDeclarationList(blockBody));
}

const COLOR_VALUE = /^(?:#[0-9a-fA-F]{3,8}|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\()/i;

function hexLuminance(hex) {
  const digits = hex.slice(1);
  const full = digits.length === 3 ? digits.split("").map((c) => c + c).join("") : digits;
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA, hexB) {
  const l1 = Math.max(hexLuminance(hexA), hexLuminance(hexB));
  const l2 = Math.min(hexLuminance(hexA), hexLuminance(hexB));
  return (l1 + 0.05) / (l2 + 0.05);
}

const darkBlocks = findBlocks(css, /@media\s*\(\s*prefers-color-scheme\s*:\s*dark\s*\)\s*\{/);
const cssWithoutDark = darkBlocks.reduceRight(
  (acc, b) => acc.slice(0, b.start) + acc.slice(b.end),
  css
);
const lightRootBlocks = findBlocks(cssWithoutDark, /:root\s*\{/);

test("dark mode block redefines every colour custom property from :root", () => {
  assert.ok(lightRootBlocks.length > 0, "expected a :root block");
  assert.equal(darkBlocks.length, 1, "expected a @media (prefers-color-scheme: dark) block");

  const lightVars = new Map();
  for (const block of lightRootBlocks) {
    for (const [prop, value] of parseDeclarations(block.body)) {
      if (prop.startsWith("--") && COLOR_VALUE.test(value)) lightVars.set(prop, value);
    }
  }
  assert.ok(lightVars.size > 0, "expected colour custom properties in :root");

  const darkRootBlocks = findBlocks(darkBlocks[0].body, /:root\s*\{/);
  assert.ok(darkRootBlocks.length > 0, "expected :root inside @media (prefers-color-scheme: dark)");

  const darkVars = new Map();
  for (const block of darkRootBlocks) {
    for (const [prop, value] of parseDeclarations(block.body)) {
      if (prop.startsWith("--")) darkVars.set(prop, value);
    }
  }

  for (const [prop] of lightVars) {
    assert.ok(darkVars.has(prop), `dark mode is missing custom property ${prop}`);
    assert.match(darkVars.get(prop), COLOR_VALUE, `dark mode ${prop} must be a colour value`);
  }
});

test("dark mode block only redefines colour custom properties (no layout changes)", () => {
  assert.equal(darkBlocks.length, 1);
  const darkRootBlocks = findBlocks(darkBlocks[0].body, /:root\s*\{/);
  const remainder = darkRootBlocks
    .reduceRight((acc, b) => acc.slice(0, b.start) + acc.slice(b.end), darkBlocks[0].body)
    .trim();
  assert.equal(remainder, "", "dark mode block should only contain :root colour overrides");

  for (const block of darkRootBlocks) {
    for (const [prop] of parseDeclarations(block.body)) {
      assert.ok(prop.startsWith("--"), `unexpected non-custom property "${prop}" in dark mode`);
    }
  }
});

test("no hard-coded colours outside :root and the dark mode block", () => {
  const rest = lightRootBlocks.reduceRight(
    (acc, b) => acc.slice(0, b.start) + acc.slice(b.end),
    cssWithoutDark
  );

  assert.doesNotMatch(rest, /#[0-9a-fA-F]{3,8}\b/, "found hard-coded hex colour outside :root/dark block");
  assert.doesNotMatch(
    rest,
    /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\s*\(/i,
    "found hard-coded functional colour outside :root/dark block"
  );

  const namedColors = new Set([
    "black", "white", "red", "green", "blue", "yellow", "orange", "purple", "pink",
    "gray", "grey", "silver", "maroon", "olive", "lime", "aqua", "teal", "navy",
    "fuchsia", "cyan", "magenta", "brown", "gold", "coral", "crimson", "indigo",
    "ivory", "khaki", "lavender", "linen", "mintcream", "mistyrose", "moccasin",
    "oldlace", "orchid", "peru", "plum", "salmon", "sienna", "skyblue", "slate",
    "snow", "tan", "thistle", "tomato", "turquoise", "violet", "wheat", "beige",
    "bisque", "azure", "chocolate", "darkblue", "darkgray", "darkgrey", "darkgreen",
    "darkred", "lightblue", "lightgray", "lightgrey", "lightgreen", "lightyellow",
  ]);
  const colorProps = /^(?:color|background(?:-color)?|border(?:-(?:top|right|bottom|left))?(?:-color)?|outline(?:-color)?|fill|stroke|box-shadow|text-shadow|caret-color|accent-color)$/i;

  for (const [prop, value] of parseDeclarationList(rest)) {
    if (!colorProps.test(prop)) continue;
    const withoutVars = value.replace(/var\([^)]*\)/g, "");
    for (const token of withoutVars.toLowerCase().matchAll(/\b[a-z]+\b/g)) {
      assert.ok(
        !namedColors.has(token[0]),
        `found hard-coded named colour "${token[0]}" on "${prop}: ${value}"`
      );
    }
  }
});

test("dark mode text and accent colours meet WCAG AA contrast (4.5:1) against background and surface", () => {
  const darkRootBlocks = findBlocks(darkBlocks[0].body, /:root\s*\{/);
  const darkVars = parseDeclarations(darkRootBlocks[0].body);
  const bg = darkVars.get("--bg");
  const surface = darkVars.get("--surface");

  assert.ok(hexLuminance(bg) < 0.1, `dark --bg (${bg}) should be dark`);
  assert.ok(hexLuminance(surface) < 0.1, `dark --surface (${surface}) should be dark`);

  for (const fgProp of ["--text", "--muted", "--link", "--blue", "--red", "--yellow", "--green"]) {
    const fg = darkVars.get(fgProp);
    for (const [bgProp, bgHex] of [["--bg", bg], ["--surface", surface]]) {
      const ratio = contrastRatio(fg, bgHex);
      assert.ok(
        ratio >= 4.5,
        `dark ${fgProp} (${fg}) on ${bgProp} (${bgHex}) has contrast ${ratio.toFixed(2)}:1 (< 4.5:1)`
      );
    }
  }
});
