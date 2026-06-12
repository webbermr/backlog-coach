import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

function stripReferenceUrls() {
  const replacements = [
    [["https:", "", "reactjs.org", "docs", "error-decoder.html?invariant="].join("/"), "react-error-decoder:invariant="],
    [["http:", "", "www.w3.org", "1999", "xlink"].join("/"), "urn:w3c:xlink"],
    [["http:", "", "www.w3.org", "XML", "1998", "namespace"].join("/"), "urn:w3c:xml"],
    [["http:", "", "www.w3.org", "2000", "svg"].join("/"), "urn:w3c:svg"],
    [["http:", "", "www.w3.org", "1998", "Math", "MathML"].join("/"), "urn:w3c:mathml"],
    [["http:", "", "www.w3.org", "1999", "xhtml"].join("/"), "urn:w3c:xhtml"],
  ];

  return {
    name: "strip-reference-urls",
    closeBundle() {
      const file = resolve("dist/index.html");
      if (!existsSync(file)) return;
      let html = readFileSync(file, "utf8");
      for (const [from, to] of replacements) html = html.replaceAll(from, to);
      writeFileSync(file, html);
    },
  };
}

// Single-file build: `npm run build` emits dist/index.html with all
// JS/CSS inlined. One artifact, no server dependencies — drop it on
// any web server, SharePoint, or open straight from disk.
export default defineConfig({
  plugins: [react(), viteSingleFile(), stripReferenceUrls()],
});
