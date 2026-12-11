/* Panel section nav: one row you can swipe, with the open section marked.
   Kept in its own file so the nav stays separate from the panel's data code. */
(function () {
  var nav = document.getElementById('panelNav');
  var track = document.getElementById('panelNavTrack');
  if (!nav || !track) return;

  function items() { return [].slice.call(track.querySelectorAll('[data-tab]')); }

  function mark(name) {
    items().forEach(function (b) {
      if (b.getAttribute('data-tab') === name) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
  }

  function openTab() {
    var s = document.querySelector('#appView section[id^="tab-"]:not([hidden])');
    return s ? s.id.slice(4) : '';
  }

  /* Show a soft edge only on a side that still has more items past it. */
  function edges() {
    var max = track.scrollWidth - track.clientWidth;
    var x = Math.abs(track.scrollLeft);
    nav.classList.toggle('fade-start', max > 2 && x > 2);
    nav.classList.toggle('fade-end', max > 2 && x < max - 2);
  }

  function reveal(btn) {
    var t = track.getBoundingClientRect();
    var b = btn.getBoundingClientRect();
    if (b.left < t.left - 1 || b.right > t.right + 1) {
      btn.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
  }

  track.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-tab]') : null;
    if (!b || !track.contains(b)) return;
    mark(b.getAttribute('data-tab'));
    reveal(b);
    setTimeout(edges, 350);
  });

  track.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    var list = items();
    var i = list.indexOf(document.activeElement);
    if (i < 0) return;
    var rtl = getComputedStyle(track).direction === 'rtl';
    var step = (e.key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1);
    var next = list[i + step];
    if (next) { e.preventDefault(); next.focus(); reveal(next); }
  });

  track.addEventListener('scroll', edges, { passive: true });
  window.addEventListener('resize', edges);
  mark(openTab());
  edges();
})();
