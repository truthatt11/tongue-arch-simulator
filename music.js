// Pure pitch / staff math. No DOM, no side effects.
// Reference: "Tongue Control" (references/tongue-control.pdf)

const DIATONIC_SEMITONES = [0, 2, 4, 5, 7, 9, 11]; // C D E F G A B
const NOTE_LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

// Diatonic steps counted from middle C (C4 = 0). Staff range: F3 .. C6.
const MIN_STEP = -4;
const MAX_STEP = 14;

const LOW_MIDI = 53; // F3  -> flattest tongue ("ah")
const HIGH_MIDI = 84; // C6 -> highest arch ("ee")

// ponytail: the one calibration knob. <1 makes the arch rise faster in the low
// register, per the PDF: "rise of tongue is more pronounced between tones in the
// lower register ... positions closer together" up high. Raise toward 1.0 for a
// linear feel, lower it if your low register wants to flatten out sooner.
const ARCH_CURVE = 0.7;

// The PDF's vowel ladder from lowest to highest tone.
const VOWELS = [
  { max: 0.18, label: 'ah', word: 'as in "father"' },
  { max: 0.36, label: 'a', word: 'as in "mat"' },
  { max: 0.54, label: 'e', word: 'as in "met"' },
  { max: 0.72, label: 'ay', word: 'as in "mate"' },
  { max: 0.88, label: 'i', word: 'as in "mit"' },
  { max: Infinity, label: 'ee', word: 'as in "feet"' },
];

function floorDiv(a, b) {
  return Math.floor(a / b);
}

function stepToMidi(step) {
  const octave = floorDiv(step, 7);
  const degree = step - octave * 7;
  return 60 + octave * 12 + DIATONIC_SEMITONES[degree];
}

function stepToName(step) {
  const octave = floorDiv(step, 7);
  return NOTE_LETTERS[step - octave * 7] + (4 + octave);
}

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Tongue arch for a diatonic step, 0 (flat "ah") .. 1 (high "ee"). */
function archForStep(step) {
  const midi = stepToMidi(step);
  const x = (midi - LOW_MIDI) / (HIGH_MIDI - LOW_MIDI);
  return Math.pow(Math.min(1, Math.max(0, x)), ARCH_CURVE);
}

function vowelForArch(arch) {
  return VOWELS.find((v) => arch <= v.max);
}

// One runnable check: open index.html?test and watch the console.
if (typeof location !== 'undefined' && location.search.includes('test')) {
  const eq = (a, b, msg) => console.assert(a === b, msg, a, '!==', b);
  eq(stepToMidi(0), 60, 'C4');
  eq(stepToMidi(14), 84, 'C6');
  eq(stepToMidi(-4), 53, 'F3');
  eq(stepToMidi(10), 77, 'F5');
  eq(stepToName(0), 'C4', 'name C4');
  eq(stepToName(-4), 'F3', 'name F3');
  eq(stepToName(13), 'B5', 'name B5');
  eq(archForStep(MIN_STEP), 0, 'lowest note is flat');
  eq(archForStep(MAX_STEP), 1, 'highest note is fully arched');
  console.assert(
    archForStep(2) - archForStep(-4) > archForStep(14) - archForStep(8),
    'arch must rise faster in the low register than the high one'
  );
  console.assert(Math.abs(midiToFreq(69) - 440) < 1e-9, 'A4 = 440Hz');
  eq(vowelForArch(0).label, 'ah', 'flat = ah');
  eq(vowelForArch(1).label, 'ee', 'arched = ee');
  console.log('music.js self-check done');
}
