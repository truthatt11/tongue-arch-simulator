# Tongue Arch Simulator

Shows roughly where the tongue should sit for high and low notes on trumpet.
Side view of the mouth on the left, a clickable staff on the right — play the
staff and the tongue moves to each note's position.

Low tones use the `"ah"` tongue: flat and back, tip down in the gap between the
upper and lower front teeth. High tones use `"ee"`: the whole tongue moves **up
and forward** — body bunched against the hard palate, root out of the pharynx,
tip climbed to the boundary between the upper teeth and the gum. See
[REFERENCES.md](REFERENCES.md) for where the model comes from.

## Running it

Open `index.html`. No build step, no dependencies, no server required.

Append `?test` to the URL to run the pitch-math self-check; results go to the
browser console.

## Files

| File | What it does |
|------|--------------|
| `music.js` | Pitch math and the pitch → arch curve. No DOM. |
| `tongue.js` | Two tongue keyframes (`"ah"` / `"ee"`), lerped and splined. Tip trajectory lives here. |
| `staff.js` | Staff input, playback, WebAudio tone. |
| `index.html` | Static anatomy SVG and page structure. |
| `style.css` | Layout and colours. |

## Tuning

`ARCH_CURVE` at the top of `music.js` is the one calibration knob. It is `0.7`,
i.e. concave: the arch rises fastest in the low register and the positions
crowd together up high, which is what the source describes. Raise it toward
`1.0` for a linear feel, lower it if the low register should flatten out sooner.

## Scope

Quarter notes in C major only, F3–C6, 16 beats. No accidentals, key signatures,
or note durations. Tip, body and root all move on one parameter: going up, the
mass travels forward and rises while the tip rides from the gap between the
incisors up the back of the upper teeth to the gum line. The tip cannot advance
past the teeth, so the forward shift shows in the body and root. Tonguing (the
tip striking the gum ridge on attacks) is not animated — the tip position here
is the sustained one.
