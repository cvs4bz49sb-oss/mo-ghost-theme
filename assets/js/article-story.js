/*
 * Instagram Story image for an essay: [data-ig-story] buttons on post.hbs
 * (share rail and the phone action row) and the flip article head.
 *
 * Draws the MO Brand Family essay Story (MOCA communications/social/
 * weekly-2026-12-14/build/guide.py): navy ground, the feature image whole
 * in a hairline frame, the title in Fell, the author in spaced gold caps,
 * the white logo at the foot, room under it for the link sticker. Change
 * the numbers there and here together.
 *
 * Opens the quote-card dialog styles with Share and Download. Share is a
 * second tap on purpose: iOS only shares files from a fresh tap, and the
 * image takes a moment to draw.
 */
(function () {
  const W = 1080, H = 1920;
  const C = { ground: "#22335f", paper: "#efe6d4", gold: "#d39a2f", hair: "rgba(239,230,212,.42)" };
  const FELL = '"IM Fell Great Primer", Georgia, serif';
  const SERIF = '"Source Serif Pro", Georgia, serif';

  function readAuthor() {
    const names = Array.from(document.querySelectorAll(
      '.article-meta .meta-author--candidate[data-tag-slug^="author-"] .meta-author-name em'))
      .map((el) => el.textContent.trim()).filter(Boolean);
    const unique = names.filter((n, i) => names.indexOf(n) === i);
    if (!unique.length) {
      const fb = document.querySelector(".article-meta .meta-authors-fallback .meta-author-name em");
      if (fb && fb.textContent.trim()) unique.push(fb.textContent.trim());
    }
    if (unique.length < 3) return unique.join(" and ");
    return `${unique.slice(0, -1).join(", ")}, and ${unique[unique.length - 1]}`;
  }

  async function bitmap(src) {
    const r = await fetch(src, { mode: "cors", credentials: "omit" });
    if (!r.ok) throw new Error(`image ${r.status}`);
    return createImageBitmap(await r.blob());
  }

  // Greedy wrap, then narrow the measure while the line count holds, so
  // the lines come out even (text-wrap: balance in the masters).
  function wrap(x, text, maxW) {
    const lay = (w) => {
      const lines = [];
      let line = "";
      for (const word of text.split(/\s+/)) {
        const t = line ? `${line} ${word}` : word;
        if (line && x.measureText(t).width > w) { lines.push(line); line = word; } else line = t;
      }
      if (line) lines.push(line);
      return lines;
    };
    const base = lay(maxW);
    let lo = maxW * 0.5, hi = maxW;
    while (hi - lo > 4) {
      const mid = (lo + hi) / 2;
      if (lay(mid).length > base.length) lo = mid; else hi = mid;
    }
    return lay(hi);
  }

  function tracked(x, text, cx, y, tracking) {
    const chars = Array.from(text);
    const widths = chars.map((ch) => x.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + tracking * (chars.length - 1);
    let left = cx - total / 2;
    x.textAlign = "left";
    chars.forEach((ch, i) => { x.fillText(ch, left, y); left += widths[i] + tracking; });
  }

  async function render(d) {
    await Promise.all([`400 64px ${FELL}`, `600 30px ${SERIF}`].map((f) => document.fonts.load(f)));
    const [art, logo, grain] = await Promise.all([
      d.image ? bitmap(d.image).catch(() => null) : null,
      bitmap(d.logo),
      d.grain ? bitmap(d.grain).catch(() => null) : null,
    ]);
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const x = cv.getContext("2d");
    x.fillStyle = C.ground;
    x.fillRect(0, 0, W, H);

    // Measure the column: art, 100 gap, title, 36 gap, author.
    let aw = 0, ah = 0;
    if (art) {
      aw = 900; ah = Math.round(aw * art.height / art.width);
      if (ah > 760) { ah = 760; aw = Math.round(ah * art.width / art.height); }
    }
    const size = d.title.length > 70 ? 64 : 72;
    x.font = `400 ${size}px ${FELL}`;
    const lines = wrap(x, d.title, 880);
    const lead = Math.round(size * 1.16);
    const labelH = d.author ? 36 + 39 : 0;
    const blockH = (art ? ah + 100 : 0) + lines.length * lead + labelH;
    const top = 250 + Math.max(0, (H - 250 - 530 - blockH) / 2);

    let y = top;
    if (art) {
      const ax = (W - aw) / 2;
      x.drawImage(art, ax, y, aw, ah);
      x.strokeStyle = C.hair; x.lineWidth = 1.5;
      x.strokeRect(ax - 16, y - 16, aw + 32, ah + 32);
      y += ah + 100;
    }
    x.fillStyle = C.paper; x.textAlign = "center"; x.textBaseline = "top";
    lines.forEach((l, i) => x.fillText(l, W / 2, y + i * lead + (lead - size) / 2));
    y += lines.length * lead;
    if (d.author) {
      x.font = `600 30px ${SERIF}`;
      x.fillStyle = C.gold;
      tracked(x, d.author.toUpperCase(), W / 2, y + 36, 6);
    }

    const lw = 200, lh = Math.round(lw * logo.height / logo.width);
    x.drawImage(logo, (W - lw) / 2, H - 380 - lh, lw, lh);

    if (grain) {
      x.globalCompositeOperation = "screen"; x.globalAlpha = 0.12;
      x.drawImage(grain, 0, 0, W, H);
      x.globalCompositeOperation = "source-over"; x.globalAlpha = 1;
    }
    const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
    if (!blob) throw new Error("toBlob failed");
    return blob;
  }

  let dialog = null;
  function buildDialog() {
    const dl = document.createElement("dialog");
    dl.className = "quote-card-dialog";
    dl.setAttribute("aria-labelledby", "igStoryTitle");
    dl.innerHTML =
      '<div class="quote-card-dialog-inner">' +
        '<h2 id="igStoryTitle" class="quote-card-dialog-title">Instagram Story</h2>' +
        '<div class="quote-card-dialog-preview"><img alt=""></div>' +
        '<p class="quote-card-dialog-status" role="status"></p>' +
        '<div class="quote-card-dialog-actions">' +
          '<button type="button" class="btn btn-solid quote-card-share" hidden>Share</button>' +
          '<a class="btn quote-card-download" download>Download</a>' +
          '<button type="button" class="btn quote-card-close">Close</button>' +
        "</div>" +
      "</div>";
    document.body.appendChild(dl);
    dl.querySelector(".quote-card-close").addEventListener("click", () => dl.close());
    dl.addEventListener("click", (e) => { if (e.target === dl) dl.close(); });
    dl.addEventListener("close", () => { if (dl._url) { URL.revokeObjectURL(dl._url); dl._url = ""; } });
    return dl;
  }

  async function open(btn) {
    dialog = dialog || buildDialog();
    const dl = dialog;
    const img = dl.querySelector("img"), status = dl.querySelector(".quote-card-dialog-status");
    const share = dl.querySelector(".quote-card-share"), down = dl.querySelector(".quote-card-download");
    const title = btn.dataset.igTitle || document.title;
    img.removeAttribute("src"); img.alt = "";
    share.hidden = true;
    down.removeAttribute("href"); down.setAttribute("aria-disabled", "true");
    status.textContent = "Preparing image…";
    if (!dl.open) dl.showModal();
    try {
      const blob = await render({
        title, author: readAuthor(), image: btn.dataset.igImage, logo: btn.dataset.igLogo, grain: btn.dataset.igGrain,
      });
      if (!dl.open) return;
      const name = `${btn.dataset.igSlug || "mere-orthodoxy"}-story.png`;
      if (dl._url) URL.revokeObjectURL(dl._url);
      dl._url = URL.createObjectURL(blob);
      img.src = dl._url; img.alt = `Instagram Story image for “${title}”`;
      down.href = dl._url; down.download = name; down.removeAttribute("aria-disabled");
      const payload = { files: [new File([blob], name, { type: "image/png" })] };
      if (btn.dataset.igUrl) payload.text = btn.dataset.igUrl;
      const can = navigator.canShare && navigator.canShare(payload);
      share.hidden = !can;
      share.onclick = () => { navigator.share(payload).catch(() => { /* dismissed */ }); };
      status.textContent = "";
    } catch (e) {
      if (dl.open) status.textContent = "The image could not be made. Try again.";
    }
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-ig-story]");
    if (!btn) return;
    e.preventDefault();
    open(btn);
  });
})();
