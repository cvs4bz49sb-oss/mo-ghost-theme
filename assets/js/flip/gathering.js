/* Gathering page, 2027 design (custom-gathering.hbs): copy the date and place from the page's own card into the band,
   so the words stay in Ghost only, and give the form panel the id the band's button jumps to. Loaded only in flip/new. */
(() => {
  const band = document.querySelector("[data-gather-band]");
  if (!band) return;
  const text = (sel) => {
    const el = document.querySelector(`.gather-inner ${sel}`);
    return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
  };

  const when = [text(".gather-when"), text(".gather-time")].filter(Boolean);
  const whenEl = band.querySelector("[data-gh-when]");
  if (when.length && whenEl) {
    when.forEach((part, i) => {
      if (i) {
        const dot = document.createElement("span");
        dot.className = "gh-dot";
        dot.setAttribute("aria-hidden", "true");
        dot.textContent = " · ";
        whenEl.appendChild(dot);
      }
      whenEl.appendChild(document.createTextNode(part));
    });
    whenEl.hidden = false;
  }

  const whereCard = document.querySelector(".gather-inner .gather-where");
  const whereEl = band.querySelector("[data-gh-where]");
  if (whereCard && whereEl) {
    const name = whereCard.querySelector("strong");
    const link = whereCard.querySelector("a");
    whereEl.textContent = [name && name.textContent.trim(), link && link.textContent.trim()].filter(Boolean).join(", ");
    whereEl.hidden = !whereEl.textContent;
  }

  const panel = document.querySelector(".gather-inner .gather-panel");
  if (panel && !document.getElementById("gather-form")) panel.id = "gather-form";
})();
