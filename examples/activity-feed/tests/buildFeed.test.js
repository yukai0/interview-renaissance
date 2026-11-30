const { buildFeed } = require('../src/buildFeed');
const sampleEvents = require('../fixtures/sampleEvents');
const sampleProfiles = require('../fixtures/sampleProfiles');

function runTests() {
  const results = [];
  function check(name, fn) {
    try { fn(); results.push({ name, pass: true }); }
    catch (error) { results.push({ name, pass: false, error: String(error && error.message || error) }); }
  }
  function equal(actual, expected) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(`Expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`);
    }
  }
  check('Preserves event order and output shape', () => {
    equal(buildFeed(sampleEvents, sampleProfiles), [
      { id: 'e1', message: 'Updated the docs', author: 'Morgan', createdAt: '2026-01-01' },
      { id: 'e2', message: 'Opened an issue', author: 'Unknown author', createdAt: '2026-01-02' },
      { id: 'e3', message: 'Fixed a bug', author: 'Avery', createdAt: '2026-01-03' }
    ]);
  });
  check('Uses the fallback for a missing profile', () => {
    equal(buildFeed([{ id: 1, authorId: 99, message: 'Hi', createdAt: 'today' }], [])[0].author, 'Unknown author');
  });
  check('Handles empty inputs', () => { equal(buildFeed([], []), []); });
  check('Uses the first matching profile', () => {
    equal(buildFeed([{ id: 1, authorId: 1, message: 'Hi', createdAt: 'today' }], [{ id: 1, name: 'First' }, { id: 1, name: 'Second' }])[0].author, 'First');
  });
  check('Does not mutate input arrays or records', () => {
    const events = [{ id: 1, authorId: 1, message: 'Hi', createdAt: 'today' }];
    const profiles = [{ id: 1, name: 'First' }];
    const before = JSON.stringify({ events, profiles });
    buildFeed(events, profiles);
    equal(JSON.stringify({ events, profiles }), before);
  });
  return results;
}
module.exports = { runTests };
if (require.main === module) {
  const results = runTests();
  for (const result of results) console.log(`${result.pass ? 'PASS' : 'FAIL'} ${result.name}${result.error ? ': ' + result.error : ''}`);
  if (results.some((result) => !result.pass)) process.exitCode = 1;
}
