// Pure pitch / staff math. No DOM, no side effects.
// Reference: "Tongue Control" (references/tongue-control.pdf)

const DIATONIC_SEMITONES = [0, 2, 4, 5, 7, 9, 11]; // C D E F G A B
const NOTE_LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const PITCH_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

// Two things are counted in diatonic steps and must not be confused:
//
//   position - where the note sits on the staff, always measured as if the clef
//              were treble (0 = middle C on a ledger below, 2 = bottom line).
//              MIN_STEP..MAX_STEP is the writable range: F3..C6 in treble.
//   step     - the written pitch. position + the clef's offset.
//
// The tongue arch is driven by *position* (how high the note sits in your own
// instrument's register), the audio by the concert pitch (step + the
// instrument's transposition). For a treble-clef player they only differ by the
// transposition; in bass clef they differ by a twelfth as well.
const MIN_STEP = -4;
const MAX_STEP = 14;

// Same staff line, a twelfth apart: bottom line is E4 in treble, G2 in bass.
const CLEF_OFFSET = { treble: 0, bass: -12 };
const CLEF_OFFSETS = Object.values(CLEF_OFFSET);
const STEP_MIN = MIN_STEP + Math.min(...CLEF_OFFSETS);
const STEP_MAX = MAX_STEP + Math.max(...CLEF_OFFSETS);

// Notes per beat: quarter, eighths, eighth triplet, sixteenths.
const DIVISIONS = [1, 2, 3, 4];

// A slot in a bar holds one of three things: a written step (a note starts
// here), null (a rest), or HELD - the note before it is still sounding. HELD is
// how dots and ties are expressed: a note's duration is its own slot plus the
// HELD run after it, and how that duration is *written* (dotted, or two notes
// tied) falls out of the value table in notation.js.
const HELD = '-';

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

/** Name of any midi note, flats only - band keys are flat-heavy. */
function midiToName(midi) {
  return PITCH_NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
}

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Tongue arch for a staff position, 0 (flat "ah") .. 1 (high "ee"). */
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

  // clef: the same staff position is a twelfth lower in bass clef
  eq(stepToName(2 + CLEF_OFFSET.treble), 'E4', 'bottom line, treble');
  eq(stepToName(2 + CLEF_OFFSET.bass), 'G2', 'bottom line, bass');
  eq(stepToName(10 + CLEF_OFFSET.bass), 'A3', 'top line, bass');
  eq(STEP_MIN, -16, 'lowest writable step is F3 in bass clef');
  eq(STEP_MAX, 14, 'highest writable step is C6 in treble clef');

  // transposition: written C4 on each instrument key -> concert pitch
  eq(midiToName(stepToMidi(0) + 0), 'C4', 'no transposition');
  eq(midiToName(stepToMidi(0) + -2), 'B♭3', 'B♭ instrument (trumpet)');
  eq(midiToName(stepToMidi(0) + -7), 'F3', 'F instrument (horn)');
  eq(midiToName(stepToMidi(0) + -14), 'B♭2', 'B♭ instrument, low octave (euphonium T.C.)');

  console.log('music.js self-check done');
}
