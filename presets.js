// Built-in practice bars. The first one is what the page opens with.
//
// Stored as staff *positions*, not written pitches, so a preset looks the same
// in either clef and stays on the staff - loadPreset() converts them with the
// clef in force. Everything else (instrument, clef) is left alone: picking a
// preset should not undo the player's own setup.

const beat = (div, ...steps) => ({ div, steps });
const quarters = (...positions) => positions.map((p) => beat(1, p));
const chunk = (div, list) => Array.from(
  { length: list.length / div },
  (_, i) => beat(div, ...list.slice(i * div, (i + 1) * div)),
);
/** dotted eighth + sixteenth, one beat */
const dotted = (long, short) => beat(4, long, HELD, HELD, short);

const PRESETS = [
  {
    name: '法輪大法好',
    tempo: 110,
    keySig: 0,
    beats: [
      { div: 1, steps: [7] },
      { div: 4, steps: [HELD, HELD, 7, 7] },
      { div: 3, steps: [7, 4, 7] },
      { div: 3, steps: [8, 7, 8] },
      { div: 1, steps: [9] },
      { div: 4, steps: [HELD, HELD, 9, 9] },
      { div: 3, steps: [9, 8, 9] },
      { div: 3, steps: [10, 9, 10] },
      { div: 1, steps: [11] },
      { div: 4, steps: [HELD, HELD, 11, 11] },
      { div: 2, steps: [11, 4] },
      { div: 2, steps: [5, 6] },
      { div: 2, steps: [7, null] }
    ]
  },
  {
    name: '法鼓法號震十方',
    tempo: 110,
    keySig: 0,
    beats: [
      { div: 1, steps: [4] },
      { div: 2, steps: [4, 2] },
      { div: 2, steps: [0, 0] },
      { div: 2, steps: [1, 2] },
      { div: 1, steps: [4] },
      { div: 1, steps: [9] },
      { div: 1, steps: [7] },
      { div: 1, steps: [HELD] },
    ]
  },
  {
    name: '法輪聖王',
    tempo: 110,
    keySig: 1,
    beats: [
      { div: 2, steps: [4, 4] },
      { div: 1, steps: [11] },
      { div: 1, steps: [11] },
      { div: 1, steps: [HELD] },
      { div: 4, steps: [10, HELD, HELD, 9] },
      { div: 2, steps: [6, 7] },
      { div: 1, steps: [8] },
      { div: 1, steps: [HELD] },
      { div: 2, steps: [9, 9] },
      { div: 2, steps: [8, 9] },
      { div: 2, steps: [8, 4] },
      { div: 2, steps: [8, 6] },
      { div: 1, steps: [5] },
      { div: 1, steps: [HELD] },
      { div: 1, steps: [HELD] },
      { div: 1, steps: [HELD] },
    ]
  },
  {
    name: '神聖的歌',
    tempo: 110,
    keySig: 1,
    beats: [
      { div: 4, steps: [5, HELD, HELD, 5] },
      { div: 2, steps: [5, 6] },
      { div: 2, steps: [8, 6] },
      { div: 2, steps: [5, 4] },
      { div: 2, steps: [2, 4] },
      { div: 1, steps: [5] },
      { div: 4, steps: [6, HELD, HELD, 5] },
      { div: 2, steps: [6, 8] },
      { div: 4, steps: [11, HELD, 9, 11] },
      { div: 1, steps: [8] },
      { div: 2, steps: [9, 11] },
      { div: 1, steps: [8] },
      { div: 2, steps: [6, 5] },
      { div: 2, steps: [6, 9] },
      { div: 1, steps: [8] },
      { div: 1, steps: [null] },
    ]
  },
  {
    name: '凱旋',
    tempo: 110,
    keySig: 1,
    beats: [
      { div: 1, steps: [7] },
      { div: 4, steps: [5, HELD, HELD, 6] },
      { div: 1, steps: [7] },
      { div: 1, steps: [7] },
      { div: 1, steps: [12] },
      { div: 4, steps: [11, HELD, HELD, 10] },
      { div: 1, steps: [9] },
      { div: 1, steps: [HELD] },
    ]
  },
  {
    // -3 is G3, the bottom of the trumpet's working range; 14 is C6.
    // 18 up + 17 down + one hold to round the last note off = 36 eighths.
    name: 'Range G3 – C6',
    hint: 'The whole working range and back: the arch from end to end.',
    tempo: 84,
    keySig: 0,
    beats: chunk(2, [
      -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
      13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, -1, -2, -3,
      HELD,
    ]),
  },
  // {
  //   name: 'Accidentals & rhythm',
  //   hint: 'Dots, triplets and accidentals together - the one to copy when writing your own.',
  //   tempo: 72,
  //   keySig: 0, // -7..7, sharps positive; the signature applies in every octave
  //   // Spelled out on purpose, no helpers, so this bar can be edited by hand:
  //   //   div    1 = quarter, 2 = eighths, 3 = triplet, 4 = sixteenths
  //   //   steps  staff position - 0 is middle C on a treble staff, 14 is C6,
  //   //          7 is C5; null is a rest; HELD holds the note before it, which is
  //   //          what makes dots and ties (three sixteenths = a dotted eighth)
  //   //   accs   '' none, '#' sharp, 'b' flat, 'n' natural - one per slot
  //   beats: [
  //     { div: 1, steps: [0],              accs: [''] },              // C4
  //     { div: 2, steps: [1, 2],           accs: ['#', ''] },         // D♯4  E4
  //     { div: 1, steps: [3],              accs: ['#'] },             // F♯4, dotted by
  //     { div: 2, steps: [HELD, 4],         accs: ['', ''] },          //   the hold, then G4
  //     { div: 3, steps: [5, 4, 5],        accs: ['b', '', ''] },     // triplet A♭4 G4 A4
  //     { div: 1, steps: [6],              accs: ['b'] },             // B♭4
  //     { div: 4, steps: [7, HELD, HELD, 6], accs: ['', '', '', 'n'] }, // dotted 8th C5 + 16th B♮4
  //     { div: 1, steps: [7],              accs: [''] },              // C5
  //     { div: 3, steps: [7, 8, 9],        accs: ['', '', 'b'] },     // triplet C5 D5 E♭5
  //     { div: 2, steps: [10, 9],          accs: ['#', ''] },         // F♯5  E5
  //     { div: 1, steps: [11],             accs: [''] },              // G5
  //     { div: 4, steps: [11, HELD, HELD, 10], accs: ['', '', '', '#'] }, // dotted 8th G5 + 16th F♯5
  //     { div: 1, steps: [9],              accs: [''] },              // E5
  //     { div: 3, steps: [7, 6, 5],        accs: ['', 'b', ''] },     // triplet C5 B♭4 A4
  //     { div: 1, steps: [4],              accs: [''] },              // G4, held into
  //     { div: 1, steps: [HELD],            accs: [''] },              //   a half note
  //   ],
  // },
];

const presetSel = document.getElementById('preset');
const presetHint = document.getElementById('presetHint');

function loadPreset(preset) {
  loadPiece({
    instrument: instrumentSel.value,
    clef,
    keySig: preset.keySig || 0,
    tempo: preset.tempo,
    beats: preset.beats.map((b) => ({
      div: b.div,
      steps: b.steps.map((s) => (typeof s === 'number' ? stepOf(s) : s)),
      accs: b.accs ? b.accs.slice() : Array(b.div).fill(''),
    })),
  });
  presetHint.textContent = preset.hint || '';
  presetHint.hidden = !preset.hint; // no hint, no gap next to the picker
}

PRESETS.forEach((preset, i) => {
  presetSel.appendChild(Object.assign(document.createElement('option'), {
    value: String(i),
    textContent: preset.name,
  }));
});

presetSel.addEventListener('change', () => loadPreset(PRESETS[Number(presetSel.value)]));
loadPreset(PRESETS[0]);

// One runnable check: hand-written bars rot quietly, so verify the shape.
if (location.search.includes('test')) {
  PRESETS.forEach(({ name, keySig, beats: bars }) => {
    console.assert(bars.length >= 1 && bars.length <= BEATS_MAX,
      `${name}: has ${bars.length} beats, want 1..${BEATS_MAX}`);
    console.assert(bars[0].steps[0] !== HELD, `${name}: starts with a hold and nothing to hold`);
    console.assert(
      keySig === undefined || (Number.isInteger(keySig) && keySig >= KEY_MIN && keySig <= KEY_MAX),
      `${name}: ${keySig} is not a key signature`
    );
    bars.forEach((b, i) => {
      console.assert(DIVISIONS.includes(b.div), `${name} beat ${i}: bad division ${b.div}`);
      console.assert(b.steps.length === b.div, `${name} beat ${i}: ${b.steps.length} steps for div ${b.div}`);
      console.assert(!b.accs || b.accs.length === b.div, `${name} beat ${i}: accs do not match div ${b.div}`);
      b.steps.forEach((s) => console.assert(
        s === null || s === HELD || (Number.isInteger(s) && s >= MIN_STEP && s <= MAX_STEP),
        `${name} beat ${i}: ${s} is off the staff`
      ));
      (b.accs || []).forEach((a) => console.assert(
        a in ACCIDENTALS, `${name} beat ${i}: "${a}" is not an accidental`
      ));
    });
  });
  console.log('presets.js self-check done');
}
