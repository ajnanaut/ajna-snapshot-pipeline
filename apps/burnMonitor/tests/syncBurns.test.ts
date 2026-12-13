import { execFile } from 'node:child_process';
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

const exec = promisify(execFile);

describe('snapshot refresh', () => {
  it('preserves existing snapshots if burn events do not match total supply', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'ajnanaut-sync-test-'));
    const moduleDirectory = join(directory, 'apps/burnMonitor');
    try {
      await mkdir(moduleDirectory, { recursive: true });
      await cp(
        fileURLToPath(new URL('../src', import.meta.url)),
        join(moduleDirectory, 'src'),
        { recursive: true },
      );
      await mkdir(join(moduleDirectory, 'scripts'));
      await mkdir(join(moduleDirectory, 'data'));
      await cp(
        fileURLToPath(new URL('../scripts/sync-burns.ts', import.meta.url)),
        join(moduleDirectory, 'scripts/sync-burns.ts'),
      );
      await writeFile(
        join(moduleDirectory, 'data/burns.json'),
        'existing burns\n',
      );
      await writeFile(
        join(moduleDirectory, 'data/summary.json'),
        'existing summary\n',
      );
      await writeFile(join(directory, 'package.json'), '{"type":"module"}\n');
      await writeFile(
        join(directory, 'mock-fetch.mjs'),
        `
        globalThis.fetch = async (_url, init) => {
          const method = init?.body && JSON.parse(init.body).method;
          const result = method === 'eth_blockNumber' ? '0x113dbec'
            : method === 'eth_call' ? '0x1' : [];
          return new Response(JSON.stringify({ result }));
        };
      `,
      );

      await expect(
        exec(
          process.execPath,
          [
            '--import',
            'tsx',
            '--import',
            join(directory, 'mock-fetch.mjs'),
            join(moduleDirectory, 'scripts/sync-burns.ts'),
          ],
          { env: { ...process.env, BLOCKSCOUT_API_KEY: 'fixture-key' } },
        ),
      ).rejects.toMatchObject({
        stderr: expect.stringContaining('do not match totalSupply'),
      });
      expect(
        await readFile(join(moduleDirectory, 'data/burns.json'), 'utf8'),
      ).toBe('existing burns\n');
      expect(
        await readFile(join(moduleDirectory, 'data/summary.json'), 'utf8'),
      ).toBe('existing summary\n');
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
