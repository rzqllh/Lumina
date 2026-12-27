import { vi } from 'vitest';

// Test-only legacy query fixtures exercise the relocated trusted server
// adapters. This module is never imported by application or Worker runtime.
export const supabase = {
  from: vi.fn(),
  rpc: vi.fn(),
  auth: {
    getSession: vi.fn(),
    onAuthStateChange: vi.fn(),
    signInWithOAuth: vi.fn(),
    signOut: vi.fn(),
  },
};
