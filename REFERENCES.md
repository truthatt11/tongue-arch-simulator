# References

The model in this repo was built from three sources. None of them are
redistributed here — they are listed so the geometry can be checked against them.

## Tongue Control (PDF)

A page titled *Tongue Control* from a trumpet method book (plate no. 40835).
It supplies the core of the model:

- **Fig. A** — tongue in the low position, the `"ah"` syllable.
- **Fig. B** — tongue in the high position, the `"ee"` syllable.
- The intermediate vowels, given as the tongue positions for `mat, met, mate, mit`.
- The non-linearity: *"rise of tongue is more pronounced between tones in the
  lower register... the tongue positions closer together, making the rise of the
  tongue hardly perceptible as it approaches the roof of the mouth."*
  This is why `ARCH_CURVE` in `music.js` is concave rather than linear. The PDF
  gives the shape, not a number: the exact value is tuned by ear, and currently
  sits shallower than the wording alone would suggest.

## Joseph Meidt — X-ray movies of trumpet playing

Fluoroscopy footage of a trumpet player in side view. Used to confirm the
orientation and framing of the diagram (face left, mouthpiece at the lips,
pharynx at the right).

## MRI trumpet playing experiment

Midsagittal MRI of a trumpet player. Used as a second check on the same framing.

### Caveat on the videos

The tongue **tip** trajectory in this simulator is *not* measured from either
video. Individual frames cannot be paired with the pitch being played, and the
X-ray footage is too low-contrast to track the tip reliably.

## Player's note (the source for the tip and the forward shift)

Two things here come from a playing instruction rather than from the PDF or the
videos:

- **Tip.** In the low register it sits **in the gap between the upper and lower
  front teeth**; the higher the note, the further **up** it moves, ending at the
  **boundary between the upper teeth and the gum** (the alveolar ridge). That is
  `TONGUE_AH[0]` → `TONGUE_EE[0]` in `tongue.js`; the teeth it is aimed at are the
  two `.tooth` rects in `index.html`.
- **Forward shift.** High notes move the **whole** tongue up *and forward*, not
  just the arch — so `TONGUE_EE` sits ~9px nearer the lips than `TONGUE_AH`
  through the body and root. The tip cannot advance past the teeth, so it carries
  the rise and the body carries the advance.
- **Above C5 it keeps going.** The top of the range wants more up-and-forward
  than the plain `"ee"` vowel, so the shape is extrapolated past that keyframe —
  `HIGH_PUSH` in `music.js`. Together with the shallower `ARCH_CURVE` this is
  what sets how far the tongue travels across the register; both were set by
  ear, not measured.
