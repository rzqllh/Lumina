import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

describe('reduced motion stylesheet contract', () => {
  it('suppresses animation without erasing positioning transforms for dialogs and indicators', () => {
    const css = readFileSync('src/styles/globals.css', 'utf8');
    const reduced = css.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/)?.[1];
    expect(reduced).toBeDefined();
    expect(reduced).toMatch(/animation-duration:\s*0\.01ms/);
    expect(reduced).toMatch(/transition-duration:\s*0\.01ms/);
    expect(reduced).not.toMatch(/transform:\s*none/);
  });
});
