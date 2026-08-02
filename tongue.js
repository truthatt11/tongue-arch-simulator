// Draws + animates the tongue. Everything else in the head SVG is static markup.

// Closed outline, tip first, over the top of the tongue and back along its
// underside. Two keyframes: "ah" (Fig A) and "ee" (Fig B) from the PDF.
//
// Going high, the whole tongue moves UP and FORWARD (face points left, so
// forward = smaller x): the body bunches toward the hard palate and the root
// leaves the pharynx open. The tip travels with it - low ("ah") it sits in the
// gap between the upper and lower incisors, high ("ee") it has climbed the back
// of the upper teeth to the tooth/gum boundary, the alveolar ridge. Teeth in
// index.html are x 60-76, upper y 234-253, lower y 256-275, which is what pins
// the tip at y~256 -> y~246; it cannot advance past them, so only the body and
// root carry the forward shift - 9px at the root, tapering to nothing at the tip.
const TONGUE_AH = [
  [70, 256], [102, 268], [140, 272], [174, 273], [202, 276], [228, 284], [252, 301], [268, 326],
  [266, 352], [238, 348], [204, 336], [164, 322], [120, 304], [82, 278],
];
const TONGUE_EE = [
  [82, 246], [109, 241], [136, 236], [162, 233], [191, 238], [219, 252], [239, 280], [253, 314],
  [253, 342], [227, 338], [195, 322], [154, 310], [111, 294], [84, 271],
];
const ARCH_PEAK_INDEX = 3; // point that tracks the top of the body arch

const EASING = 0.14; // per frame; higher = snappier tongue

const tonguePath = document.getElementById('tongue');
const archMark = document.getElementById('archMark');
const vowelTag = document.getElementById('vowelTag');
const vowelNameEl = document.getElementById('vowelName');
const vowelWordEl = document.getElementById('vowelWord');
const archPctEl = document.getElementById('archPct');

let targetArch = 0;
let currentArch = 0;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** lerp() past t = 1 keeps extrapolating, which is exactly what the high
 *  register needs - see shapeTravel() in music.js. */
function shapeAt(arch) {
  const t = shapeTravel(arch);
  return TONGUE_AH.map(([x, y], i) => [
    lerp(x, TONGUE_EE[i][0], t),
    lerp(y, TONGUE_EE[i][1], t),
  ]);
}

/** Closed Catmull-Rom spline through pts, emitted as cubic beziers. */
function smoothClosedPath(pts) {
  const at = (i) => pts[(i + pts.length) % pts.length];
  let d = `M${at(0)[0]},${at(0)[1]}`;
  for (let i = 0; i < pts.length; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}

function render(arch) {
  const pts = shapeAt(arch);
  tonguePath.setAttribute('d', smoothClosedPath(pts));

  const peak = pts[ARCH_PEAK_INDEX];
  archMark.setAttribute('cx', peak[0].toFixed(1));
  archMark.setAttribute('cy', peak[1].toFixed(1));

  const vowel = vowelForArch(arch);
  vowelTag.textContent = vowel.label;
  vowelNameEl.textContent = vowel.label;
  vowelWordEl.textContent = vowel.word;
  archPctEl.textContent = Math.round(arch * 100) + '%';
}

function tick() {
  const delta = targetArch - currentArch;
  if (Math.abs(delta) > 0.0005) {
    currentArch += delta * EASING;
    render(currentArch);
  }
  requestAnimationFrame(tick);
}

/** Public: move the tongue toward the arch for a staff position (see music.js -
 *  position, not written pitch, so it reads the same in either clef). */
function setTongueToStep(position) {
  targetArch = archForStep(position);
}

render(0);
requestAnimationFrame(tick);
