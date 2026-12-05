/* TFR Topics, 2027 design: the Dürer plate shows on the contents only.
   A locus (?t=) writes its own heading below. Runs only under the flip. */
(function () {
  if (!document.documentElement.classList.contains('flip-2027')) return;
  const onLocus = new URLSearchParams(location.search).has('t');
  document.querySelectorAll('[data-tfrtp-art]').forEach((fig) => { fig.hidden = onLocus; });
})();
