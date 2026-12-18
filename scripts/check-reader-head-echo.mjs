/*
 * A heading followed by a paragraph that only repeats it must not stop the volume from loading.
 *
 * The head-echo strip in blocks() (reader-core.js) drops such a paragraph by setting its slot to null, and the next turn
 * of the loop read .t of that null. The throw ended the build, so the rest of the book never loaded: Micraelius's Lexicon
 * philosophicum (683 pages, entries such as "### Antilegomena / Antilegomena") stood at "/ 100+" (2026-12-14, reported by
 * Stiven in #409). Lifts the loop from reader-core.js by text, like check-reader-open-top.mjs.
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";

const src = readFileSync("assets/js/port/reader-core.js", "utf8");
const from = src.indexOf("for(let _i=0;_i<out.length-1;_i++){", src.indexOf("// HEAD-ECHO STRIP")), end = "return out.filter(Boolean);";
const to = src.indexOf(end, from);
if (from < 0 || to < 0) throw new Error("reader-core.js no longer holds the head-echo strip");
const ctx = { inl: (s) => String(s) };
vm.createContext(ctx);
vm.runInContext(`function strip(out){${src.slice(from, to + end.length)}}`, ctx);

const h = (t) => ({ t: "h", h: t }), p = (t) => ({ t: "p", h: t, raw: t });
const run = (...blocks) => { try { return [...ctx.strip(blocks)].map((b) => `${b.t}:${b.h}`).join(" | "); } catch (e) { return `threw ${e.message}`; } };
let failed = 0;
const check = (name, got, want) => { const ok = got === want; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     got  ${got}\n     want ${want}`}`); if (!ok) failed++; };

// the paragraph repeats the heading and adds twenty characters or fewer: it goes, and the entries after it are still read
check("an echo with entries after it is dropped without a throw",
  run(h("Antilegomena"), p("Antilegomena Vid. Opposita."), h("Antilogia contradicens"), p("Antilogia contradicens est oratio contraria alteri orationi.")),
  "h:Antilegomena | h:Antilogia contradicens | p:est oratio contraria alteri orationi.");
check("two echoes one after the other",
  run(h("Antilegomena"), p("Antilegomena Vid."), h("Contradicentia"), p("Contradicentia Vid."), p("Prose.")),
  "h:Antilegomena | h:Contradicentia | p:Prose.");
check("a paragraph that does not repeat its heading is untouched", run(h("Antilegomena"), p("Scripta dubia."), p("Prose.")), "h:Antilegomena | p:Scripta dubia. | p:Prose.");

if (failed) { console.error(`${failed} head-echo check(s) failed`); process.exit(1); }
console.log("reader head echo: all checks pass");
