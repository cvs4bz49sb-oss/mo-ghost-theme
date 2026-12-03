/* /give/ hero: open on the headline of the ad the reader tapped.
 * The December gift ads link here with ?utm_content=friend or =spouse
 * (communications/ads/gift-membership-december-2026). Loaded straight
 * after the h1 in custom-gift.hbs so the swap lands before first paint.
 * Any other value keeps the default headline. */
(() => {
  const LINES = {
    friend: ["For the friend you have all your ", "deep talks", " with."],
    spouse: ["For the spouse who is always ", "deep in thought", "."],
  };
  const tag = String(new URLSearchParams(window.location.search).get("utm_content") || "").toLowerCase();
  const line = Object.prototype.hasOwnProperty.call(LINES, tag) ? LINES[tag] : null;
  const h1 = document.querySelector("[data-give-headline]");
  if (!line || !h1) return;
  const mark = document.createElement("span");
  mark.className = "highlight";
  mark.textContent = line[1];
  h1.replaceChildren(line[0], mark, line[2]);
})();
