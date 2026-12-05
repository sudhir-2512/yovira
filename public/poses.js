// Pose rules: each checker pushes problems into a list (empty = correct pose).
// MediaPipe ids: 11/12 shoulders, 13/14 elbows, 15/16 wrists, 23/24 hips, 25/26 knees, 27/28 ankles.
let W = 640, H = 480;
export const setSize = (w, h) => { W = w; H = h; };
const P = (lm, i) => ({ x: lm[i].x * W, y: lm[i].y * H });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const ang = (lm, a, b, c) => {
  const A = P(lm, a), B = P(lm, b), C = P(lm, c);
  const v1 = [A.x - B.x, A.y - B.y], v2 = [C.x - B.x, C.y - B.y];
  const d = v1[0] * v2[0] + v1[1] * v2[1];
  return (Math.acos(Math.max(-1, Math.min(1, d / (Math.hypot(...v1) * Math.hypot(...v2) || 1)))) * 180) / Math.PI;
};
const knees = (lm) => [ang(lm, 23, 25, 27), ang(lm, 24, 26, 28)];
const elbows = (lm) => [ang(lm, 11, 13, 15), ang(lm, 12, 14, 16)];
const shoulders = (lm) => [ang(lm, 13, 11, 23), ang(lm, 14, 12, 24)];
const stance = (lm) => dist(P(lm, 27), P(lm, 28)) / dist(P(lm, 11), P(lm, 12));

export const checkers = {
  mountain(lm, o) {
    if (Math.min(...knees(lm)) < 165) o.push("Straighten your legs");
    if (Math.min(...elbows(lm)) < 160) o.push("Relax and straighten your arms");
    if (Math.max(...shoulders(lm)) > 40) o.push("Bring your arms down by your sides");
    if (stance(lm) > 1.5) o.push("Bring your feet closer together");
  },
  raisedArms(lm, o) {
    if (Math.min(...knees(lm)) < 165) o.push("Straighten your legs");
    if (Math.min(...elbows(lm)) < 160) o.push("Straighten your arms");
    if (Math.min(...shoulders(lm)) < 150) o.push("Reach your arms higher overhead");
    if (stance(lm) > 1.7) o.push("Bring your feet closer together");
  },
  prayer(lm, o) {
    if (Math.min(...knees(lm)) < 165) o.push("Straighten your legs");
    const sw = dist(P(lm, 11), P(lm, 12));
    if (dist(P(lm, 15), P(lm, 16)) / sw > 0.5) o.push("Press your palms together");
    const wy = (lm[15].y + lm[16].y) / 2;
    if (wy < lm[11].y - 0.03 || wy > (lm[23].y + lm[11].y) / 2 + 0.05) o.push("Bring your hands to your chest");
    if (Math.max(...elbows(lm)) > 125) o.push("Bend your elbows and draw your hands in");
  },
  warrior2(lm, o) {
    if (stance(lm) < 1.8) o.push("Step your feet wider apart");
    const s = shoulders(lm);
    if (Math.min(...s) < 70) o.push("Raise your arms to shoulder height");
    else if (Math.max(...s) > 110) o.push("Lower your arms a little");
    if (Math.min(...elbows(lm)) < 160) o.push("Straighten your arms");
    const k = knees(lm), bent = Math.min(...k), straight = Math.max(...k);
    if (bent > 115) o.push("Bend your front knee deeper");
    else if (bent < 70) o.push("Lift your hips a little, your knee is too deep");
    if (straight < 160) o.push("Keep your back leg straight");
  },
  tree(lm, o) {
    const k = knees(lm);
    if (Math.max(...k) < 165) o.push("Stand tall on one straight leg");
    const lifted = Math.abs(lm[27].y - lm[28].y) > 0.08;
    if (Math.min(...k) > 120 || !lifted) o.push("Lift your other foot and bend that knee");
    if (Math.min(...shoulders(lm)) < 140) o.push("Raise your arms overhead");
    else if (dist(P(lm, 15), P(lm, 16)) / dist(P(lm, 11), P(lm, 12)) > 0.8) o.push("Bring your palms together overhead");
  },
  goddess(lm, o) {
    if (stance(lm) < 1.6) o.push("Step your feet wider apart");
    const k = knees(lm);
    if (Math.max(...k) > 150) o.push("Bend your knees more");
    else if (Math.min(...k) < 95) o.push("Come up a little, you are too deep");
    const e = elbows(lm);
    if (Math.min(...e) < 65 || Math.max(...e) > 125) o.push("Bend your elbows to ninety degrees");
    if (lm[15].y > lm[13].y - 0.02 || lm[16].y > lm[14].y - 0.02) o.push("Point your fingers up toward the ceiling");
  },
  star(lm, o) {
    if (stance(lm) < 1.5) o.push("Step your feet wider apart");
    if (Math.min(...knees(lm)) < 165) o.push("Keep your legs straight");
    if (Math.min(...elbows(lm)) < 160) o.push("Straighten your arms");
    const s = shoulders(lm);
    if (Math.min(...s) < 115) o.push("Lift your arms higher into a V");
    else if (Math.max(...s) > 170) o.push("Open your arms wider into a V");
  },
};

export function bodyVisible(lm) {
  return [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].every((i) => (lm[i].visibility ?? 1) > 0.5 && lm[i].x > 0 && lm[i].x < 1 && lm[i].y > 0 && lm[i].y < 1);
}
export function checkPose(id, lm) {
  const issues = [];
  checkers[id](lm, issues);
  return issues;
}

// Template stick figures (viewBox 100x150) shown on screen as the target.
const base = { h: [50, 26], ls: [40, 42], rs: [60, 42], lh: [44, 86], rh: [56, 86], lk: [44, 114], rk: [56, 114], la: [44, 142], ra: [56, 142] };
const T = (o) => ({ ...base, ...o });
export const templates = {
  mountain: T({ le: [36, 64], re: [64, 64], lw: [35, 84], rw: [65, 84] }),
  raisedArms: T({ le: [41, 22], re: [59, 22], lw: [42, 4], rw: [58, 4] }),
  prayer: T({ le: [37, 64], re: [63, 64], lw: [50, 56], rw: [50, 56] }),
  warrior2: T({ lh: [46, 86], rh: [54, 86], lk: [26, 104], rk: [68, 114], la: [24, 142], ra: [82, 142], le: [20, 42], re: [80, 42], lw: [2, 42], rw: [98, 42] }),
  tree: T({ lh: [46, 86], rh: [54, 86], lk: [46, 114], la: [46, 142], rk: [68, 104], ra: [50, 112], le: [44, 22], re: [56, 22], lw: [50, 6], rw: [50, 6] }),
  goddess: T({ h: [50, 36], ls: [40, 52], rs: [60, 52], lh: [46, 96], rh: [54, 96], lk: [30, 118], rk: [70, 118], la: [26, 142], ra: [74, 142], le: [26, 52], re: [74, 52], lw: [26, 32], rw: [74, 32] }),
  star: T({ lh: [46, 86], rh: [54, 86], lk: [36, 114], rk: [64, 114], la: [28, 142], ra: [72, 142], le: [28, 24], re: [72, 24], lw: [16, 6], rw: [84, 6] }),
};
