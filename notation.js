// Pure notation drawing. Durations -> how a note looks, plus the SVG bits that
// draw it. Knows nothing about clefs, beats or the current bar - callers pass
// coordinates. Names here are globals (see the note at the top of staff.js).

const EPS = 1e-6;

// A duration in beats (a quarter = 1 beat) -> how it is written. Longest first;
// splitDuration() walks this in order.
const NOTE_VALUES = [
  { beats: 4, beams: 0, dots: 0, hollow: true, stem: false }, // whole
  { beats: 3, beams: 0, dots: 1, hollow: true, stem: true }, // dotted half
  { beats: 2, beams: 0, dots: 0, hollow: true, stem: true }, // half
  { beats: 1.5, beams: 0, dots: 1, hollow: false, stem: true }, // dotted quarter
  { beats: 1, beams: 0, dots: 0, hollow: false, stem: true }, // quarter
  { beats: 0.75, beams: 1, dots: 1, hollow: false, stem: true }, // dotted eighth
  { beats: 2 / 3, beams: 0, dots: 0, hollow: false, stem: true }, // triplet quarter
  { beats: 0.5, beams: 1, dots: 0, hollow: false, stem: true }, // eighth
  { beats: 0.375, beams: 2, dots: 1, hollow: false, stem: true }, // dotted sixteenth
  { beats: 1 / 3, beams: 1, dots: 0, hollow: false, stem: true }, // triplet eighth
  { beats: 0.25, beams: 2, dots: 0, hollow: false, stem: true }, // sixteenth
];

// Rests are drawn, not typed: the Unicode rest glyphs (U+1D13D..F) are missing
// from the usual system fonts and come out as tofu, unlike the clefs.
const REST_Y = 84; // middle line - rests hang there whatever their value

/** Split a duration into written values, longest first. Anything the table
 *  cannot express exactly comes back as several values to be tied together;
 *  a remainder that fits nothing at all is dropped (see the guard). */
function splitDuration(beats) {
  const parts = [];
  let left = beats;
  while (left > EPS && parts.length < 8) {
    const value = NOTE_VALUES.find((v) => v.beats <= left + EPS);
    if (!value) break; // shorter than a sixteenth: not writable here
    parts.push(value);
    left -= value.beats;
  }
  return parts.length ? parts : [NOTE_VALUES[NOTE_VALUES.length - 1]];
}

function svgEl(tag, attrs = {}, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

function drawHead(cx, cy, hollow) {
  return svgEl('ellipse', {
    cx, cy, rx: 7, ry: 5.2,
    transform: `rotate(-20 ${cx} ${cy})`,
    class: hollow ? 'head hollow' : 'head',
  });
}

function drawDots(cx, cy, count) {
  // dots sit in the space to the right of the head, nudged off a staff line
  const onLine = Math.round((cy - 60) / 6) % 2 === 0;
  return Array.from({ length: count }, (_, i) => svgEl('circle', {
    cx: cx + 12 + i * 5, cy: onLine ? cy - 3 : cy, r: 1.8, class: 'dot',
  }));
}

/** One rest per empty slot, so its value is always the beat's division.
 *  ponytail: consecutive rests are not merged into longer ones - four quarter
 *  rests where a whole rest would do is legal, just wordy. Merge if it grates. */
function drawRest(cx, div) {
  const g = svgEl('g', { class: 'rest', transform: `translate(${cx.toFixed(1)},${REST_Y})` });

  if (div === 1) { // quarter: the zigzag with its hook
    g.appendChild(svgEl('path', { d: 'M-3.5,-11 L3,-4.5 L-2.5,0.5 L3.5,6.5', class: 'rest-stroke' }));
    g.appendChild(svgEl('path', {
      d: 'M3.5,6.5 C0.5,5.2 -2.4,6.4 -2.4,9 C-2.4,10.8 -0.6,11.6 1,10.8', class: 'rest-hook',
    }));
    return g;
  }

  const flags = div === 4 ? 2 : 1; // eighth (also inside a triplet), or sixteenth
  const top = div === 4 ? -9 : -7;
  const bottom = div === 4 ? 9 : 7;
  g.appendChild(svgEl('path', { d: `M3.2,${top} L-2.4,${bottom}`, class: 'rest-stem' }));
  for (let i = 0; i < flags; i++) {
    g.appendChild(svgEl('circle', { cx: 0.9 - i * 1.9, cy: top + 1.5 + i * 5.4, r: 2.4, class: 'rest-blob' }));
  }
  return g;
}

// ♯ ♭ ♮ live in Miscellaneous Symbols, which system fonts do have - unlike the
// rests. Sizes differ because the three glyphs are not drawn to one height.
const ACCIDENTAL_GLYPHS = { '#': '♯', b: '♭', n: '♮' };
const ACCIDENTAL_SIZE = { '#': 19, b: 22, n: 19 };
// glyph centre -> text baseline; measured against the staff lines, not guessed
const ACCIDENTAL_DY = { '#': 7.2, b: 7, n: 7.2 };
const ACCIDENTAL_W = 9; // how much room one takes in a key signature

function drawAccidental(cx, cy, acc, className = 'accidental') {
  return svgEl('text', {
    x: cx.toFixed(1),
    y: (cy + ACCIDENTAL_DY[acc]).toFixed(1),
    'font-size': ACCIDENTAL_SIZE[acc],
    class: className,
  }, ACCIDENTAL_GLYPHS[acc]);
}

/** Tie arc between two noteheads, curving away from the stems. */
function drawTie(x1, x2, cy, up) {
  const dir = up ? 1 : -1;
  const y = cy + dir * 8;
  return svgEl('path', {
    d: `M${x1.toFixed(1)},${y.toFixed(1)} Q${((x1 + x2) / 2).toFixed(1)},${(y + dir * 9).toFixed(1)} ${x2.toFixed(1)},${y.toFixed(1)}`,
    class: 'tie',
  });
}
