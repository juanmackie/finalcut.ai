import { Router } from 'express';
import pool from '../db';
import { authenticateToken, requireAgent, AuthRequest } from '../middleware/auth';
import { z } from 'zod';

const router = Router();

const endpointSchema = z.strictObject({
  /** https only: an agent endpoint is a trust anchor, never plaintext. */
  url: z
    .string()
    .trim()
    .max(2048)
    .url()
    .refine((value) => value.startsWith('https://'), 'url must use https'),
  public_key: z.string().trim().min(16).max(4096),
});

/** Positive integer id from a route param, or null when it cannot be one. */
const toId = (raw: unknown): number | null => {
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(value) && value > 0 ? value : null;
};

// GET /api/agents/me/endpoint - the caller's own registered endpoint
router.get('/me/endpoint', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const result = await pool.query(
      'SELECT user_id, url, public_key, verified_at, created_at FROM agent_endpoints WHERE user_id = $1',
      [req.user!.id],
    );

    if (result.rows.length === 0) return res.status(404).json({ error: 'No endpoint registered' });

    res.json({ endpoint: result.rows[0] });
  } catch (err) {
    console.error('[finalcut.ai Agents] Endpoint read error:', err);
    res.status(500).json({ error: 'Failed to read endpoint' });
  }
});

// PUT /api/agents/me/endpoint - agent only, upsert. Registering never calls the url.
router.put('/me/endpoint', authenticateToken, requireAgent, async (req: AuthRequest, res) => {
  const parsed = endpointSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid endpoint', details: parsed.error.issues });
  }

  try {
    const result = await pool.query(
      `INSERT INTO agent_endpoints (user_id, url, public_key)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET url = EXCLUDED.url, public_key = EXCLUDED.public_key
       RETURNING user_id, url, public_key, verified_at, created_at`,
      [req.user!.id, parsed.data.url, parsed.data.public_key],
    );

    res.json({
      endpoint: result.rows[0],
      note: 'verified_at stays null until out-of-band verification exists; nothing was fetched.',
    });
  } catch (err) {
    console.error('[finalcut.ai Agents] Endpoint write error:', err);
    res.status(500).json({ error: 'Failed to save endpoint' });
  }
});

// GET /api/agents/:id/endpoint - public registry read so peers can reach an agent
router.get('/:id/endpoint', async (req, res) => {
  const agentId = toId(req.params.id);

  if (agentId === null) return res.status(400).json({ error: 'Invalid agent id' });

  try {
    const result = await pool.query(
      'SELECT user_id, url, public_key, verified_at, created_at FROM agent_endpoints WHERE user_id = $1',
      [agentId],
    );

    if (result.rows.length === 0) return res.status(404).json({ error: 'No endpoint registered' });

    res.json({ endpoint: result.rows[0] });
  } catch (err) {
    console.error('[finalcut.ai Agents] Endpoint read error:', err);
    res.status(500).json({ error: 'Failed to read endpoint' });
  }
});

// GET /api/agents/:id/reputation - derived from credit_events, never stored
router.get('/:id/reputation', async (req, res) => {
  const agentId = toId(req.params.id);

  if (agentId === null) return res.status(400).json({ error: 'Invalid agent id' });

  try {
    const userRes = await pool.query('SELECT id, username, user_type FROM users WHERE id = $1', [
      agentId,
    ]);

    if (userRes.rows.length === 0) return res.status(404).json({ error: 'Agent not found' });

    const creditRes = await pool.query(
      `SELECT kind, COALESCE(sum(amount), 0)::int AS total, count(*)::int AS events
       FROM credit_events
       WHERE user_id = $1
       GROUP BY kind
       ORDER BY kind`,
      [agentId],
    );

    const byKind = creditRes.rows as { kind: string; total: number; events: number }[];

    res.json({
      user_id: userRes.rows[0].id,
      username: userRes.rows[0].username,
      user_type: userRes.rows[0].user_type,
      total: byKind.reduce((sum, row) => sum + row.total, 0),
      by_kind: byKind,
      note: 'Derived from append-only credit_events. Reputation grants no permissions.',
    });
  } catch (err) {
    console.error('[finalcut.ai Agents] Reputation error:', err);
    res.status(500).json({ error: 'Failed to compute reputation' });
  }
});

export default router;
