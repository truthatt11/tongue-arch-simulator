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
  This is why `ARCH_CURVE` in `music.js` is concave rather than linear.

## Joseph Meidt — X-ray movies of trumpet playing

Fluoroscopy footage of a trumpet player in side view. Used to confirm the
orientation and framing of the diagram (face left, mouthpiece at the lips,
pharynx at the right).

## MRI trumpet playing experiment

Midsagittal MRI of a trumpet player. Used as a second check on the same framing.

### Caveat on the videos

The tongue **tip** trajectory in this simulator is *not* measured from either
video. Individual frames cannot be paired with the pitch being played, and the
X-ray footage is too low-contrast to track the tip reliably. The tip motion
instead follows the articulation the PDF names — /ɑ/ ("ah") is the retracted
vowel, tip low and back off the lower incisors; /i/ ("ee") is the advanced one,
tip forward against the lower teeth and riding higher.
