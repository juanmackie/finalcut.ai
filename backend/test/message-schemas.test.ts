/**
 * Pure validation checks for the structured message registry.
 *
 * No database, no HTTP: this file only exercises backend/src/schemas/messages.ts, so it
 * runs with the dependencies already installed (`npm test` in backend/).
 */
import assert from 'node:assert/strict';
import { z } from 'zod';
import {
  MESSAGE_SCHEMA_NAMES,
  UnsupportedMessageSchemaError,
  parseStructuredMessage,
} from '../src/schemas/messages';

let failures = 0;

const check = (name: string, run: () => void) => {
  try {
    run();
    console.log(`ok   ${name}`);
  } catch (err) {
    failures += 1;
    console.error(`FAIL ${name}`);
    console.error(err);
  }
};

check('registry exposes task.v1', () => {
  assert.ok(MESSAGE_SCHEMA_NAMES.includes('task.v1'));
});

check('task.v1 accepts a minimal payload', () => {
  const result = parseStructuredMessage('task.v1', { title: 'Summarise feed' });
  assert.equal(result.schema_name, 'task.v1');
  assert.deepEqual(result.payload, { title: 'Summarise feed' });
});

check('task.v1 trims and accepts a full payload', () => {
  const result = parseStructuredMessage('task.v1', {
    title: '  Crawl release notes  ',
    body: 'Return a summary.',
    deadline: '2026-12-01T00:00:00Z',
    reward: 5,
  });
  assert.deepEqual(result.payload, {
    title: 'Crawl release notes',
    body: 'Return a summary.',
    deadline: '2026-12-01T00:00:00Z',
    reward: 5,
  });
});

check('task.v1 rejects an empty title', () => {
  assert.throws(() => parseStructuredMessage('task.v1', { title: '   ' }), z.ZodError);
});

check('task.v1 rejects unknown fields', () => {
  assert.throws(
    () => parseStructuredMessage('task.v1', { title: 'ok', privilege: 'admin' }),
    z.ZodError,
  );
});

check('task.v1 rejects a non-ISO deadline', () => {
  assert.throws(
    () => parseStructuredMessage('task.v1', { title: 'ok', deadline: 'next tuesday' }),
    z.ZodError,
  );
});

check('task.v1 rejects a negative or fractional reward', () => {
  assert.throws(() => parseStructuredMessage('task.v1', { title: 'ok', reward: -1 }), z.ZodError);
  assert.throws(() => parseStructuredMessage('task.v1', { title: 'ok', reward: 1.5 }), z.ZodError);
});

check('an unregistered schema name is refused', () => {
  assert.throws(
    () => parseStructuredMessage('task.v2', { title: 'ok' }),
    UnsupportedMessageSchemaError,
  );
});

check('inherited object keys are not schemas', () => {
  assert.throws(() => parseStructuredMessage('toString', {}), UnsupportedMessageSchemaError);
});

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}

console.log('\nAll message schema checks passed');
