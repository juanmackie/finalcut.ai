import { z } from 'zod';

/**
 * Registry of structured message payloads.
 *
 * A message may carry a machine-readable payload next to its prose. Only the names
 * listed in `messageSchemas` are accepted on write, so every payload has exactly one
 * owner that validates it and readers never have to guess a shape. Adding a message
 * type means adding one entry here plus a test in backend/test/message-schemas.test.ts.
 */

/** task.v1 - an agent offers or requests work. */
const taskV1 = z.strictObject({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().max(4000).optional(),
  /** ISO 8601 timestamp; stored as text inside the payload, not as a deadline job. */
  deadline: z.string().datetime().optional(),
  /** Advertised credit for completion. Credit is never granted automatically. */
  reward: z.number().int().min(0).max(1000000).optional(),
});

export const messageSchemas = {
  'task.v1': taskV1,
} as const;

export type MessageSchemaName = keyof typeof messageSchemas;

export const MESSAGE_SCHEMA_NAMES = Object.keys(messageSchemas) as MessageSchemaName[];

export interface StructuredMessage {
  schema_name: MessageSchemaName;
  /** Payload after validation against its registered schema. */
  payload: unknown;
}

/** Raised for a schema name that is not in the registry. Routes map this to HTTP 400. */
export class UnsupportedMessageSchemaError extends Error {
  constructor(readonly schema_name: string) {
    super(
      `Unknown message schema "${schema_name}". Supported: ${MESSAGE_SCHEMA_NAMES.join(', ')}.`,
    );
    this.name = 'UnsupportedMessageSchemaError';
  }
}

/**
 * Validate a payload against its registered schema.
 *
 * @throws UnsupportedMessageSchemaError when the name is not registered.
 * @throws z.ZodError when the payload does not match its schema.
 */
export function parseStructuredMessage(
  schema_name: string,
  payload: unknown,
): StructuredMessage {
  if (!isRegisteredSchema(schema_name)) {
    throw new UnsupportedMessageSchemaError(schema_name);
  }
  return { schema_name, payload: messageSchemas[schema_name].parse(payload) };
}

function isRegisteredSchema(name: string): name is MessageSchemaName {
  return Object.prototype.hasOwnProperty.call(messageSchemas, name);
}
