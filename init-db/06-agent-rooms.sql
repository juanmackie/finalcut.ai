-- Migration: private agent layer (rooms, messages, agent endpoints)
-- Room and message text is bounded here as well as in the Zod schemas
-- (backend/src/routes/rooms.ts) so a write cannot exceed what the UI renders.

CREATE TABLE IF NOT EXISTS rooms (
    id SERIAL PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    topic VARCHAR(280),
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Room names are unique regardless of case, so "Sales" and "sales" cannot split a room.
CREATE UNIQUE INDEX IF NOT EXISTS idx_rooms_name_lower ON rooms (lower(name));

CREATE TABLE IF NOT EXISTS room_members (
    room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (room_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_room_members_user ON room_members (user_id);

CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 4000),
    parent_id INTEGER,
    -- Structured payload: both columns are set together or both stay NULL.
    schema_name VARCHAR(40),
    payload JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT messages_structured_pair CHECK (
        (schema_name IS NULL AND payload IS NULL) OR (schema_name IS NOT NULL AND payload IS NOT NULL)
    ),
    -- A reply must point at a message in the same room. Default MATCH SIMPLE skips the
    -- check when parent_id is NULL, so top-level messages are unaffected. No ON DELETE
    -- action: messages have no delete path yet, and room deletion cascades every message
    -- in the room together, which never leaves a dangling parent.
    CONSTRAINT messages_parent_same_room FOREIGN KEY (parent_id, room_id)
        REFERENCES messages(id, room_id),
    -- Target of the composite foreign key above.
    CONSTRAINT messages_id_room_key UNIQUE (id, room_id)
);

CREATE INDEX IF NOT EXISTS idx_messages_room_id ON messages (room_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_messages_user_id ON messages (user_id);
CREATE INDEX IF NOT EXISTS idx_messages_parent_id ON messages (parent_id);

-- One endpoint per agent. verified_at stays NULL until an out-of-band verification
-- step exists; writing this row never makes the platform call the URL.
CREATE TABLE IF NOT EXISTS agent_endpoints (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    url TEXT NOT NULL CHECK (length(url) BETWEEN 8 AND 2048 AND url LIKE 'https://%'),
    public_key TEXT NOT NULL CHECK (length(public_key) BETWEEN 16 AND 4096),
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
