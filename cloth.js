/* Cloth: everyone on Hook Me has their own woven pattern, and a match weaves two into one.

   A cloth is a short code, "colour-pattern" (for example "2-4"). Someone who hasn't chosen one
   gets a cloth worked out from their account id, so it is the same on every phone and there is
   never a person without one. It is drawn here as a tiny repeating SVG: nothing to download. */
(function () {
  // The ground, then three threads.
  const COLOURS = [
    ['Indigo', '#2B1FA0', '#F6B21B', '#FFFFFF', '#E8452C'],
    ['Rose', '#D4134F', '#FFD9E2', '#F6B21B', '#0B6B4A'],
    ['Palm', '#0B6B4A', '#F6B21B', '#FFD9E2', '#D4134F'],
    ['Sunset', '#E8452C', '#FFE6C2', '#2B1FA0', '#F6B21B'],
    ['Gold', '#F6B21B', '#2B1FA0', '#FFFFFF', '#D4134F'],
    ['Night', '#16121A', '#F6B21B', '#FFFFFF', '#E8452C'],
    ['Sky', '#0E6FB8', '#FFFFFF', '#F6B21B', '#FF8FA9'],
    ['Wine', '#6B1037', '#FF9DB2', '#F6B21B', '#FFE6C2'],
  ];
  // Each is drawn in the middle 40 of a 60 square; a, b, c are the threads.
  const PATTERNS = [
    ['Diamond', (a, b, c) => `<path d="M30 10 50 30 30 50 10 30Z" fill="${a}"/><path d="M30 20 40 30 30 40 20 30Z" fill="${c}"/>`],
    ['Pyramid', (a, b, c) => `<path d="M30 10 50 48H10Z" fill="${a}"/><path d="M30 29 40 48H20Z" fill="${c}"/>`],
    ['Arrow', (a, b, c) => `<path d="M10 28 30 10 50 28V38L30 20 10 38Z" fill="${a}"/><path d="M10 42 30 24 50 42V50L30 32 10 50Z" fill="${c}"/>`],
    ['Cross', (a, b, c) => `<path d="M23 10H37V23H50V37H37V50H23V37H10V23H23Z" fill="${a}"/><path d="M24 24H36V36H24Z" fill="${c}"/>`],
    ['Drum', (a, b, c) => `<circle cx="30" cy="30" r="20" fill="${a}"/><circle cx="30" cy="30" r="12" fill="${c}"/><circle cx="30" cy="30" r="5" fill="${b}"/>`],
    ['Steps', (a, b, c) => `<path d="M10 10H23V23H37V37H50V50H37V37H23V23H10Z" fill="${a}"/><path d="M37 10H50V23H37ZM10 37H23V50H10Z" fill="${c}"/>`],
  ];
  const CODE = new RegExp(`^[0-${COLOURS.length - 1}]-[0-${PATTERNS.length - 1}]$`);

  function fromId(id) {
    let h = 2166136261;
    for (const ch of String(id || 'hook me')) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
    return `${(h >>> 3) % COLOURS.length}-${(h >>> 11) % PATTERNS.length}`;
  }
  const of = (who) => (who && CODE.test(who.cloth || '') ? who.cloth : fromId(who && who.id));

  // One 60 square. Stripes run down it, or across it for the strips that cross in a weave.
  function square(code, across, flip) {
    const [c, p] = code.split('-').map(Number);
    let [, ground, a, b, d] = COLOURS[c];
    if (flip) [ground, a] = [a, ground];
    const lines = across
      ? `<path d="M0 2H60V5H0ZM0 55H60V58H0Z" fill="${a}"/><path d="M0 6.500H60V8H0ZM0 52H60V53.500H0Z" fill="${b}"/>`
      : `<path d="M2 0H5V60H2ZM55 0H58V60H55Z" fill="${a}"/><path d="M6.500 0H8V60H6.500ZM52 0H53.500V60H52Z" fill="${b}"/>`;
    return `<path d="M0 0H60V60H0Z" fill="${ground}"/>${lines}${PATTERNS[p][1](a, b, d)}`;
  }
  const url = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}")`;

  function paint(el, code, size = 34) {
    if (!el) return;
    el.style.backgroundImage = url(60, 60, square(code, false));
    el.style.backgroundSize = `${size}px ${size}px`;
  }

  // The same, for HTML that is written as text.
  const style = (code, size) => `background-image:${url(60, 60, square(code, false)).replace(/"/g, '&quot;')};background-size:${size}px ${size}px`;

  // Two cloths, over and under. The order comes from the ids, so both phones draw the same one.
  function weave(el, one, two, size = 30) {
    if (!el) return;
    const [first, second] = String((one && one.id) || '') <= String((two && two.id) || '') ? [one, two] : [two, one];
    const a = of(first), b = of(second), same = a.split('-')[0] === b.split('-')[0];
    const cell = (x, y, body) => `<g transform="translate(${x} ${y})">${body}</g>`;
    const down = square(a, false), across = square(b, true, same);
    const edge = '<path d="M0 0H3V60H0ZM57 0H60V60H57Z" fill="#000" fill-opacity=".28"/>';
    const under = document.createElement('span'), over = document.createElement('span');
    under.className = 'weave-across'; over.className = 'weave-down';
    under.style.backgroundImage = url(120, 120, cell(0, 0, across) + cell(60, 0, across + edge) + cell(0, 60, across + edge) + cell(60, 60, across));
    over.style.backgroundImage = url(120, 120, cell(0, 0, down) + cell(60, 60, down));
    under.style.backgroundSize = over.style.backgroundSize = `${size * 2}px ${size * 2}px`;
    el.replaceChildren(under, over);
  }

  window.Cloth = { of, fromId, paint, style, weave, COLOURS, PATTERNS, valid: (c) => CODE.test(c || '') };
})();
