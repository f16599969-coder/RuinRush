// SI units. The view, interactive controls and replay all use this module.
export const DT = 1 / 120;
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const smooth = x => (x = clamp(x), x * x * (3 - 2 * x));
export const damp = (x, target, rate, dt) => x + (target - x) * (1 - Math.exp(-rate * dt));

export function jumpHeight(jump, distance) {
  const t = clamp(distance / jump.span);
  return 4 * jump.peak * t * (1 - t);
}

// Allowed distance between jump input and barrier centre, including the car's length.
export function jumpWindow(jump, height) {
  if (height > jump.peak) return null;
  const min = jump.margin + jump.span / 2 * (1 - Math.sqrt(1 - height / jump.peak));
  return min <= jump.span / 2 ? [min, jump.span - min] : null;
}

// Interpolate a 1 m table of horizontal arc length. Local +x points right, -z forward.
export function makeRoad(track) {
  const turns = track.events.filter(e => e.type === 'turn');
  const angle = s => turns.reduce((a, e) => a + e.dir * e.angle * smooth((s - e.at) / e.span), 0);
  const path = [{x: 0, z: 0}];
  for (let i = 0; i <= track.length + 80; i++) {
    const a = angle(i + 0.5);
    path.push({x: path[i].x + Math.sin(a), z: path[i].z - Math.cos(a)});
  }
  return (s, offset = 0) => {
    const i = clamp(Math.floor(s), 0, path.length - 2);
    const a = angle(s), p = path[i], q = path[i + 1];
    return { x: p.x + (q.x - p.x) * (s - i) + Math.cos(a) * offset,
      z: p.z + (q.z - p.z) * (s - i) + Math.sin(a) * offset, a };
  };
}

export function newRace(track) {
  return { track, d: 0, v: track.cruise * 0.65, time: 0, lane: 0, x: 0, y: 0,
    hopAt: -Infinity, slide: 0, slideDir: 0, tank: 1, boost: 0, impact: 0,
    hits: 0, cleared: 0, driftCount: 0, done: new Set(), finished: false };
}

export function input(g, action) {
  if (g.finished) return false;
  const { jump, nitro, events } = g.track;
  const grounded = g.d - g.hopAt >= jump.span;
  if (action === 'jump') {
    if (!grounded) return false;
    g.hopAt = g.d;
  } else if (action === 'nitro') {
    if (!grounded || g.tank < 1 || g.boost > 0) return false;
    g.tank = 0;
    g.boost = nitro.duration;
  } else if (action === 'left' || action === 'right') {
    const dir = action === 'left' ? -1 : 1;
    const turn = events.find(e => e.type === 'turn' && !g.done.has(e)
      && dir === e.dir && Math.abs(g.d - e.at) <= 12);
    if (turn && grounded) {
      g.done.add(turn);
      g.slideDir = dir;
      g.slide = 1.15;
      g.driftCount++;
      g.tank = Math.min(1, g.tank + 0.5);
    } else {
      const lane = clamp(g.lane + dir, -1, 1);
      if (lane === g.lane) return false;
      g.lane = lane;
    }
  } else return false;
  return true;
}

export function step(g) {
  if (g.finished) return;
  const { cruise, laneWidth, length, jump, nitro, events } = g.track;
  const prev = g.d;
  const boost = nitro.gain * Math.min(1, g.boost / DT);
  g.v = damp(g.v, cruise + boost, 2.2, DT);
  g.time += Math.min(DT, (length - prev) / g.v);
  g.d = Math.min(length, g.d + g.v * DT);
  for (const key of ['boost', 'slide', 'impact']) g[key] = Math.max(0, g[key] - DT);
  g.x = damp(g.x, laneWidth * g.lane, 10, DT);
  g.y = jumpHeight(jump, g.d - g.hopAt);
  for (const e of events) {
    if (g.done.has(e)) continue;
    let miss;
    if (e.type === 'turn') {
      if (g.d <= e.at + 12) continue;
      miss = true;
    } else if (e.type === 'block') {
      if (g.d < e.at - jump.margin) continue;
      miss = e.lanes.some(l => Math.abs(g.x - l * laneWidth) < laneWidth * 0.65);
    } else {
      // A concave parabola reaches its minimum at an endpoint of the overlap.
      const nose = e.at - jump.margin, tail = e.at + jump.margin;
      if (g.d < nose) continue;
      const a = jumpHeight(jump, Math.max(prev, nose) - g.hopAt);
      const b = jumpHeight(jump, Math.min(g.d, tail) - g.hopAt);
      miss = Math.min(a, b) + 1e-9 < e.height;
      if (!miss && g.d < tail) continue;
    }
    g.done.add(e);
    if (miss) {
      g.hits++;
      g.v *= 0.55;
      g.boost = 0;
      g.impact = 0.55;
    } else g.cleared++;
  }
  g.finished = g.d >= length;
}
