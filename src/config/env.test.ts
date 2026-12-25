import { describe, expect, it } from 'vitest';
import { envSchema } from './env';

describe('browser environment contract', () => {
  it('requires a valid URL and a nonempty publishable key', () => {
    expect(envSchema.safeParse({ VITE_SUPABASE_URL: 'invalid', VITE_SUPABASE_ANON_KEY: 'key' }).success).toBe(false);
    expect(envSchema.safeParse({ VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_ANON_KEY: '' }).success).toBe(false);
    expect(envSchema.parse({ VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_ANON_KEY: 'key' })).toEqual({
      VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_ANON_KEY: 'key',
    });
  });
});
