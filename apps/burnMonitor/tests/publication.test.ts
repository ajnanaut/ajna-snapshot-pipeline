import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('snapshot publication', () => {
  it('keeps the public data URLs mapped to the burn monitor snapshots', async () => {
    const config = JSON.parse(
      await readFile(new URL('../../../vercel.json', import.meta.url), 'utf8'),
    ) as { rewrites: { source: string; destination: string }[] };
    expect(config.rewrites).toContainEqual({
      source: '/data/:path*',
      destination: '/apps/burnMonitor/data/:path*',
    });
    for (const file of ['summary.json', 'burns.json']) {
      expect(
        JSON.parse(
          await readFile(new URL(`../data/${file}`, import.meta.url), 'utf8'),
        ),
      ).toBeDefined();
    }
  });
});
