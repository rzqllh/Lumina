import { describe, expect, it } from 'vitest';
import { safeReturnTo, safeWebUrl, webUrlSchema } from './safe-url';

describe('auth redirect target', () => {
  it.each(['/\\evil.example', '/\t/evil.example', '/\n/evil.example', '//evil.example', 'https://evil.example', '/a/..//evil.example', '/login', '/auth/callback'])('rejects unsafe or looping redirect %s', value => {
    expect(safeReturnTo(value)).toBeNull();
  });
  it.each(['/', '/projects', '/projects/fixture?tab=files#item', '/project?q=%2F'])('preserves local routes %s', value => {
    expect(safeReturnTo(value)).toBe(value);
  });
});

describe('web navigation URL', () => {
  it.each(['javascript:void(0)', 'data:text/html,fixture', 'ftp://fixture.example', '//fixture.example', 'https://trusted.example@evil.example/', 'https://fixture.example/\npath'])('rejects unsafe hyperlink %s', value => {
    expect(safeWebUrl(value)).toBeNull();
    expect(webUrlSchema.safeParse(value).success).toBe(false);
  });
  it.each(['https://drive.google.com/drive/folders/test', 'http://fixture.example/path?x=1'])('preserves valid web links %s', value => {
    expect(safeWebUrl(value)).toBe(value);
    expect(webUrlSchema.safeParse(value).success).toBe(true);
  });
});
