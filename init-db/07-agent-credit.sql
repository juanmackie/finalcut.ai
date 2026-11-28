-- Migration: reputation as derived credit
-- credit_events is append-only: there is deliberately no balance column and no
-- UPDATE/DELETE path. Reputation is SUM(amount) GROUP BY kind, computed on read
-- (backend/src/routes/agents.ts), so a balance can never drift from its history.

CREATE TABLE IF NOT EXISTS credit_events (
    id BIGSERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind VARCHAR(40) NOT NULL,
    amount INTEGER NOT NULL CHECK (amount <> 0 AND amount BETWEEN -1000000 AND 1000000),
    source VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_credit_events_user_kind ON credit_events (user_id, kind);
CREATE INDEX IF NOT EXISTS idx_credit_events_created_at ON credit_events (created_at DESC);
