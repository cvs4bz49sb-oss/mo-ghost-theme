/* Research, 2027 design. The plate and the tool directory sit above the workspace, so an address that names a
   workspace (/research/#bookmarks, #notebook, #compare…) arrives with that workspace in view rather than under the
   directory. faith-research.js has already opened the tab; this only scrolls. Does nothing outside the new design. */
(function () {
  if (!document.documentElement.classList.contains("flip-2027")) return;
  const mode = window.location.hash.replace(/^#/, "").split("&")[0];
  // Compare has its own page (Ian, Dec 5); an old /research/#compare address goes there, keeping any state after it.
  if (mode === "compare") {
    const rest = window.location.hash.replace(/^#compare&?/, "");
    // A fixed same-site path; only the hash comes from the URL, so no scheme can be smuggled through.
    // eslint-disable-next-line no-restricted-syntax
    window.location.replace(`/the-faith-received/compare/${rest ? `#${rest}` : ""}`);
    return;
  }
  const title = document.getElementById("rx-desk-title");
  if (!mode || !title || !document.querySelector(`[data-research-mode="${CSS.escape(mode)}"]`)) return;
  window.addEventListener("load", () => title.scrollIntoView({ block: "start" }), { once: true });
})();
