/* Verse on posts tagged Poetry or #poem: a paragraph is a stanza and each Shift+Enter line becomes its own block, so a
   line too long for the column wraps under itself with a hanging indent (screen.css, "Poems typed straight into the
   Ghost editor"). Without this script the lines still break where the poet broke them, just without the hang. */
(() => {
  if (!document.body.matches('.tag-poetry, .tag-hash-poem')) return;
  document.querySelectorAll('.article-content p').forEach((p) => {
    // A stanza set wholly in italic (<p><em>line<br>line</em></p>) splits inside the <em>.
    let root = p;
    while (root.children.length === 1 && !root.querySelector(':scope > br') && [...root.childNodes].every((n) => n === root.firstElementChild || !n.textContent.trim())) root = root.firstElementChild;
    if (!root.querySelector(':scope > br')) return;
    const lines = [[]];
    [...root.childNodes].forEach((n) => (n.nodeName === 'BR' ? lines.push([]) : lines[lines.length - 1].push(n)));
    root.replaceChildren(...lines.map((nodes) => {
      const line = document.createElement('span');
      line.className = 'verse-line';
      line.append(...nodes);
      return line;
    }));
    p.classList.add('verse-stanza');
  });
})();
