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

// --- key signatures and accidentals ------------------------------------
// A step is a *letter* on the staff; how many semitones it is actually shifted
// comes from the key signature, or from a per-note accidental that overrides it.
// Key signature: sharps positive, flats negative, -7..7.
const KEY_MIN = -7;
const KEY_MAX = 7;
const SHARP_DEGREES = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E B - the order they are written
const FLAT_DEGREES = [6, 2, 5, 1, 4, 0, 3]; // B E A D G C F

// '' means "whatever the key signature says"; the rest override it.
const ACCIDENTALS = { '': null, '#': 1, b: -1, n: 0 };

const degreeOf = (step) => step - floorDiv(step, 7) * 7;

function keyAlteration(keySig, degree) {
  if (keySig > 0) return SHARP_DEGREES.slice(0, keySig).includes(degree) ? 1 : 0;
  if (keySig < 0) return FLAT_DEGREES.slice(0, -keySig).includes(degree) ? -1 : 0;
  return 0;
}

/** Semitones this note sits away from its plain letter. */
function alterationOf(step, acc, keySig) {
  const explicit = ACCIDENTALS[acc];
  return explicit === null || explicit === undefined
    ? keyAlteration(keySig, degreeOf(step))
    : explicit;
}

const LOW_MIDI = 53; // F3  -> flattest tongue ("ah")
const HIGH_MIDI = 84; // C6 -> highest arch ("ee")

// <1 makes the arch rise faster in the low register, per the PDF: "rise of
// tongue is more pronounced between tones in the lower register ... positions
// closer together" up high. Still concave at 0.85, but less so than the 0.7 it
// started at: played by ear the low and middle register wanted to sit lower,
// which also widens the whole sweep since the top is pinned. Raise it toward
// 1.0 to sit lower still, drop it back toward 0.7 to flatten out sooner.
// Both ends are fixed whatever this is - F3 is the "ah" keyframe and C6 the
// "ee" one, and going under "ah" would put the tongue through the mouth floor.
const ARCH_CURVE = 0.85;

// Above C5 the tongue keeps travelling a little past the plain "ee" keyframe -
// the top of the range wants more up-and-forward than the vowel alone gives.
// This does not touch the arch *number*, only how far along the ah -> ee shape
// it is drawn, so the readout and the vowel ladder still run 0..100%.
// HIGH_PUSH is the second calibration knob: a fraction of the whole ah -> ee
// travel, added at the very top and fading to nothing at C5. 0 turns it off.
const PUSH_FROM_MIDI = 72; // C5
const HIGH_PUSH = 0.12;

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

/** Letter + accidental + octave, e.g. stepToName(3, 1) -> "F♯4". */
function stepToName(step, alter = 0) {
  const mark = alter > 0 ? '♯'.repeat(alter) : '♭'.repeat(-alter);
  return NOTE_LETTERS[degreeOf(step)] + mark + (4 + floorDiv(step, 7));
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

// the arch value C5 lands on; above it the shape gets the extra push
const PUSH_FROM_ARCH = Math.pow(
  (PUSH_FROM_MIDI - LOW_MIDI) / (HIGH_MIDI - LOW_MIDI), ARCH_CURVE,
);

/** How far along the ah -> ee shape to draw a given arch. Identical to the arch
 *  up to C5, then runs past 1 so the top of the range keeps moving. */
function shapeTravel(arch) {
  if (arch <= PUSH_FROM_ARCH) return arch;
  return arch + HIGH_PUSH * ((arch - PUSH_FROM_ARCH) / (1 - PUSH_FROM_ARCH));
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

  // the extra push above C5 leaves everything at or below C5 exactly as it was
  const near = (a, b, msg) => console.assert(Math.abs(a - b) < 1e-9, msg, a, '!=', b);
  near(shapeTravel(0), 0, 'nothing added at the bottom');
  near(shapeTravel(archForStep(-4)), archForStep(-4), 'F3 unchanged');
  near(shapeTravel(archForStep(0)), archForStep(0), 'C4 unchanged');
  near(shapeTravel(archForStep(7)), archForStep(7), 'C5 itself unchanged');
  near(shapeTravel(1), 1 + HIGH_PUSH, 'C6 gets the whole push');
  console.assert(
    shapeTravel(archForStep(11)) > archForStep(11), 'G5 is pushed past its arch'
  );
  console.assert(
    shapeTravel(archForStep(11)) < shapeTravel(archForStep(14)),
    'and still less than C6 - the push must not fold the register over'
  );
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

  // key signatures: which letters the signature touches, in every octave
  eq(alterationOf(3, '', 0), 0, 'C major: F is natural');
  eq(alterationOf(3, '', 1), 1, 'G major: F is sharp');
  eq(alterationOf(10, '', 1), 1, 'G major: F is sharp an octave up too');
  eq(alterationOf(-4, '', 1), 1, 'G major: F is sharp below middle C too');
  eq(alterationOf(0, '', 1), 0, 'G major: C is untouched');
  eq(alterationOf(0, '', 2), 1, 'D major: C is sharp');
  eq(alterationOf(6, '', -1), -1, 'F major: B is flat');
  eq(alterationOf(2, '', -1), 0, 'F major: E is untouched');
  eq(alterationOf(2, '', -3), -1, 'E♭ major: E is flat');
  eq(keyAlteration(7, 6), 1, 'C♯ major: even B is sharp');
  eq(keyAlteration(-7, 3), -1, 'C♭ major: even F is flat');

  // accidentals override the signature, including a natural cancelling it
  eq(alterationOf(3, 'n', 1), 0, 'natural cancels the key signature');
  eq(alterationOf(3, '#', 0), 1, 'sharp in a key with none');
  eq(alterationOf(6, 'b', 0), -1, 'flat in a key with none');
  eq(alterationOf(3, 'b', 1), -1, 'flat overrides a sharp signature');

  // and they reach the pitch that actually sounds
  eq(stepToMidi(3) + alterationOf(3, '', 1), 66, 'G major F4 sounds F♯4');
  eq(stepToName(3, alterationOf(3, '', 1)), 'F♯4', 'and is named F♯4');
  eq(stepToName(6, alterationOf(6, '', -1)), 'B♭4', 'F major B4 is named B♭4');
  eq(stepToName(3, 0), 'F4', 'no alteration, no mark');
  eq(midiToName(stepToMidi(3) + alterationOf(3, '', 1) - 2), 'E4', 'written F♯ on a B♭ horn sounds E');

  console.log('music.js self-check done');
}
