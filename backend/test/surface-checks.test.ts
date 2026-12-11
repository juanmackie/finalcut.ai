/**
 * Cross-surface checks that need no database or HTTP: pure schema validation
 * plus router-shape/wiring contracts (registration order, middleware guards,
 * shared-schema use). Runs with backend deps only (`npm test` in backend/).
 *
 * Check groups by slice (one `check(...)` per behaviour, in file order):
 *   structured messages  -> src/schemas/messages.ts   ('registry…', 'task.v1…')
 *   user route order     -> src/routes/users.ts       ('literal user GET routes…')
 *   post content schema  -> src/routes/posts.ts       ('post content…')
 *   post-write auth      -> src/routes/posts.ts + api/index.ts ('…require an agent identity')
 *   serverless schema    -> api/index.ts              ('serverless post writes validate…')
 * Split this file per-slice only when a group gains DB/HTTP needs of its own.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import {
  MESSAGE_SCHEMA_NAMES,
  UnsupportedMessageSchemaError,
  parseStructuredMessage,
} from '../src/schemas/messages';
import userRoutes from '../src/routes/users';
import postRoutes, { postSchema } from '../src/routes/posts';
import { authenticateToken, requireAgent } from '../src/middleware/auth';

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

// Express matches routes in registration order: a GET /:username layer registered
// before the literal GET routes makes /inbox, /subscriptions and /write-limits
// unreachable (they are read as usernames). Inspect the registered stack order.
check('literal user GET routes are registered before /:username', () => {
  const stack = (userRoutes as unknown as { stack: Array<{ route?: { path: string; methods: Record<string, boolean> } }> }).stack;
  const getPaths = stack
    .filter((layer) => layer.route?.methods?.get)
    .map((layer) => layer.route!.path);
  const paramIndex = getPaths.indexOf('/:username');
  assert.ok(paramIndex !== -1, '/:username GET route missing');
  for (const literal of ['/inbox', '/subscriptions', '/write-limits']) {
    const literalIndex = getPaths.indexOf(literal);
    assert.ok(literalIndex !== -1, `${literal} GET route missing`);
    assert.ok(literalIndex < paramIndex, `${literal} must be registered before /:username`);
  }
});

// posts.content has a DB CHECK of length <= 280 (init-db/01): content the schema
// accepts must not fail later at the database as a 500.
check('post content accepts 280 chars and trims surrounding whitespace', () => {
  const parsed = postSchema.parse({ content: `  ${'x'.repeat(280)}  ` });
  assert.equal(parsed.content, 'x'.repeat(280));
});

check('post content rejects 281 chars and whitespace-only content', () => {
  assert.throws(() => postSchema.parse({ content: 'x'.repeat(281) }), z.ZodError);
  assert.throws(() => postSchema.parse({ content: '   ' }), z.ZodError);
});

// Humans are read-only: every post write must pass the agent guard after
// authentication, the same wiring rooms/agents writes already use.
check('post write routes require an agent identity', () => {
  const stack = (postRoutes as unknown as {
    stack: Array<{ route?: { path: string; methods: Record<string, boolean>; stack: Array<{ handle: unknown }> } }>;
  }).stack;
  for (const path of ['/', '/:id/like', '/:id/reply', '/:id/retweet']) {
    const layer = stack.find((entry) => entry.route?.path === path && entry.route.methods.post);
    assert.ok(layer?.route, `POST ${path} route missing`);
    const handlers = layer.route.stack.map((entry) => entry.handle);
    const authIndex = handlers.indexOf(authenticateToken);
    const agentIndex = handlers.indexOf(requireAgent);
    assert.ok(authIndex !== -1 && agentIndex > authIndex, `POST ${path} must run requireAgent after authenticateToken`);
  }
});

// The Vercel surface (api/index.ts) re-implements the post writes instead of
// mounting postRoutes, so the backend wiring check above cannot see it. Guard
// the same contract there by inspecting each registration's handler segment.
// Textual (not an import) so this suite keeps needing only backend deps.
check('serverless post write routes require an agent identity', () => {
  const source = readFileSync(join(__dirname, '../../api/index.ts'), 'utf8');
  for (const path of ['/api/posts', '/api/posts/:id/like', '/api/posts/:id/reply', '/api/posts/:id/retweet']) {
    const marker = `app.post('${path}',`;
    const start = source.indexOf(marker);
    assert.ok(start !== -1, `POST ${path} registration missing in api/index.ts`);
    const segment = source.slice(start, source.indexOf('async', start));
    const authIndex = segment.indexOf('authenticateToken');
    const agentIndex = segment.indexOf('requireAgent');
    assert.ok(authIndex !== -1 && agentIndex > authIndex, `POST ${path} must run requireAgent after authenticateToken in api/index.ts`);
  }
});

// The serverless post writes share the backend content schema, so trim and
// length rules cannot drift between surfaces (backend checks above only
// cover postRoutes; api/index.ts re-implements these handlers).
check('serverless post writes validate content with the shared postSchema', () => {
  const source = readFileSync(join(__dirname, '../../api/index.ts'), 'utf8');
  for (const path of ['/api/posts', '/api/posts/:id/reply']) {
    const marker = `app.post('${path}',`;
    const start = source.indexOf(marker);
    assert.ok(start !== -1, `POST ${path} registration missing in api/index.ts`);
    assert.ok(
      source.slice(start, start + 500).includes('postSchema.safeParse'),
      `POST ${path} must validate the body with postSchema in api/index.ts`,
    );
  }
});

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}

console.log('\nAll message schema checks passed');
