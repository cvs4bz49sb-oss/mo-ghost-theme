/*
 * Instagram Story image for an essay: the [data-ig-story] button in the
 * share rail on post.hbs (Ian, Dec 14: with the share buttons only).
 *
 * Draws the MO Brand Family essay Story layout (MOCA communications/social/
 * weekly-2026-12-14/build/guide.py) on brand tan with a terracotta border
 * (Ian, Dec 14): the feature image whole in a hairline frame, the title in
 * Fell, the author in spaced terracotta caps, the ink logo at the foot,
 * room under it for the link sticker.
 *
 * Opens a card (quote-card dialog styles) with the image, Copy link and
 * Download image (Ian, Dec 14). On a phone that can share files, Download
 * image opens the share sheet instead, whose Save Image puts it in Photos
 * for Instagram; a plain download lands in Files there. It is its own tap
 * because iOS only shares files from a fresh tap.
 */
(function () {
  const W = 1080, H = 1920;
  const C = { ground: "#f1e0c9", ink: "#2d2927", accent: "#c1593c", hair: "rgba(45,41,39,.35)", border: "#c1593c" };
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

  // An <img> with crossorigin, not fetch(): the site CSP's connect-src does not list
  // storage.ghost.io (where /content/images redirects), but img-src allows it, and
  // its Access-Control-Allow-Origin: * keeps the canvas clean.
  function bitmap(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`image failed: ${src}`));
      img.src = src;
    });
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
      aw = 900; ah = Math.round(aw * art.naturalHeight / art.naturalWidth);
      if (ah > 760) { ah = 760; aw = Math.round(ah * art.naturalWidth / art.naturalHeight); }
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
    x.fillStyle = C.ink; x.textAlign = "center"; x.textBaseline = "top";
    lines.forEach((l, i) => x.fillText(l, W / 2, y + i * lead + (lead - size) / 2));
    y += lines.length * lead;
    if (d.author) {
      x.font = `600 30px ${SERIF}`;
      x.fillStyle = C.accent;
      tracked(x, d.author.toUpperCase(), W / 2, y + 36, 6);
    }

    const lw = 200, lh = Math.round(lw * logo.naturalHeight / logo.naturalWidth);
    x.drawImage(logo, (W - lw) / 2, H - 380 - lh, lw, lh);

    if (grain) {
      x.globalCompositeOperation = "multiply"; x.globalAlpha = 0.38;
      x.drawImage(grain, 0, 0, W, H);
      x.globalCompositeOperation = "source-over"; x.globalAlpha = 1;
    }
    x.strokeStyle = C.border; x.lineWidth = 6;
    x.strokeRect(44, 44, W - 88, H - 88);
    const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
    if (!blob) throw new Error("toBlob failed");
    return blob;
  }

  let dialog = null;
  function buildDialog() {
    const dl = document.createElement("dialog");
    dl.className = "quote-card-dialog ig-story-dialog";
    dl.setAttribute("aria-label", "Instagram Story");
    dl.innerHTML =
      '<div class="quote-card-dialog-inner">' +
        '<div class="quote-card-dialog-preview"><img alt=""></div>' +
        '<p class="quote-card-dialog-status" role="status"></p>' +
        '<div class="quote-card-dialog-actions">' +
          '<button type="button" class="btn btn-solid ig-story-copy">Copy link</button>' +
          '<a class="btn ig-story-save" download>Download image</a>' +
          '<button type="button" class="btn quote-card-close">Close</button>' +
        "</div>" +
      "</div>";
    document.body.appendChild(dl);
    dl.querySelector(".quote-card-close").addEventListener("click", () => dl.close());
    dl.addEventListener("click", (e) => { if (e.target === dl) dl.close(); });
    dl.addEventListener("close", () => { if (dl._url) { URL.revokeObjectURL(dl._url); dl._url = ""; } });
    return dl;
  }

  // The selection copy runs inside the tap itself, which iOS and embedded
  // browsers allow; the async clipboard API is the fallback.
  function copyText(text, host) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
    (host || document.body).appendChild(ta);
    ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove();
    if (ok) return Promise.resolve();
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return Promise.reject(new Error("copy failed"));
  }

  async function open(btn) {
    dialog = dialog || buildDialog();
    const dl = dialog;
    const img = dl.querySelector("img"), status = dl.querySelector(".quote-card-dialog-status");
    const copy = dl.querySelector(".ig-story-copy"), save = dl.querySelector(".ig-story-save");
    const title = btn.dataset.igTitle || document.title;
    const link = btn.dataset.igUrl || location.href;
    img.removeAttribute("src"); img.alt = "";
    copy.textContent = "Copy link";
    copy.onclick = () => {
      copyText(link, dl).then(() => { copy.textContent = "Link copied"; }, () => { status.textContent = link; });
    };
    save.removeAttribute("href"); save.setAttribute("aria-disabled", "true"); save.onclick = null;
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
      save.href = dl._url; save.download = name; save.removeAttribute("aria-disabled");
      const payload = { files: [new File([blob], name, { type: "image/png" })] };
      const touch = window.matchMedia("(pointer: coarse)").matches;
      if (touch && navigator.canShare && navigator.canShare(payload)) {
        save.onclick = (e) => { e.preventDefault(); navigator.share(payload).catch(() => { /* dismissed */ }); };
      }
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
