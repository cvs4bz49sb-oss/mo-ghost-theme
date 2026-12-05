/*
 * Homepage Daily Liturgy band, 2027 design (partials/flip/home/dl.hbs): today's church season colors it,
 * by the Daily Liturgy color rules in church-season.js. The player is the live band's, run by dlp-band.js.
 */
(function () {
  if (!document.documentElement.classList.contains("flip-2027")) return;
  const band = document.querySelector(".hdl");
  if (!band) return;
  const d = new Date();
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const S = window.MOChurchSeason.churchSeason(iso);
  band.style.setProperty("--sc", S.hex);
  band.style.setProperty("--scf", S.fg);
})();
