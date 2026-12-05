/* The 2027 flip, staff preview: keep one copy of a page's hooks.
   Under Staff preview the five staff are sent both designs and the html class
   (flip-2027, set in <head> by flip/boot.js) shows one. Live scripts find their
   hooks with querySelector or ids, which take the first copy in the page. Load
   this synchronously AFTER both copies and BEFORE the page's own scripts: it
   removes the copy that is not showing. Only elements marked data-flip-prune go.
   Under On the old copy is never sent and under Off the new one is never sent,
   so it finds nothing to do. Loaded only inside {{#> flip/new}}. */
(() => {
  const drop = document.documentElement.classList.contains('flip-2027') ? 'flip-old' : 'flip-new';
  document.querySelectorAll(`[data-flip-prune].${drop}`).forEach((el) => el.remove());
})();
