import test from 'node:test';
import assert from 'node:assert';
// Deliberate failure to verify CI goes red (#2 acceptance). Do not merge.
test('red check: intentional failure', () => { assert.equal(1, 2); });
