import { z } from 'zod';

export const envSchema = z.object({
  VITE_SUPABASE_URL: z.string().url(),
  VITE_SUPABASE_ANON_KEY: z.string().min(1),
});

// Fail loudly during startup if required environment variables are absent.
// Do NOT use silent production-project fallbacks — even anon credentials must
// come from explicit configuration so local/CI environments are never silently
// connected to the live Supabase project.
export const env = envSchema.parse({
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY,
});
