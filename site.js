/* ALIBI landing page. The page reads fine without this file; it adds the eyes and the interrogation. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  function all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    if (tag === 'button') n.type = 'button';
    return n;
  }

  /* ---- Eyes: they follow a mouse, and wander on touch. ---- */
  var suspects = all('.sus').filter(function (s) { return !s.hasAttribute('data-fixed'); });
  var seen = new Set();
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.isIntersecting ? seen.add(e.target) : seen.delete(e.target); });
    });
    suspects.forEach(function (s) { io.observe(s); });
  }
  function gaze(s, x, y) { s.style.setProperty('--gx', x.toFixed(2)); s.style.setProperty('--gy', y.toFixed(2)); }

  var mouse = null, queued = false, lastMove = 0;
  function follow() {
    queued = false;
    if (!mouse) return;
    seen.forEach(function (s) {
      var r = s.getBoundingClientRect(), k = r.width / s.viewBox.baseVal.width;
      var flip = s.hasAttribute('data-flip');
      var ex = r.left + r.width / 2, ey = flip ? r.bottom - 134 * k : r.top + (50 - s.viewBox.baseVal.y) * k;
      var dx = mouse.x - ex, dy = mouse.y - ey, d = Math.hypot(dx, dy) || 1, f = Math.min(1, d / 90) / d;
      gaze(s, dx * f * (flip ? -1 : 1), dy * f * (flip ? -1 : 1));
    });
  }
  addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch' || calm.matches) return;
    mouse = { x: e.clientX, y: e.clientY }; lastMove = Date.now();
    if (!queued) { queued = true; requestAnimationFrame(follow); }
  }, { passive: true });

  var looks = [-1, -.85, 0, .85, 1], heights = [-.35, 0, .15, .4];
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  setInterval(function () {
    if (calm.matches || document.hidden) return;
    seen.forEach(function (s) {
      var roll = Math.random();
      if (roll < .14) {
        s.style.setProperty('--lid', 1);
        setTimeout(function () { s.style.removeProperty('--lid'); }, 130);
      } else if (roll < .5 && Date.now() - lastMove > 2500) gaze(s, pick(looks), pick(heights));
    });
  }, 700);

  /* Poke a suspect in the title and it jumps. */
  all('.logo .sus').forEach(function (s) {
    s.addEventListener('click', function () {
      s.dataset.mood = 'shocked';
      setTimeout(function () { s.dataset.mood = 'flat'; }, 900);
    });
  });

  /* ---- The interrogation ---- */
  var room = document.getElementById('interrogation');
  if (!room) return;
  doc.classList.add('js');

  var rounds = all('.round', room), desk = room.querySelector('.desk');
  var cells = { dave: room.querySelector('.cell.dave'), tess: room.querySelector('.cell.tess') };
  var names = { dave: 'Big Dave', tess: 'Tess' };
  var live = el('p', 'sr'); live.setAttribute('role', 'status'); room.appendChild(live);
  var tally = el('p', 'tally'), tray = el('div', 'tray');
  desk.appendChild(tray); desk.appendChild(tally);
  var now = 0, holes = 0, touched = false;

  function mood(who, m) { cells[who].querySelector('.sus').dataset.mood = m; }
  function light(who) {
    ['dave', 'tess'].forEach(function (w) { cells[w].classList.toggle('off', who !== w && who !== 'both'); });
  }
  function say(t) { live.textContent = t; }
  function focus(n) { if (touched && n) n.focus({ preventScroll: true }); }
  function count() { tally.textContent = 'Question ' + (now + 1) + ' of ' + rounds.length + '. Holes in the story: ' + holes; }

  function open(i) {
    now = i;
    rounds.forEach(function (r, n) { r.classList.toggle('on', n === i); });
    var r = rounds[i], hit = r.querySelector('.hit');
    hit.classList.remove('in');
    hit.setAttribute('aria-hidden', 'true');
    light(null); mood('dave', 'flat'); mood('tess', 'flat');
    all('.ask', r).forEach(function (b) { b.remove(); });
    all('.ans', r).forEach(function (a) {
      var who = a.dataset.who, b = el('button', 'btn ask ink', 'Ask ' + names[who]);
      a.classList.add('wait');
      b.addEventListener('click', function () { touched = true; ask(a, b); });
      a.appendChild(b);
    });
    tray.replaceChildren(rubber('Contradiction', 'no', 'var(--red)'), rubber('Checks out', 'yes', 'var(--felt)'));
    count();
  }

  function ask(a, b) {
    var who = a.dataset.who;
    b.remove(); a.classList.remove('wait');
    light(who); mood(who, 'nervous');
    say(names[who] + ' says: ' + a.querySelector('.said').textContent);
    var other = rounds[now].querySelector('.ask');
    if (other) return focus(other);
    all('.rubber', tray).forEach(function (s) { s.disabled = false; });
    focus(tray.querySelector('.rubber'));
  }

  function rubber(label, kind, colour) {
    var b = el('button', 'rubber');
    b.disabled = true; b.style.setProperty('--k', colour);
    b.appendChild(el('i')); b.appendChild(el('span', '', label));
    b.addEventListener('click', function () { touched = true; stamp(label, kind); });
    return b;
  }

  function stamp(label, kind) {
    var r = rounds[now], hit = r.querySelector('.hit'), ink = hit.querySelector('.stamp');
    ink.textContent = label;
    ink.classList.toggle('green', kind === 'yes');
    hit.classList.add('in'); hit.removeAttribute('aria-hidden');
    light('both');
    if (kind === 'no') { holes++; mood('dave', 'shocked'); mood('tess', 'shocked'); } else { mood('dave', 'happy'); mood('tess', 'smug'); }
    if (!calm.matches) {
      desk.classList.remove('thud'); void desk.offsetWidth; desk.classList.add('thud');
      if (navigator.vibrate) navigator.vibrate(35);
    }
    var note = r.dataset[kind], last = now === rounds.length - 1;
    var box = el('div', 'after'), next = el('button', 'btn yellow', last ? 'Hear the verdict' : 'Next question');
    next.addEventListener('click', function () { last ? verdict() : (open(now + 1), focus(rounds[now].querySelector('.ask'))); });
    box.appendChild(el('p', '', note)); box.appendChild(next);
    tray.replaceChildren(box);
    count(); say('Stamped: ' + label + '. ' + note); focus(next);
  }

  function verdict() {
    var guilty = holes >= 2, v = el('div', 'verdict' + (guilty ? '' : ' long'));
    var h = el('h3', '', guilty ? 'Guilty' : 'Not guilty'); h.tabIndex = -1;
    var many = holes === 1 ? '1 hole' : holes + ' holes';
    v.appendChild(h);
    v.appendChild(el('p', '', guilty ? many + ' in the story. Big Dave and Tess are going away for this.'
      : holes ? '1 hole is not enough. They are free to go, and so is the penguin.' : 'A flawless story. Everybody should be worried.'));
    v.appendChild(el('p', '', 'In the game the whole table votes, and it takes holes to back it up.'));
    var go = el('div', 'go'), play = el('a', 'btn ' + (guilty ? 'yellow' : ''), 'Play it now'), again = el('button', 'again', 'Question them again');
    play.href = 'play/';
    again.addEventListener('click', function () {
      v.remove(); desk.hidden = false; room.classList.remove('guilty', 'walk'); holes = 0; open(0);
      focus(rounds[0].querySelector('.ask'));
    });
    go.appendChild(play); go.appendChild(again); v.appendChild(go);
    desk.hidden = true; light('both');
    room.classList.add(guilty ? 'guilty' : 'walk');
    mood('dave', guilty ? 'sad' : 'happy'); mood('tess', guilty ? 'shocked' : 'smug');
    room.insertBefore(v, live);
    h.focus({ preventScroll: true });
    room.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  open(0);
})();
