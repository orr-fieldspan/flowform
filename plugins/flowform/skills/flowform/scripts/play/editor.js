// The text side: coloured lines, a mark on every line that cannot be read, and chips for what can come next.
function createEditor(root, T, on) {
  const ta = root.querySelector('textarea'), back = root.querySelector('.lines'), chips = root.querySelector('.chips'), note = root.querySelector('.fault'), box = root.querySelector('.scroll');
  let errors = [], here = 0, marks = {}, offer = null, hush = 0;
  const seen = new Map(), html = l => { if (!seen.has(l)) { if (seen.size > 3000) seen.clear(); const s = T.scan(l); seen.set(l, s.parts.map(([c, t]) => (c ? `<span class="${c}">${esc(t)}</span>` : esc(t))).join('') + (s.comment ? `<span class="c">${esc(s.comment)}</span>` : '')); } return seen.get(l); };
  function paint() {
    const L = ta.value.split('\n'), bad = new Map(errors.map(e => [e.line, e]));
    while (back.children.length > L.length) back.lastChild.remove();
    L.forEach((l, i) => {
      let d = back.children[i]; if (!d) { d = document.createElement('div'); back.append(d); }
      if (d.text !== l) { d.innerHTML = html(l); d.text = l; }
      const e = bad.get(i + 1), cls = 'ln' + (i + 1 === here ? ' here' : '') + (e && !(i + 1 === here && hush) ? ' bad' : '') + (marks[i + 1] ? ' m-' + marks[i + 1] : ''); if (d.className !== cls) d.className = cls;
    });
  }
  const lineAt = pos => ta.value.slice(0, pos).split('\n').length;
  function caret(quiet) {
    const n = lineAt(ta.selectionStart); if (n !== here) { here = n; if (!quiet && document.activeElement === ta && on.line) on.line(n); }
    paint(); fault(); offers();
  }
  // the first line that cannot be read, said in words, with the fix when it is clear; a line still being typed is left in peace
  function fault() {
    const e = errors.find(e => e.line === here && !hush) || errors.find(e => e.line !== here);
    note.hidden = !e; const key = e ? [e.line, e.text, document.documentElement.lang].join() : ''; if (note.dataset.key === key) return; note.dataset.key = key; if (!e) return; // said again only when it is news
    note.innerHTML = `<button type="button" class="at">${tr`Line ${e.line}`}</button><span>${esc(e.text)}</span>${e.fix ? `<button type="button" class="fix">${e.fix.after != null ? tr`Add it` : tr`Fix it`}</button>` : ''}`;
    note.querySelector('.at').onclick = () => go(e.line, { focus: true }); const f = note.querySelector('.fix'); if (f) f.onclick = () => on.fix(e);
  }
  function offers() {
    offer = document.activeElement === ta && ta.selectionStart === ta.selectionEnd ? within(() => T.suggest(ta.value, ta.selectionStart)) : null;
    chips.innerHTML = offer && offer.items.length ? offer.items.map((x, i) => `<button type="button" data-i="${i}" tabindex="-1">${esc(x.label)}${x.hint ? `<small>${esc(tr(x.hint))}</small>` : ''}</button>`).join('') : `<span class="idle">${ta.readOnly ? tr`This version can be read, not changed.` : document.activeElement !== ta ? tr`Tap a line to edit. What can come next shows up here.` : offer && offer.say ? esc(tr(offer.say)) : tr`Enter starts a new line.`}</span>`;
    chips.scrollLeft = 0;
  }
  function take(i) {
    const x = offer && offer.items[i]; if (!x) return;
    ta.focus({ preventScroll: true }); ta.setRangeText(x.text, offer.from, offer.to, 'end');
    if (x.select) { const a = offer.from + x.text.indexOf(x.select); ta.setSelectionRange(a, a + x.select.length); }
    typed();
  }
  const typed = () => {
    // a double quote inside a Hebrew abbreviation is a letter there, not the end of a name
    const at = ta.selectionStart, fixed = T.gershayim(ta.value); if (fixed !== ta.value) { ta.value = fixed; ta.setSelectionRange(at, at); }
    clearTimeout(hush); hush = setTimeout(() => { hush = 0; paint(); fault(); }, 1100); on.change(ta.value); caret(true);
  };
  for (const t of ['pointerdown', 'mousedown']) chips.addEventListener(t, e => { if (e.target.closest('button') && t === 'mousedown') e.preventDefault(); });
  chips.addEventListener('click', e => { const b = e.target.closest('button'); if (b) take(+b.dataset.i); });
  ta.addEventListener('input', typed);
  // another map put in the place of the whole text can come in another way of writing
  ta.addEventListener('paste', e => { const t = e.clipboardData ? e.clipboardData.getData('text/plain') : '', all = !ta.value.trim() || (!ta.selectionStart && ta.selectionEnd === ta.value.length); if (all && on.paste && on.paste(t)) e.preventDefault(); });
  document.addEventListener('selectionchange', () => { if (document.activeElement === ta) caret(); });
  ta.addEventListener('focus', () => { here = 0; caret(); if (on.focus) on.focus(true); }); ta.addEventListener('blur', () => { offers(); if (on.focus) on.focus(false); });
  let free = false; // Escape gives Tab back to the keyboard user
  ta.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key.toLowerCase() === 'z' || e.code === 'KeyZ')) { e.preventDefault(); on.undo(e.shiftKey); return; }
    if (e.key === 'Escape') { free = true; return; }
    if (e.key === 'Tab' && !e.shiftKey && !free && offer && offer.items.length && /\S/.test(ta.value.slice(ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1, ta.selectionStart))) { e.preventDefault(); take(0); return; }
    free = false;
  });
  function go(n, { focus, flash } = {}) {
    const d = back.children[n - 1]; if (!d) return; here = n;
    const y = d.offsetTop, h = box.clientHeight; if (y < box.scrollTop + 40 || y + d.offsetHeight > box.scrollTop + h - 40) box.scrollTo({ top: Math.max(0, y - h * .35), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (focus) { const L = ta.value.split('\n'), end = L.slice(0, n).join('\n').length; ta.focus({ preventScroll: true }); ta.setSelectionRange(end, end); }
    paint(); if (flash) { d.classList.remove('flash'); void d.offsetWidth; d.classList.add('flash'); }
  }
  return {
    lock(v) { if (ta.readOnly !== v) { ta.readOnly = v; offers(); } },
    // text from elsewhere: the caret stays with the words it stands in, whatever was put in or taken out before them
    set(text) {
      const was = ta.value; if (was === text) { paint(); return; } const n = Math.min(was.length, text.length); let i = 0, j = 0; while (i < n && was[i] === text[i]) i++; while (j < n - i && was[was.length - 1 - j] === text[text.length - 1 - j]) j++;
      const to = pos => (pos <= i ? pos : pos >= was.length - j ? text.length - (was.length - pos) : Math.min(pos, text.length - j)), a = to(ta.selectionStart), b = to(ta.selectionEnd); ta.value = text; ta.setSelectionRange(a, b); paint(); offers();
    },
    info(e, m = {}) { errors = e; marks = m; paint(); fault(); },
    go, paint, get line() { return back.children[here - 1]; }, get text() { return ta.value; }, get active() { return document.activeElement === ta; }, blur: () => ta.blur(), focus: () => ta.focus(),
  };
}
