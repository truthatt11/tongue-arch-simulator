// Staff input + playback. Drives setTongueToStep() from tongue.js.
//
// These are plain <script> files, so every top-level name here is a global and
// the last file loaded wins. Keep names distinct from music.js / notation.js /
// tongue.js / library.js - a clash is silent (renderNotes() used to be called
// render(), which quietly replaced tongue.js's render() and froze the tongue).
//
// A bar is as many beats as its data says - BEATS is only the length of a fresh
// one. A beat carries its own division, so eighths, triplets
// and sixteenths live next to plain quarters in the same bar:
//   beat = { div: 1|2|3|4, steps: [written step | null (rest) | HELD] }
// Most work happens on the flat slot list that slotList() derives from that.

const BEATS = 16; // beats in a fresh bar; a loaded one keeps its own length
const BEATS_MAX = 64; // a sanity bound on stored data, not a musical limit
const SLOT_X0 = 72; // where the notes start with no key signature
const KEY_X0 = 64; // where the key signature starts, just past the clef
const SLOT_W = 40;
const STAFF_TOP = 60; // y of the top line (F5 in treble)
const HALF_SPACE = 6; // one diatonic step
const MIDDLE_STEP = 6; // middle line - stems flip here
const STEM = 34;
const STEM_DX = 6.5;
const BEAM_H = 4;
const BEAM_PITCH = 7; // top-to-top spacing of the two sixteenth beams
const FLAG_W = 11; // stub beam on a lone eighth/sixteenth

// Glyph + baseline per clef. The two clefs are drawn at different sizes because
// the Unicode G and F clefs do not share a cap height.
const CLEF_GLYPHS = {
  treble: { glyph: '\u{1D11E}', y: 110, size: 66 },
  bass: { glyph: '\u{1D122}', y: 103, size: 50 }, // dots straddle the F line (y 72)
};

// Staff positions the key signature is written on, in writing order. Bass clef
// puts the whole pattern a third lower.
const KEY_SIG_POSITIONS = {
  sharp: [10, 7, 11, 8, 5, 9, 6], // F♯ on the top line, C♯ below it, ...
  flat: [6, 9, 5, 8, 4, 7, 3], // B♭ on the middle line, E♭ above it, ...
};
const KEY_SIG_CLEF_SHIFT = { treble: 0, bass: -2 };

const staffSvg = document.getElementById('staff');
const notesGroup = document.getElementById('notes');
const keyGroup = document.getElementById('keySignature');
const staffLines = [...document.querySelectorAll('#staff .hline')];
const rightBar = document.getElementById('rightBar');
const hitArea = document.getElementById('hit');
const playhead = document.getElementById('playhead');
const clefText = document.getElementById('clefGlyph');
const playBtn = document.getElementById('play');
const clearBtn = document.getElementById('clear');
const tempoInput = document.getElementById('tempo');
const tempoOut = document.getElementById('tempoOut');
const soundToggle = document.getElementById('sound');
const instrumentSel = document.getElementById('instrument');
const clefSel = document.getElementById('clef');
const keySel = document.getElementById('key');
const divisionSel = document.getElementById('division');
const accidentalSel = document.getElementById('accidental');
const noteNameEl = document.getElementById('noteName');
const concertNameEl = document.getElementById('concertName');

const emptyBeat = (div = 1) => ({ div, steps: Array(div).fill(null), accs: Array(div).fill('') });
const emptyBar = () => Array.from({ length: BEATS }, () => emptyBeat());
const copyBeat = (b) => ({ div: b.div, steps: b.steps.slice(), accs: accsOf(b) });

/** Accidentals are optional in stored data: a bar saved before they existed,
 *  or a preset that needs none, simply has no `accs`. */
const accsOf = (beat) => (beat.accs ? beat.accs.slice() : Array(beat.div).fill(''));

// presets.js replaces this with its first preset once everything has loaded
let beats = emptyBar();
let clef = clefSel.value;
let keySig = Number(keySel.value) || 0;
let playing = null; // {beat, sub, timer}

// --- geometry ----------------------------------------------------------
const clefOffset = () => CLEF_OFFSET[clef];
const positionOf = (step) => step - clefOffset(); // written pitch -> staff position
const stepOf = (position) => position + clefOffset();
const yForPosition = (position) => STAFF_TOP + 48 - (position - 2) * HALF_SPACE;
const yForStep = (step) => yForPosition(positionOf(step));
const clampPosition = (p) => Math.min(MAX_STEP, Math.max(MIN_STEP, p));

/** The key signature pushes the first note to the right. */
const keySigWidth = () => (keySig === 0 ? 0 : Math.abs(keySig) * ACCIDENTAL_W + 6);
const slotX0 = () => SLOT_X0 + keySigWidth();
const xForBeat = (beat) => slotX0() + beat * SLOT_W;
const staffEnd = () => slotX0() + beats.length * SLOT_W;

function subX(beat, div, sub) {
  const w = SLOT_W / div;
  return xForBeat(beat) + sub * w + w / 2;
}

/** The bar as one flat run of slots - what drawing and playback both walk. */
function slotList() {
  const out = [];
  beats.forEach((beat, b) => {
    const accs = accsOf(beat);
    beat.steps.forEach((value, sub) => out.push({
      b, sub, div: beat.div, value, acc: accs[sub] || '',
      len: 1 / beat.div, x: subX(b, beat.div, sub),
    }));
  });
  return out;
}

/** Semitones away from the plain letter, for a slot's note. */
const alterOf = (slot) => alterationOf(slot.value, slot.acc, keySig);

/** How long the note starting at slot i lasts, in beats, and where it ends. */
function spanOf(slots, i) {
  let end = i + 1;
  while (end < slots.length && slots[end].value === HELD) end++;
  const beats_ = slots.slice(i, end).reduce((sum, s) => sum + s.len, 0);
  return { end, beats: beats_ };
}

// --- drawing -----------------------------------------------------------
function ledgerLines(cx, position) {
  const lines = [];
  for (let p = 12; p <= position; p += 2) lines.push(p);
  for (let p = 0; p >= position; p -= 2) lines.push(p);
  return lines.map((p) => svgEl('line', {
    x1: cx - 13, y1: yForPosition(p), x2: cx + 13, y2: yForPosition(p), class: 'ledger',
  }));
}

/** One sounding note: its written value may need more than one head, tied. */
function drawSounding(slots, i, span, up, active) {
  const step = slots[i].value;
  const cy = yForStep(step);
  const g = svgEl('g', { class: 'note' + (active ? ' active' : '') });
  const heads = [];

  // only the note that starts the sound carries the accidental, and only when
  // the player asked for one - the key signature covers the rest
  if (slots[i].acc) g.appendChild(drawAccidental(slots[i].x - 14, cy, slots[i].acc));

  let p = i;
  for (const value of splitDuration(span.beats)) {
    const cx = slots[Math.min(p, span.end - 1)].x;
    heads.push({ cx, value });
    for (const line of ledgerLines(cx, positionOf(step))) g.appendChild(line);
    g.appendChild(drawHead(cx, cy, value.hollow));
    for (const dot of drawDots(cx, cy, value.dots)) g.appendChild(dot);
    // consume the slots this written value covers
    let used = 0;
    while (p < span.end && used + slots[p].len <= value.beats + EPS) used += slots[p++].len;
  }

  for (let h = 1; h < heads.length; h++) {
    g.appendChild(drawTie(heads[h - 1].cx, heads[h].cx, cy, up));
  }
  return { g, cy, heads };
}

/** Beams for one beat: level 1 spans the group, level 2+ only the runs that
 *  need it, with a hook where a run is a single note. */
function drawBeamGroup(group, up, beamY) {
  const bars = [];
  const stemX = (n) => n.cx + (up ? STEM_DX : -STEM_DX);
  const barY = (level) => (up ? beamY + level * BEAM_PITCH : beamY - BEAM_H - level * BEAM_PITCH);
  const bar = (x1, x2, level) => svgEl('rect', {
    x: Math.min(x1, x2), y: barY(level), width: Math.abs(x2 - x1), height: BEAM_H, class: 'beam',
  });

  const first = stemX(group[0]);
  const last = stemX(group[group.length - 1]);
  bars.push(group.length === 1 ? bar(first, first + FLAG_W, 0) : bar(first, last, 0));

  const maxLevel = Math.max(...group.map((n) => n.beams));
  for (let level = 1; level < maxLevel; level++) {
    let run = [];
    const flush = () => {
      if (!run.length) return;
      if (run.length > 1) bars.push(bar(stemX(run[0]), stemX(run[run.length - 1]), level));
      else {
        // hook, pointing back toward the group unless this is the first note
        const solo = stemX(run[0]);
        const inward = run[0] === group[0] ? solo + FLAG_W : solo - FLAG_W;
        bars.push(bar(solo, inward, level));
      }
      run = [];
    };
    for (const n of group) (n.beams > level ? run.push(n) : flush());
    flush();
  }
  return bars;
}

function renderNotes() {
  layoutStaff(); // the bar may have changed length
  notesGroup.textContent = '';
  const slots = slotList();

  // pass 1: stem direction per beat, from the notes that start in it
  const meanByBeat = beats.map((_, b) => {
    const steps = slots.filter((s) => s.b === b && typeof s.value === 'number');
    if (!steps.length) return MIDDLE_STEP - 1;
    return steps.reduce((sum, s) => sum + positionOf(s.value), 0) / steps.length;
  });

  // pass 2: heads, rests and stems; collect what each beat has to beam
  const groups = beats.map(() => []);
  const beamY = beats.map(() => null);

  let sounding = false; // a HELD slot with nothing in front of it is just a rest
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (slot.value === HELD) {
      if (!sounding) notesGroup.appendChild(drawRest(slot.x, slot.div));
      continue;
    }
    sounding = typeof slot.value === 'number';
    if (slot.value === null) {
      notesGroup.appendChild(drawRest(slot.x, slot.div));
      continue;
    }

    const up = meanByBeat[slot.b] < MIDDLE_STEP;
    const span = spanOf(slots, i);
    const active = playing && playing.beat === slot.b && playing.sub === slot.sub;
    const { g, cy, heads } = drawSounding(slots, i, span, up, active);
    notesGroup.appendChild(g);

    const written = heads[0].value;
    if (written.stem) {
      groups[slot.b].push({ cx: heads[0].cx, cy, beams: written.beams, g });
      beamY[slot.b] = beamY[slot.b] === null
        ? cy + (up ? -STEM : STEM)
        : (up ? Math.min(beamY[slot.b], cy - STEM) : Math.max(beamY[slot.b], cy + STEM));
    }
    // heads after the first are tied continuations: they stand alone, so they
    // get their own stem and flags rather than joining the beat's beam
    for (let h = 1; h < heads.length; h++) {
      const { stem, beams } = heads[h].value;
      if (!stem) continue;
      const sx = heads[h].cx + (up ? STEM_DX : -STEM_DX);
      const tip = cy + (up ? -STEM : STEM);
      g.appendChild(svgEl('line', { x1: sx, y1: cy, x2: sx, y2: tip, class: 'stem' }));
      for (let level = 0; level < beams; level++) {
        g.appendChild(svgEl('rect', {
          x: sx,
          y: up ? tip + level * BEAM_PITCH : tip - BEAM_H - level * BEAM_PITCH,
          width: FLAG_W, height: BEAM_H, class: 'beam',
        }));
      }
    }
  }

  // pass 3: stems to the shared beam height, then the beams themselves
  groups.forEach((group, b) => {
    if (!group.length) return;
    const up = meanByBeat[b] < MIDDLE_STEP;
    const beamed = group.filter((n) => n.beams > 0);
    for (const n of group) {
      const sx = n.cx + (up ? STEM_DX : -STEM_DX);
      const to = n.beams > 0 ? beamY[b] : n.cy + (up ? -STEM : STEM);
      n.g.appendChild(svgEl('line', { x1: sx, y1: n.cy, x2: sx, y2: to, class: 'stem' }));
    }
    if (!beamed.length) return;
    for (const barEl of drawBeamGroup(beamed, up, beamY[b])) notesGroup.appendChild(barEl);
    if (beats[b].div === 3) {
      notesGroup.appendChild(svgEl('text', {
        x: subX(b, 3, 1), y: up ? beamY[b] - 6 : beamY[b] + 15, class: 'tuplet',
      }, '3'));
    }
  });
}

function drawClef() {
  const { glyph, y, size } = CLEF_GLYPHS[clef];
  clefText.textContent = glyph;
  clefText.setAttribute('y', y);
  clefText.setAttribute('font-size', size);
}

function drawKeySignature() {
  keyGroup.textContent = '';
  const acc = keySig > 0 ? '#' : 'b';
  const shift = KEY_SIG_CLEF_SHIFT[clef];
  const positions = KEY_SIG_POSITIONS[keySig > 0 ? 'sharp' : 'flat'].slice(0, Math.abs(keySig));
  positions.forEach((position, i) => {
    keyGroup.appendChild(drawAccidental(
      KEY_X0 + i * ACCIDENTAL_W, yForPosition(position + shift), acc, 'accidental key',
    ));
  });
}

/** The staff stretches to fit the bar's length and its key signature, and the
 *  viewBox follows so a long bar scales down instead of running off the edge. */
function layoutStaff() {
  const end = staffEnd();
  for (const line of staffLines) line.setAttribute('x2', end);
  rightBar.setAttribute('x1', end);
  rightBar.setAttribute('x2', end);
  hitArea.setAttribute('width', end - 20);
  staffSvg.setAttribute('viewBox', `0 22 ${end + 20} 142`);
}

// --- readout -----------------------------------------------------------
function transposition() {
  const opt = instrumentSel.selectedOptions[0];
  return (opt && Number(opt.dataset.transpose)) || 0;
}

const concertMidi = (step, alter) => stepToMidi(step) + alter + transposition();

let shownStep = null;
let shownAcc = '';

function showNote(step, acc = '') {
  shownStep = step;
  shownAcc = acc;
  if (step === null) {
    noteNameEl.textContent = '—';
    concertNameEl.textContent = '—';
    return;
  }
  const alter = alterationOf(step, acc, keySig);
  noteNameEl.textContent = stepToName(step, alter);
  concertNameEl.textContent = midiToName(concertMidi(step, alter));
}

/** Everything a note triggers: tongue from the staff position, sound from the
 *  concert pitch (key signature and accidental included), readout from both. */
function soundNote(step, acc, seconds) {
  setTongueToStep(positionOf(step));
  showNote(step, acc);
  playTone(step, acc, seconds);
}

// --- input -------------------------------------------------------------
function hitFromEvent(evt) {
  const pt = staffSvg.createSVGPoint();
  pt.x = evt.clientX;
  pt.y = evt.clientY;
  const p = pt.matrixTransform(staffSvg.getScreenCTM().inverse());
  const beat = Math.floor((p.x - slotX0()) / SLOT_W);
  if (beat < 0 || beat >= beats.length) return null;

  const div = Number(divisionSel.value);
  const within = (p.x - xForBeat(beat)) / SLOT_W;
  const sub = Math.min(div - 1, Math.max(0, Math.floor(within * div)));
  const position = clampPosition(Math.round((STAFF_TOP + 48 - p.y) / HALF_SPACE) + 2);
  return { beat, sub, div, step: stepOf(position), acc: accidentalSel.value };
}

const withBeat = (index, beat) => beats.map((b, i) => (i === index ? beat : b));

/** Write one slot, and drop any HELD run that used to belong to it. */
function setSlot(beat, sub, div, value, acc) {
  const redivide = beats[beat].div !== div;
  const base = redivide ? Array(div).fill(null) : beats[beat].steps;
  const baseAccs = redivide ? Array(div).fill('') : accsOf(beats[beat]);
  const orphaned = (s, i) => i > sub && s === HELD && base[sub] !== HELD;

  return withBeat(beat, {
    div,
    steps: base.map((s, i) => (i === sub ? value : (orphaned(s, i) ? null : s))),
    accs: baseAccs.map((a, i) => (i === sub ? acc : (orphaned(base[i], i) ? '' : a))),
  });
}

/** Shift-click: stretch the note that owns this slot up to here, or cut it
 *  back if the click lands inside its own tail. Never eats another note. */
function extendTo(beat, sub) {
  const slots = slotList();
  const target = slots.findIndex((s) => s.b === beat && s.sub === sub);
  if (target < 0) return null;

  // the note that owns this slot: the nearest one at or before it, rests and
  // existing holds alike get swallowed by the stretch
  let owner = target;
  while (owner >= 0 && typeof slots[owner].value !== 'number') owner--;
  if (owner < 0) return null;

  const next = beats.map(copyBeat);
  const write = (slot, value) => {
    next[slot.b].steps[slot.sub] = value;
    next[slot.b].accs[slot.sub] = ''; // a held or emptied slot carries no accidental
  };
  if (target <= owner) {
    // clicked the note itself: release its tail
    for (let i = owner + 1; i < slots.length && slots[i].value === HELD; i++) write(slots[i], null);
  } else {
    for (let i = owner + 1; i <= target; i++) {
      if (typeof slots[i].value === 'number') break; // stop at the next note
      write(slots[i], HELD);
    }
  }
  return next;
}

hitArea.addEventListener('click', (evt) => {
  const hit = hitFromEvent(evt);
  if (!hit) return;

  if (evt.shiftKey) {
    const before = beats;
    // stretching into an empty beat may re-divide it first, so a dotted quarter
    // (a beat and a half) is reachable; a beat holding notes keeps its division
    const target = beats[hit.beat];
    if (target.div !== hit.div && target.steps.every((s) => s === null)) {
      beats = withBeat(hit.beat, emptyBeat(hit.div));
    }
    beats = extendTo(hit.beat, hit.sub) || before;
    renderNotes();
    return;
  }

  // clicking with a different division selected re-divides that beat; clicking
  // the note that is already there removes it, unless the accidental differs
  const current = beats[hit.beat];
  const same = current.div === hit.div
    && current.steps[hit.sub] === hit.step
    && (accsOf(current)[hit.sub] || '') === hit.acc;
  beats = setSlot(hit.beat, hit.sub, hit.div, same ? null : hit.step, same ? '' : hit.acc);
  renderNotes();
  if (!same) soundNote(hit.step, hit.acc, 0.35);
});

clefSel.addEventListener('change', () => {
  // keep the dots where they are on the staff; the clef re-reads them as pitches
  const delta = CLEF_OFFSET[clefSel.value] - clefOffset();
  clef = clefSel.value;
  beats = beats.map((b) => ({
    div: b.div,
    steps: b.steps.map((s) => (typeof s === 'number' ? s + delta : s)),
    accs: accsOf(b),
  }));
  drawClef();
  drawKeySignature();
  renderNotes();
});

keySel.addEventListener('change', () => {
  keySig = Number(keySel.value) || 0;
  drawKeySignature();
  layoutStaff();
  renderNotes();
  showNote(shownStep, shownAcc);
});

// only the concert reading changes - the staff and the tongue are unaffected
instrumentSel.addEventListener('change', () => showNote(shownStep, shownAcc));

// --- sound -------------------------------------------------------------
// ponytail: sawtooth through a lowpass is a passable brass-ish blip. Swap in
// samples only if someone actually wants it to sound like a trumpet.
let audioCtx = null;

function playTone(step, acc, seconds) {
  if (!soundToggle.checked) return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.value = midiToFreq(concertMidi(step, alterationOf(step, acc, keySig)));
  filter.type = 'lowpass';
  filter.frequency.value = 2200;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.18, t + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);

  osc.connect(filter).connect(gain).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.05);
}

// --- playback ----------------------------------------------------------
function beatMs() {
  return (60 / Number(tempoInput.value)) * 1000;
}

function stop() {
  if (playing) clearTimeout(playing.timer);
  playing = null;
  playhead.setAttribute('visibility', 'hidden');
  playBtn.textContent = '▶ Play';
  renderNotes();
}

function stepPlayback(index) {
  const slots = slotList(); // read live, so editing mid-playback is not stale
  if (index >= slots.length) return stop();

  const slot = slots[index];
  playing = { beat: slot.b, sub: slot.sub, timer: null };
  playhead.setAttribute('x', xForBeat(slot.b));
  playhead.setAttribute('visibility', 'visible');

  // a HELD slot is the previous note still ringing: no attack, no tongue move
  if (typeof slot.value === 'number') {
    const held = spanOf(slots, index).beats * beatMs();
    soundNote(slot.value, slot.acc, (held / 1000) * 0.95);
  }
  renderNotes();

  playing.timer = setTimeout(() => stepPlayback(index + 1), slot.len * beatMs());
}

playBtn.addEventListener('click', () => {
  if (playing) return stop();
  playBtn.textContent = '■ Stop';
  stepPlayback(0);
});

clearBtn.addEventListener('click', () => {
  stop();
  beats = beats.map(() => emptyBeat()); // empty it, but keep the bar's length
  showNote(null);
  renderNotes();
});

tempoInput.addEventListener('input', () => {
  tempoOut.textContent = tempoInput.value;
});

// --- what library.js saves and restores --------------------------------
function currentPiece() {
  return {
    instrument: instrumentSel.value,
    clef,
    keySig,
    tempo: Number(tempoInput.value),
    beats: beats.map(copyBeat),
  };
}

function loadPiece(piece) {
  stop();
  if (instrumentSel.querySelector(`option[value="${CSS.escape(piece.instrument)}"]`)) {
    instrumentSel.value = piece.instrument;
  }
  clef = piece.clef;
  clefSel.value = piece.clef;
  keySig = piece.keySig || 0;
  keySel.value = String(keySig);
  tempoInput.value = piece.tempo; // the range input clamps for us
  tempoOut.textContent = tempoInput.value;
  beats = piece.beats.map(copyBeat);
  showNote(null);
  drawClef();
  drawKeySignature();
  layoutStaff();
  renderNotes();
}

drawClef();
drawKeySignature();
layoutStaff();
playhead.setAttribute('width', SLOT_W);
renderNotes();
