// Draws + animates the tongue. Everything else in the head SVG is static markup.

// Closed outline, tip first, over the top of the tongue and back along its
// underside. Two keyframes: "ah" (Fig A) and "ee" (Fig B) from the PDF.
//
// The whole body translates, tip included: "ah" is the retracted vowel (tip low
// and pulled back off the lower incisors), "ee" the advanced one (tip forward
// against the lower teeth, riding higher). The tip still never leaves the floor
// of the mouth - it is the *body* that arches to the palate.
const TONGUE_AH = [
  [90, 282], [118, 276], [146, 272], [174, 272], [202, 275], [228, 283], [252, 301], [268, 326],
  [266, 352], [238, 348], [204, 336], [164, 322], [122, 306], [94, 289],
];
const TONGUE_EE = [
  [78, 266], [106, 250], [138, 238], [170, 234], [200, 238], [228, 254], [248, 286], [262, 322],
  [262, 348], [236, 344], [204, 326], [162, 312], [116, 296], [82, 278],
];
const ARCH_PEAK_INDEX = 3; // point that tracks the top of the hump

const EASING = 0.14; // per frame; higher = snappier tongue

const tonguePath = document.getElementById('tongue');
const archMark = document.getElementById('archMark');
const vowelTag = document.getElementById('vowelTag');
const noteNameEl = document.getElementById('noteName');
const vowelNameEl = document.getElementById('vowelName');
const vowelWordEl = document.getElementById('vowelWord');
const archPctEl = document.getElementById('archPct');

let targetArch = 0;
let currentArch = 0;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function shapeAt(arch) {
  return TONGUE_AH.map(([x, y], i) => [
    lerp(x, TONGUE_EE[i][0], arch),
    lerp(y, TONGUE_EE[i][1], arch),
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

/** Public: move the tongue toward the position for a diatonic step. */
function setTongueToStep(step) {
  targetArch = archForStep(step);
  noteNameEl.textContent = stepToName(step);
}

render(0);
requestAnimationFrame(tick);
