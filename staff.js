// Staff input + playback. Drives setTongueToStep() from tongue.js.

const SLOTS = 16;
const SLOT_X0 = 72;
const SLOT_W = 40;
const STAFF_TOP = 60; // y of the top line (F5)
const HALF_SPACE = 6; // one diatonic step
const MIDDLE_STEP = 6; // B4 - stems flip here

const staffSvg = document.getElementById('staff');
const notesGroup = document.getElementById('notes');
const hitArea = document.getElementById('hit');
const playhead = document.getElementById('playhead');
const playBtn = document.getElementById('play');
const clearBtn = document.getElementById('clear');
const tempoInput = document.getElementById('tempo');
const tempoOut = document.getElementById('tempoOut');
const soundToggle = document.getElementById('sound');

// C4 E4 G4 C5 G4 E4 C4 . | C5 E5 G5 C6 G5 E5 C5 .
let notes = [0, 2, 4, 7, 4, 2, 0, null, 7, 9, 11, 14, 11, 9, 7, null];
let playing = null; // {index, timer}

const yForStep = (step) => STAFF_TOP + 48 - (step - 2) * HALF_SPACE;
const xForSlot = (slot) => SLOT_X0 + slot * SLOT_W;
const clampStep = (step) => Math.min(MAX_STEP, Math.max(MIN_STEP, step));

function el(tag, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

function drawNote(slot, step, active) {
  const cx = xForSlot(slot) + SLOT_W / 2;
  const cy = yForStep(step);
  const g = el('g', { class: 'note' + (active ? ' active' : '') });

  // ledger lines: every step outside E4..F5 that lands on a line
  for (let s = 12; s <= step; s += 2) g.appendChild(el('line', { x1: cx - 13, y1: yForStep(s), x2: cx + 13, y2: yForStep(s), class: 'ledger' }));
  for (let s = 0; s >= step; s -= 2) g.appendChild(el('line', { x1: cx - 13, y1: yForStep(s), x2: cx + 13, y2: yForStep(s), class: 'ledger' }));

  g.appendChild(el('ellipse', { cx, cy, rx: 7, ry: 5.2, transform: `rotate(-20 ${cx} ${cy})` }));
  const up = step < MIDDLE_STEP;
  g.appendChild(el('line', {
    x1: up ? cx + 6.5 : cx - 6.5, y1: cy,
    x2: up ? cx + 6.5 : cx - 6.5, y2: cy + (up ? -34 : 34),
    class: 'stem',
  }));
  return g;
}

function renderNotes() {
  notesGroup.textContent = '';
  notes.forEach((step, slot) => {
    if (step !== null) notesGroup.appendChild(drawNote(slot, step, playing && playing.index === slot));
  });
}

function stepFromEvent(evt) {
  const pt = staffSvg.createSVGPoint();
  pt.x = evt.clientX;
  pt.y = evt.clientY;
  const p = pt.matrixTransform(staffSvg.getScreenCTM().inverse());
  const slot = Math.floor((p.x - SLOT_X0) / SLOT_W);
  const step = Math.round((STAFF_TOP + 48 - p.y) / HALF_SPACE) + 2;
  if (slot < 0 || slot >= SLOTS) return null;
  return { slot, step: clampStep(step) };
}

hitArea.addEventListener('click', (evt) => {
  const hit = stepFromEvent(evt);
  if (!hit) return;
  const same = notes[hit.slot] === hit.step;
  notes = notes.map((n, i) => (i === hit.slot ? (same ? null : hit.step) : n));
  renderNotes();
  if (!same) {
    setTongueToStep(hit.step);
    playTone(hit.step, 0.35);
  }
});

// --- sound -------------------------------------------------------------
// ponytail: sawtooth through a lowpass is a passable brass-ish blip. Swap in
// samples only if someone actually wants it to sound like a trumpet.
let audioCtx = null;

function playTone(step, seconds) {
  if (!soundToggle.checked) return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.value = midiToFreq(stepToMidi(step));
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
  if (index >= SLOTS) return stop();

  playing = { index, timer: null };
  playhead.setAttribute('x', xForSlot(index));
  playhead.setAttribute('visibility', 'visible');

  const step = notes[index];
  if (step !== null) {
    setTongueToStep(step);
    playTone(step, beatMs() / 1000 * 0.9);
  }
  renderNotes();
  playing.timer = setTimeout(() => stepPlayback(index + 1), beatMs());
}

playBtn.addEventListener('click', () => {
  if (playing) return stop();
  playBtn.textContent = '■ Stop';
  stepPlayback(0);
});

clearBtn.addEventListener('click', () => {
  stop();
  notes = notes.map(() => null);
  renderNotes();
});

tempoInput.addEventListener('input', () => {
  tempoOut.textContent = tempoInput.value;
});

playhead.setAttribute('width', SLOT_W);
renderNotes();
