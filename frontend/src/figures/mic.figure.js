/**
 * Mic: a vocal microphone clipped to a stand with a round, weighted base. The
 * stand pivots at its foot: the pointer pulls it, and the farther up the pole
 * a part is, the farther it travels. At rest it leans a little, as someone
 * left it, with the band of the grille bright. Under a hand the whole grille
 * takes the bright stroke and the band gives it up. The slider is the reach,
 * in degrees.
 *
 * The pattern: a continuous push. Two springs for the lean, a hit test on a
 * fixed plane at the grille's rest height, and a clamp on the reach.
 */
const { Cam, circ, clamp, disposer, facing, fit, hull, mk, open, pointer, poly, prism, proj, put, rad, register, solid, spring, stepS, unproj } = HL;

const POLE = 104, BASE = 30, BALL = 13, VIEW = [0.612, 0.612, 0.5];
const REST = [-4.5, 5.5]; // degrees of lean on x and y: up and to the left of the screen
const ring = circ(1, 40);

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => add([0, 0, 0], a, 1 / Math.hypot(...a));

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.5);
  fit(C, [[-BASE, 0, 0], [BASE, 0, 0], [0, BASE, 0], [0, -BASE, 0], [-48, 48, 160], [26, -26, 80]], 200, 166);
  const P = proj(C), at = (p) => P(p[0], p[1], p[2]);
  let reach = value, over = null, drawn = "";
  const lean = REST.map((t) => spring(t, { eps: 0.02 }));

  // Back to front: the cable behind everything, then the base, the pole, the mic.
  const g = mk("g", {}, svg);
  const cable = mk("path", { class: "nf" }, g);
  const base = solid(g);
  put(base, prism(P, facing(C), circ(BASE, 72), circ(BASE - 2.2, 72), 0, 5));
  const hub = solid(g), pole = solid(g), collar = solid(g), handle = solid(g), clip = solid(g), ball = solid(g);
  const mesh = [0, 1, 2, 3].map(() => mk("path", { class: "nf lo" }, g));
  const band = mk("path", { class: "nf hi" }, g);

  /** A disc of radius r at c, facing along axis: its points in space. */
  function disc(c, axis, r) {
    const u = unit(cross(axis, Math.abs(axis[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), w = cross(axis, u);
    return ring.map((s) => add(add(c, u, r * s.u), w, r * s.v));
  }
  /** A rod from a to b that may taper: the hull of its two ends, and the near edge of its far end. */
  function rod(el, a, b, ra, rb) {
    const axis = unit(add(b, a, -1)), end = disc(b, axis, rb);
    const near = end.filter((p) => dot(add(p, b, -1), VIEW) > 0);
    const sorted = near.map(at).sort((p, q) => p[0] - q[0]);
    put(el, { sil: poly(hull(disc(a, axis, ra).concat(end).map(at))), crease: rb > 3 ? open(sorted) : "" });
  }
  /** The part of a circle on the grille that faces the viewer. */
  function arc(c, axis, off, r) {
    const pts = disc(add(c, axis, off), axis, r), seen = pts.map((p) => dot(add(p, c, -1), VIEW) > 0);
    const start = seen.findIndex((s, i) => s && !seen[(i + pts.length - 1) % pts.length]);
    if (start < 0) return seen[0] ? poly(pts.map(at)) : "";
    const out = [];
    for (let i = start; seen[i % pts.length] && out.length < pts.length; i++) out.push(at(pts[i % pts.length]));
    return open(out);
  }

  function draw() {
    const key = lean.map((s) => s.x.toFixed(2)).join();
    if (key === drawn) return;
    drawn = key;
    const tilt = unit([Math.tan(rad(lean[0].x)), Math.tan(rad(lean[1].x)), 1]);
    const on = (h) => add([0, 0, 4], tilt, h);
    rod(hub, [0, 0, 4], on(7), 6, 4.2);
    rod(pole, on(7), on(POLE), 1.7, 1.7);
    rod(collar, on(50), on(60), 3.3, 3.3);

    // The mic sits across the top of the pole, nose up, and tips with it.
    const axis = unit(add([-0.56, 0.56, 0.62], tilt, 0.35)), top = on(POLE);
    const tail = add(top, axis, -30), neck = add(top, axis, 25), head = add(neck, axis, 10);
    rod(handle, tail, neck, 4, 7.4);
    rod(clip, add(top, axis, -6), add(top, axis, 5), 6.8, 7.6);

    const shell = [];
    for (let i = -4; i <= 4; i++) {
      const a = rad(i * 21);
      shell.push(...disc(add(head, axis, BALL * Math.sin(a)), axis, BALL * Math.cos(a)));
    }
    put(ball, { sil: poly(hull(shell.map(at))), crease: "" });
    band.setAttribute("d", arc(head, axis, -1.5, BALL * 0.99));
    mesh[0].setAttribute("d", arc(head, axis, 4.6, BALL * 0.935));
    mesh[1].setAttribute("d", arc(head, axis, 9.2, BALL * 0.706));
    const side = unit(cross(axis, [0, 0, 1])), up = cross(side, axis);
    mesh[2].setAttribute("d", arc(head, side, 0, BALL));
    mesh[3].setAttribute("d", arc(head, up, 0, BALL));

    // The cable hangs from the tail and lies on the floor behind the base.
    const a = tail, b = [86, -40, 0], pts = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28, n = 1 - t, sag = [a[0] + 10, a[1] - 14, -34];
      pts.push(at([0, 1, 2].map((k) => Math.max(k === 2 ? 0 : -999, n * n * a[k] + 2 * n * t * sag[k] + t * t * b[k]))));
    }
    cable.setAttribute("d", open(pts));
  }

  const B = register(stage, (dt) => {
    const moving = lean.map((s) => stepS(s, dt)).some(Boolean);
    draw();
    return moving;
  });
  bag.add(B.unregister);

  function retarget() {
    if (over) {
      // Measured from the foot on a plane that never moves, then held to the reach.
      const d = Math.hypot(over[0], over[1]), k = (reach * clamp(d / 70, 0, 1)) / (d || 1);
      lean[0].t = over[0] * k;
      lean[1].t = over[1] * k;
      read.textContent = `lean ${Math.round(Math.hypot(lean[0].t, lean[1].t))}°`;
    } else {
      lean.forEach((s, i) => (s.t = REST[i]));
      read.textContent = "rest";
    }
    ball.sil.classList.toggle("hi", !!over);
    band.classList.toggle("hi", !over);
    B.wake();
  }

  bag.add(pointer(stage, {
    move: (p) => { over = unproj(C, p[0], p[1], 96); retarget(); },
    leave: () => { over = null; retarget(); },
  }));
  bag.add(() => svg.replaceChildren());
  draw();

  return {
    set: (v) => { reach = v; if (over) retarget(); },
    /** A joke lands: the stand takes a knock and settles on its own springs. */
    knock: (force = 1) => { lean[0].v += 90 * force; lean[1].v -= 60 * force; B.wake(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "mic",
  means: "A microphone on a stand leans toward the pointer and swings back when it leaves.",
  rules: [1, 3, 4, 5],
  range: [7, 13, 19],
  tour: [[120, 110], [285, 120], [200, 215], null],
  mount,
});
