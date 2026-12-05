/*
 * Author, 2027: art for an author with no portrait (Ian, Dec 5). About 413 of
 * some 2,900 authors have a portrait (author-portraits.json, drawn by
 * lib/tfr-portrait.js); the rest get a public-domain work chosen by RULE, not
 * by hand:
 *
 *   1. East or West. Greek, Eastern, Byzantine, Syriac or Coptic in the
 *      room's Tradition fact, or a Greek or Eastern Fathers shelf in its
 *      crumbs, is East.
 *   2. The century, from the room's Century fact (the later of a range).
 *   3. The set: east; fathers (West, to the 6th century); medieval (7th to
 *      15th); reformation (16th); after (17th and 18th); modern (19th on).
 *   4. Within a set, the same author always gets the same work (a hash of
 *      the name), so a page never changes between visits.
 *
 * Whole works only, never a detail; real color, never tinted; each webp under
 * 300 KB with its source recorded here and in the caption. A set with no
 * works yet leaves the author without art, as today.
 *
 * Loaded deferred inside {{#> flip/new}} on custom-faith-author.hbs. Does
 * nothing unless <html> carries flip-2027.
 */
(function () {
  "use strict";

  if (!document.documentElement.classList.contains("flip-2027")) return;
  // Each work's versioned address comes from the template ({{asset}}).
  const base = document.querySelector("[data-fx-author-art]");
  if (!base) return;

  // Every work: file, size, alt, caption (shown) and source (recorded).
  const ART = {
    "gregory-author": {
      w: 843, h: 1189,
      alt: "A twelfth-century manuscript painting of Saint Gregory writing at a lectern. A painted border with roundels at the corners frames him.",
      cap: "Saint Gregory as Author, Weingarten Abbey, 1188/1200. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago (as recorded on the TFR system sheet, Dec 4)",
    },
    "hours-leaf": {
      w: 900, h: 1279,
      alt: "A text leaf from a fifteenth-century Book of Hours: Latin in black and red, a large blue initial D filled with flowers, and painted borders of vines and beasts.",
      cap: "Text leaf from a Book of Hours, c. 1430. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago (as recorded on the TFR Today mockup, Dec 4)",
    },
    "durer-landauer-trinity": {
      w: 900, h: 985,
      alt: "Dürer’s altarpiece of the Adoration of the Trinity. The Father holds the crucified Son beneath the dove of the Spirit, and the company of heaven and earth kneels around them.",
      cap: "Albrecht Dürer, The Adoration of the Trinity (the Landauer Altarpiece), 1511. Kunsthistorisches Museum, Vienna.",
      src: "Kunsthistorisches Museum, Vienna (as recorded on the TFR Topics mockup, Dec 4)",
    },
  };
  const SETS = {
    east: [],
    fathers: [],
    medieval: ["gregory-author", "hours-leaf"],
    reformation: ["durer-landauer-trinity"],
    after: [],
    modern: [],
  };

  function fact(name) {
    const dts = document.querySelectorAll(".rx-profile dt, .ah-facts dt");
    for (const dt of dts) {
      if (dt.textContent.trim().toLowerCase() === name && dt.nextElementSibling) return dt.nextElementSibling.textContent.trim();
    }
    return "";
  }
  function century() {
    const prof = document.querySelector(".rx-profile");
    const text = prof ? prof.textContent : "";
    const m = text.match(/(\d{1,2})(?:st|nd|rd|th)(?:\s*[–-]\s*(\d{1,2})(?:st|nd|rd|th))?\s*Century/i);
    if (m) return +(m[2] || m[1]);
    const y = text.match(/\b(\d{3,4})\b/g);
    return y ? Math.ceil(+y[y.length - 1] / 100) : 0;
  }
  function setFor() {
    const trad = fact("tradition");
    const crumbs = (document.querySelector("main.research-room > .crumbs") || {}).textContent || "";
    if (/greek|eastern|byzantine|syriac|coptic|orthodox|oriental/i.test(trad + " " + crumbs)) return "east";
    const c = century();
    if (!c) return "";
    if (c <= 6) return "fathers";
    if (c <= 15) return "medieval";
    if (c === 16) return "reformation";
    if (c <= 18) return "after";
    return "modern";
  }
  function pick(list, name) {
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return list[h % list.length];
  }

  function paint(fig) {
    if (fig.dataset.fxArt || fig.querySelector("img:not([hidden])")) return true;
    const set = setFor();
    const list = SETS[set] || [];
    if (!list.length) return !!set;
    const key = pick(list, fig.getAttribute("data-name") || document.title);
    const a = ART[key];
    const holder = document.createElement("span");
    holder.className = "tfr-por fx-author-art";
    const img = document.createElement("img");
    const url = base.getAttribute(`data-art-${key}`);
    if (!url) return true;
    img.src = url;
    img.width = a.w;
    img.height = a.h;
    img.alt = a.alt;
    img.decoding = "async";
    holder.appendChild(img);
    const cap = document.createElement("figcaption");
    cap.className = "tfr-por-credit fx-author-art-cap";
    cap.textContent = a.cap;
    fig.replaceChildren(holder, cap);
    fig.dataset.fxArt = key;
    return true;
  }

  // The room and its portrait arrive after the page; the portrait library
  // fills a figure with a real portrait when there is one, so wait for it.
  let tries = 0;
  const timer = window.setInterval(() => {
    tries += 1;
    const fig = document.querySelector("main.research-room > .ah-portrait");
    const ready = fig && document.querySelector(".rx-profile") && tries >= 6;
    if ((ready && paint(fig)) || tries > 40) window.clearInterval(timer);
  }, 250);
})();
