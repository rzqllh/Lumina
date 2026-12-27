import { z } from 'zod';

/** Opaque identifiers are validated for presence; the server checks identity and workspace authorization. */
export const requestIdSchema = z.string().min(1);

/** SQL DATE values use the same canonical form as the existing date controls. */
export const calendarDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Invalid calendar date');

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

/** JSONB payloads (dynamic brief answers) must remain actual serializable JSON data. */
export const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.null(),
    z.boolean(),
    z.number().finite(),
    z.string(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ])
);
