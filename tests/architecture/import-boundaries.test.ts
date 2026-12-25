import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import ts from 'typescript';

const sourceRoot = path.resolve('src');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const name = path.join(dir, entry.name);
    return entry.isDirectory() ? sourceFiles(name) : /\.tsx?$/.test(name) && !/\.(test|spec)\.tsx?$/.test(name) ? [name] : [];
  });
}

function sourceImport(file: string, specifier: string): string[] | undefined {
  const target = specifier.startsWith('@/') ? path.resolve(sourceRoot, specifier.slice(2))
    : specifier.startsWith('.') ? path.resolve(path.dirname(file), specifier) : undefined;
  if (!target) return;
  const relative = path.relative(sourceRoot, target);
  if (relative.startsWith('..')) return;
  return relative.split(path.sep);
}

describe('frontend dependency direction', () => {
  it('keeps lower layers independent of app and uses feature public indexes', () => {
    const failures: string[] = [];
    for (const file of sourceFiles(sourceRoot)) {
      const relative = path.relative(sourceRoot, file);
      const caller = relative.split(path.sep);
      for (const { fileName: specifier } of ts.preProcessFile(readFileSync(file, 'utf8'), true, true).importedFiles) {
        const target = sourceImport(file, specifier);
        if (!target) continue;
        const sharedLayer = ['components', 'lib', 'config', 'styles', 'hooks', 'stores', 'types'].includes(caller[0]);
        const sameFeature = caller[0] === 'features' && caller[1] === target[1];
        const directIndex = target.length === 2 || (target.length === 3 && /^index(?:\.ts)?$/.test(target[2]));
        if ((caller[0] !== 'app' && caller[0] !== 'main.tsx' && target[0] === 'app')
            || (sharedLayer && target[0] === 'features')
            || (target[0] === 'features' && !sameFeature && !directIndex)) {
          failures.push(relative + ' → ' + specifier);
        }
      }
    }
    expect(failures).toEqual([]);
  });
  it('keeps TypeScript non-component filenames in kebab-case', () => {
    const failures = sourceFiles(sourceRoot)
      .filter((file) => file.endsWith('.ts') && !/^[a-z][a-z0-9.-]*\.ts$/.test(path.basename(file)))
      .map((file) => path.relative(sourceRoot, file));
    expect(failures).toEqual([]);
  });
});
