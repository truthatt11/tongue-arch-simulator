# Tongue Arch Simulator

Shows roughly where the tongue should sit for high and low notes on a brass
instrument. Side view of the mouth on the left, a clickable staff on the
right — play the staff and the tongue moves to each note's position.

Low tones use the `"ah"` tongue: flat and back, tip down in the gap between the
upper and lower front teeth. High tones use `"ee"`: the whole tongue moves **up
and forward** — body bunched against the hard palate, root out of the pharynx,
tip climbed to the boundary between the upper teeth and the gum. See
[REFERENCES.md](REFERENCES.md) for where the model comes from.

## Running it

Open `index.html`. No build step, no dependencies, no server required.

Append `?test` to the URL to run the self-checks in `music.js` and `library.js`;
results go to the browser console.

## Writing music

- **Exercise** — the tunes and studies in `presets.js`; the first loads on
  entry, and `Range G3 – C6` walks the trumpet's working range end to end. They are
  stored as staff *positions*, so they read the same in either clef, and picking
  one leaves your instrument and clef alone. Each carries its own key signature,
  tempo and length.

  To write your own, copy any of them — the fields are documented in the
  commented-out **Accidentals & rhythm** block at the bottom of the file, which
  is a worked example of dots, triplets and accidentals together. Presets stay
  in `presets.js` rather than a `.json` file so `index.html` still opens
  straight off disk; a separate JSON file would need a server to `fetch` it.
  Open `index.html?test` after editing — the self-check reports a bad division,
  a step off the staff, or accidentals that don't line up.

- **Instrument** — the brass keys (B♭, F). The staff always holds
  **written** notes; the instrument only decides what concert pitch comes out of
  the speaker, shown next to it in the readout. Brass only, deliberately: the
  arch model is calibrated on the trumpet, and on a woodwind the tongue is doing
  a different job — the register comes from the octave or register key, and
  voicing only takes over in the altissimo.
- **Clef** — treble or bass. Switching keeps the dots where they are on the
  staff and re-reads them as pitches, a twelfth apart.
- **Key** — every major key, 7♯ to 7♭. The signature is written after the clef
  and applies to that letter in *every* octave; the staff stretches to make room
  for it.
- **Accidental** — pick ♯, ♭ or ♮ before clicking and that note overrides the
  key signature. The glyph is drawn only when you asked for one, since the
  signature already covers the rest. Unlike real notation an accidental applies
  to its own note only — it does not carry to the end of the bar — which is the
  unambiguous reading when every note is clicked in individually.
- **Note value** — quarter, eighth, triplet or sixteenth. Each beat carries its
  own division, so clicking into a beat with a different value selected
  re-divides that beat. Beams and the triplet `3` are drawn from the division.
- **Rests** — every slot you leave empty is a rest, drawn at its own value.
- **Dots and ties** — shift-click to the right of a note to hold it longer. A
  note lasts its own slot plus the run of held slots after it; how that shows up
  is derived, not chosen: exactly 1.5× a written value becomes a dot, anything
  else is split into tied notes. Shift-clicking the note itself lets it go
  again. A dotted quarter, for example, is a quarter shift-held into the first
  half of an eighth beat.
- **Saved pieces** — name a bar and save it. Stored in `localStorage` only:
  nothing is uploaded, and clearing site data wipes it. Saving a name that
  already exists replaces it; the list holds 30.

The tongue arch follows the note's **position on the staff** — how high it sits
in your own instrument's register — not the concert pitch. That is why the arch
reads the same in either clef, and why a transposing instrument does not shift
it.

## Files

| File | What it does |
|------|--------------|
| `music.js` | Pitch math, clef offsets, the pitch → arch curve. No DOM. |
| `tongue.js` | Two tongue keyframes (`"ah"` / `"ee"`), lerped and splined. Tip trajectory lives here. |
| `notation.js` | Duration → how a note is written, plus the SVG primitives. No clefs, no bar state. |
| `staff.js` | Staff layout and input, note values, playback, WebAudio tone. |
| `presets.js` | The built-in exercises and the picker. Positions, not pitches. |
| `library.js` | Saved pieces: `localStorage` read/write, validation, the list UI. |
| `index.html` | Static anatomy SVG, instrument list, page structure. |
| `style.css` | Layout and colours. |

## Tuning

Two knobs, both at the top of `music.js`.

`ARCH_CURVE` is `0.85`, i.e. concave: the arch rises fastest in the low register
and the positions crowd together up high, which is what the source describes.
It started at the `0.7` the PDF's wording suggests and was opened up by ear —
the low and middle register sat too high — which also widens the whole sweep,
since both ends are pinned. Raise it toward `1.0` to sit lower still, drop it
back toward `0.7` to flatten out sooner.

`HIGH_PUSH` is `0.12`. Above `PUSH_FROM_MIDI` (C5) the tongue keeps travelling
past the plain `"ee"` keyframe, by up to 12% of the whole `"ah"` → `"ee"` move at
C6, fading to nothing at C5 — the top of the range wants more up-and-forward
than the vowel alone gives. It changes only the drawn shape, not the arch
number, so the readout and the vowel ladder still run 0–100%. Set it to `0` to
turn the extra push off.

## Scope

One bar, as long as its data says (16 beats when fresh, 64 max), F3–C6 as
written on a treble staff — a twelfth lower in bass clef. No time signature, no
double sharps or flats; a beat is one of four even divisions, and a note can
only start on a slot boundary. Consecutive rests are not merged into longer
ones. Tip, body and root all move on one parameter: going up, the
mass travels forward and rises while the tip rides from the gap between the
incisors up the back of the upper teeth to the gum line. The tip cannot advance
past the teeth, so the forward shift shows in the body and root. Tonguing (the
tip striking the gum ridge on attacks) is not animated — the tip position here
is the sustained one.
