const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { buildFeed } = require('../src/buildFeed');
const { formatFeedItem } = require('../src/formatFeedItem');

// Keep the staff baseline fixed so a candidate can rerun the comparison after editing.
function baseline(events, profiles) {
  return events.map((event) => {
    const profile = profiles.find((item) => item.id === event.authorId);
    return formatFeedItem(event, profile);
  });
}

function makeInputs(size) {
  let seed = 13579;
  const profiles = Array.from({ length: size }, (_, i) => ({ id: `u${i}`, name: `Person ${i}` }));
  const events = Array.from({ length: size }, (_, i) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return { id: i, authorId: `u${seed % size}`, message: `Activity ${i}`, createdAt: '2026-01-01' };
  });
  return { events, profiles };
}

function median(samples) {
  return samples.sort((a, b) => a - b)[Math.floor(samples.length / 2)];
}

function measure(fn, input) {
  const start = performance.now();
  fn(input.events, input.profiles);
  return performance.now() - start;
}

for (const size of [250, 5000]) {
  const input = makeInputs(size);
  const snapshot = JSON.stringify(input);
  const expected = baseline(input.events, input.profiles);
  assert.deepEqual(buildFeed(input.events, input.profiles), expected);
  assert.equal(JSON.stringify(input), snapshot, 'Candidate changed the benchmark inputs');

  const referenceTimes = [];
  const candidateTimes = [];
  for (let trial = 0; trial < 7; trial++) {
    if (trial % 2 === 0) {
      referenceTimes.push(measure(baseline, input));
      candidateTimes.push(measure(buildFeed, input));
    } else {
      candidateTimes.push(measure(buildFeed, input));
      referenceTimes.push(measure(baseline, input));
    }
  }
  assert.equal(JSON.stringify(input), snapshot, 'Candidate changed the benchmark inputs');
  console.log(`${size.toLocaleString()} events and profiles: staff ${median(referenceTimes).toFixed(2)} ms | current ${median(candidateTimes).toFixed(2)} ms`);
}
