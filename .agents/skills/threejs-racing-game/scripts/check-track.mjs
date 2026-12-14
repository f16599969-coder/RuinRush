// No npm install required. Replay through the starter's original rules, using actions only.
import { readFile } from 'node:fs/promises';
import { newRace, input, step, jumpWindow, DT } from '../assets/starter/race.mjs';

function check(ok, message) {
  if (!ok) throw new Error(message);
}
const positive = n => Number.isFinite(n) && n > 0;
const fixed = n => Number(n.toFixed(3));

function verify(track) {
  const { length, cruise, laneWidth, jump, nitro, events, inputs } = track;
  check(typeof track.name === 'string' && track.name.trim(), 'name must be a nonempty string');
  check([length, cruise, laneWidth, jump?.span, jump?.peak, jump?.margin, nitro?.duration,
    nitro?.gain].every(positive), 'length, speed, lane width, jump and nitro values must be positive numbers');
  check(jump.span > 2 * jump.margin, 'jump.span must exceed twice jump.margin');
  check(Array.isArray(events) && Array.isArray(inputs), 'events and inputs must be arrays');
  const windows = [];
  let last = 0;
  for (const e of events) {
    check(Number.isFinite(e.at) && e.at > last && e.at < length, 'events must be strictly sorted inside the track');
    last = e.at;
    const tag = e.at + ' m';
    if (e.type === 'turn') {
      check([-1, 1].includes(e.dir) && positive(e.angle) && positive(e.span), 'invalid turn at ' + tag);
      check(e.at + Math.max(12, e.span) <= length, 'turn exceeds finish at ' + tag);
      // max d(smoothstep)/du = 1.5. The inner edge must not turn inside out.
      check(e.span / (1.5 * e.angle) > 1.6 * laneWidth, 'turn radius too tight at ' + tag);
    } else {
      check(e.at > jump.margin && e.at + jump.margin <= length, 'event footprint outside track at ' + tag);
      if (e.type === 'block') {
        check(Array.isArray(e.lanes) && e.lanes.length > 0 && e.lanes.length < 3 &&
          new Set(e.lanes).size === e.lanes.length && e.lanes.every(l => [-1,0,1].includes(l)),
          'block must close one or two distinct lanes at ' + tag);
      } else {
        check(e.type === 'barrier' && positive(e.height), 'invalid barrier or event type at ' + tag);
        const w = jumpWindow(jump, e.height);
        check(w && e.at >= w[0], 'unreachable barrier at ' + tag);
        const early = Math.max(0, e.at - w[1]), late = e.at - w[0];
        windows.push({ at: e.at, jumpFrom: fixed(early), jumpUntil: fixed(late),
          secondsAtTopSpeed: fixed((late - early) / (cruise + nitro.gain)) });
      }
    }
  }
  last = 0;
  for (const row of inputs) {
    check(Array.isArray(row) && row.length === 2 && Number.isFinite(row[0]) &&
      row[0] >= last && row[0] < length && ['left','right','jump','nitro'].includes(row[1]),
      'invalid or out of order input ' + JSON.stringify(row));
    last = row[0];
  }
  const g = newRace(track);
  let i = 0;
  const budget = Math.min(2_000_000, Math.ceil((10 + 3 * length / cruise) / DT));
  for (let n = 0; n < budget && !g.finished; n++) {
    while (i < inputs.length && g.d >= inputs[i][0]) {
      check(input(g, inputs[i][1]), 'ignored input ' + JSON.stringify(inputs[i]));
      i++;
    }
    step(g);
    check(!g.hits, 'replay missed an event near ' + fixed(g.d) + ' m');
  }
  check(g.finished, 'simulation step budget exceeded');
  check(i === inputs.length && g.done.size === events.length, 'unconsumed inputs or events');
  return { name: track.name, length, seconds: fixed(g.time), drifts: g.driftCount,
    cleared: g.cleared, hits: g.hits, inputs: i, windows };
}

try {
  check(process.argv.length <= 3, 'Usage: node scripts/check-track.mjs [track.json]');
  const file = process.argv[2] ?? new URL('../assets/starter/track.json', import.meta.url);
  const source = (await readFile(file, 'utf8')).replace(/^\uFEFF/, '');
  console.log(JSON.stringify(verify(JSON.parse(source)), null, 2));
} catch (error) {
  console.error('Track check failed:', error.message);
  process.exitCode = 1;
}
