/* Every Bookshop.org link credits Mere Orthodoxy (affiliate 13748), including links written inside posts in Ghost,
   which the theme cannot rewrite. The href is fixed when a reader is about to follow or copy it, so links that
   scripts add after load are covered too. Theme links already carry the parameter; this is the net under them. */
(() => {
  const ID = '13748';
  function credit(event) {
    const a = event.target instanceof Element ? event.target.closest('a[href*="bookshop.org"]') : null;
    if (!a) return;
    let url;
    try { url = new URL(a.href); } catch { return; }
    if (!/(^|\.)bookshop\.org$/.test(url.hostname)) return;
    if (url.pathname.startsWith('/shop/') || url.pathname.startsWith('/a/')) return;
    if (url.searchParams.get('affiliate') === ID) return;
    url.searchParams.delete('aid');
    url.searchParams.set('affiliate', ID);
    a.href = url.href;
  }
  for (const type of ['pointerdown', 'click', 'auxclick', 'contextmenu', 'focusin']) {
    document.addEventListener(type, credit, { capture: true, passive: true });
  }
})();
