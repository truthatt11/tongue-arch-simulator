// Saved pieces, localStorage only - nothing leaves the browser.
// Talks to staff.js through currentPiece() / loadPiece().

const STORE_KEY = 'tongue-arch-simulator/pieces@1';
const MAX_PIECES = 30;
const MAX_NAME = 60;

const saveForm = document.getElementById('saveForm');
const nameInput = document.getElementById('pieceName');
const listEl = document.getElementById('historyList');
const countEl = document.getElementById('historyCount');
const msgEl = document.getElementById('historyMsg');

/** Anything out of localStorage is untrusted: one bad record must not take the
 *  whole list down, so this returns a clean piece or null and callers drop the
 *  nulls. */
function validPiece(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.name !== 'string' || !raw.name.trim()) return null;
  if (!(raw.clef in CLEF_OFFSET)) return null;

  const tempo = Number(raw.tempo);
  if (!Number.isFinite(tempo) || tempo <= 0) return null;
  if (!Array.isArray(raw.beats)) return null;
  if (raw.beats.length < 1 || raw.beats.length > BEATS_MAX) return null;

  // key signature and accidentals arrived after the first pieces were saved, so
  // a bar without them is still valid - it just means C major and no overrides
  const keySig = raw.keySig === undefined ? 0 : Number(raw.keySig);
  if (!Number.isInteger(keySig) || keySig < KEY_MIN || keySig > KEY_MAX) return null;

  const beats = [];
  for (const b of raw.beats) {
    if (!b || !DIVISIONS.includes(b.div) || !Array.isArray(b.steps)) return null;
    if (b.steps.length !== b.div) return null;
    const steps = b.steps.map((s) => (s === null || s === HELD ? s : Number(s)));
    const bad = steps.some((s) => s !== null && s !== HELD
      && (!Number.isInteger(s) || s < STEP_MIN || s > STEP_MAX));
    if (bad) return null;

    const accs = b.accs === undefined ? Array(b.div).fill('') : b.accs;
    if (!Array.isArray(accs) || accs.length !== b.div) return null;
    if (accs.some((a) => !(String(a) in ACCIDENTALS))) return null;
    beats.push({ div: b.div, steps, accs: accs.map(String) });
  }

  return {
    name: raw.name.trim().slice(0, MAX_NAME),
    instrument: typeof raw.instrument === 'string' ? raw.instrument : '',
    clef: raw.clef,
    keySig,
    tempo,
    beats,
    savedAt: Number.isFinite(Number(raw.savedAt)) ? Number(raw.savedAt) : Date.now(),
  };
}

function readAll() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(validPiece).filter(Boolean) : [];
  } catch (err) {
    console.warn('Saved pieces could not be read; starting from an empty list.', err);
    return [];
  }
}

/** Returns an error message, or null on success. */
function writeAll(pieces) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(pieces));
    return null;
  } catch (err) {
    console.warn('Saving failed.', err);
    return 'Could not save — browser storage is full or blocked (private window?).';
  }
}

function say(message, isError) {
  msgEl.textContent = message;
  msgEl.classList.toggle('error', Boolean(isError));
}

function describe(piece) {
  const option = document.querySelector(`#instrument option[value="${CSS.escape(piece.instrument)}"]`);
  const parts = [
    option ? option.textContent : 'unknown instrument',
    `${piece.clef} clef`,
    `${piece.tempo} bpm`,
  ];
  return parts.join(' · ');
}

function renderList() {
  const pieces = readAll();
  countEl.textContent = pieces.length;
  listEl.textContent = '';

  if (!pieces.length) {
    listEl.appendChild(Object.assign(document.createElement('li'), {
      className: 'empty',
      textContent: 'Nothing saved yet. Write a bar, name it, hit Save.',
    }));
    return;
  }

  for (const piece of pieces) {
    const li = document.createElement('li');

    const text = document.createElement('div');
    // textContent, never innerHTML: the name is user input coming back out of storage
    text.appendChild(Object.assign(document.createElement('b'), { textContent: piece.name }));
    text.appendChild(Object.assign(document.createElement('span'), {
      className: 'meta',
      textContent: describe(piece),
    }));

    const load = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Load' });
    load.addEventListener('click', () => {
      loadPiece(piece);
      nameInput.value = piece.name;
      say(`Loaded “${piece.name}”.`);
    });

    const del = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Delete' });
    del.addEventListener('click', () => {
      if (!confirm(`Delete “${piece.name}”?`)) return;
      const error = writeAll(readAll().filter((p) => p.name !== piece.name));
      say(error || `Deleted “${piece.name}”.`, Boolean(error));
      renderList();
    });

    const actions = document.createElement('div');
    actions.className = 'actions';
    actions.append(load, del);

    li.append(text, actions);
    listEl.appendChild(li);
  }
}

saveForm.addEventListener('submit', (evt) => {
  evt.preventDefault();
  const name = nameInput.value.trim().slice(0, MAX_NAME);
  if (!name) return say('Give the piece a name first.', true);

  const piece = validPiece({ ...currentPiece(), name, savedAt: Date.now() });
  if (!piece) return say('That bar could not be saved — it looks malformed.', true);

  const all = readAll();
  const rest = all.filter((p) => p.name.toLowerCase() !== name.toLowerCase());
  const replaced = rest.length !== all.length;
  const error = writeAll([piece, ...rest].slice(0, MAX_PIECES));

  say(error || `${replaced ? 'Replaced' : 'Saved'} “${name}”.`, Boolean(error));
  renderList();
});

renderList();

// One runnable check: open index.html?test and watch the console.
if (location.search.includes('test')) {
  const sample = { ...currentPiece(), name: 'test', savedAt: 1 };
  console.assert(validPiece(sample) !== null, 'the current bar is a valid piece');
  console.assert(validPiece({ ...sample, name: '  ' }) === null, 'blank name rejected');
  console.assert(validPiece({ ...sample, clef: 'alto' }) === null, 'unknown clef rejected');
  console.assert(validPiece({ ...sample, tempo: 'fast' }) === null, 'non-numeric tempo rejected');
  // a bar is whatever length it says; only nothing at all, or absurdly long, is wrong
  console.assert(validPiece({ ...sample, beats: sample.beats.slice(1) }) !== null, 'a shorter bar is fine');
  console.assert(validPiece({ ...sample, beats: [] }) === null, 'an empty bar rejected');
  console.assert(
    validPiece({ ...sample, beats: Array(BEATS_MAX + 1).fill(sample.beats[0]) }) === null,
    'an absurdly long bar rejected'
  );
  console.assert(
    validPiece({ ...sample, beats: [{ div: 5, steps: [0, 0, 0, 0, 0] }, ...sample.beats.slice(1)] }) === null,
    'unsupported division rejected'
  );
  console.assert(
    validPiece({ ...sample, beats: [{ div: 2, steps: [0] }, ...sample.beats.slice(1)] }) === null,
    'steps must match the division'
  );
  console.assert(
    validPiece({ ...sample, beats: [{ div: 1, steps: [999] }, ...sample.beats.slice(1)] }) === null,
    'out-of-range step rejected'
  );
  console.assert(
    validPiece({ ...sample, beats: [{ div: 2, steps: [0, HELD] }, ...sample.beats.slice(1)] }) !== null,
    'a held (tied/dotted) slot survives validation'
  );
  console.assert(
    validPiece({ ...sample, beats: [{ div: 2, steps: [0, 'x'] }, ...sample.beats.slice(1)] }) === null,
    'an unknown slot marker is rejected'
  );
  console.assert(validPiece({ ...sample, keySig: 3 }) !== null, 'a key signature is kept');
  console.assert(validPiece({ ...sample, keySig: 9 }) === null, 'an impossible key signature is rejected');
  console.assert(validPiece({ ...sample, keySig: undefined }).keySig === 0,
    'a piece saved before key signatures reads as C major');
  console.assert(
    validPiece({ ...sample, beats: [{ div: 1, steps: [0], accs: ['#'] }, ...sample.beats.slice(1)] }) !== null,
    'an accidental is kept'
  );
  console.assert(
    validPiece({ ...sample, beats: [{ div: 1, steps: [0], accs: ['x'] }, ...sample.beats.slice(1)] }) === null,
    'an unknown accidental is rejected'
  );
  console.assert(
    validPiece({ ...sample, beats: [{ div: 2, steps: [0, 1], accs: ['#'] }, ...sample.beats.slice(1)] }) === null,
    'accidentals must line up with the division'
  );
  console.assert(
    JSON.parse(JSON.stringify(validPiece(sample))).beats.length === sample.beats.length,
    'a valid piece survives a JSON round trip at its own length'
  );
  console.log('library.js self-check done');
}
