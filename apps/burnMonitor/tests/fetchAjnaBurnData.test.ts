import { describe, expect, it } from 'vitest';

import fixture from './fixtures/blockscout/provider-responses.json' with { type: 'json' };
import { AJNA } from '../src/config/ajna.js';
import { fetchAjnaBurnData } from '../src/providers/blockscout/fetchAjnaBurnData.js';

type Fetcher = (url: URL, init?: RequestInit) => Promise<Response>;

function response(body: unknown): Response {
  return new Response(JSON.stringify(body));
}

function mockFetcher(
  logs: (from: number, to: number) => unknown,
  calls: { url: URL; init?: RequestInit }[] = [],
): Fetcher {
  return async (url, init) => {
    calls.push({ url, init });
    if (init?.method === 'POST') {
      const rpc = JSON.parse(String(init.body)) as { method: string };
      return response(
        rpc.method === 'eth_blockNumber'
          ? fixture.headBlock
          : fixture.totalSupply,
      );
    }
    return response(
      logs(
        Number(url.searchParams.get('fromBlock')),
        Number(url.searchParams.get('toBlock')),
      ),
    );
  };
}

describe('fetchAjnaBurnData', () => {
  it('splits full log ranges and reads supply at the indexed block', async () => {
    const calls: { url: URL; init?: RequestInit }[] = [];
    const full = Array.from({ length: 1_000 }, () => fixture.logTemplate);
    const data = await fetchAjnaBurnData('fixture-key', {
      fetcher: mockFetcher((from, to) => {
        if (from === AJNA.burnSeriesStartBlock && to === 18_078_700)
          return { result: full };
        return from === AJNA.burnSeriesStartBlock
          ? { result: [fixture.logTemplate, fixture.zeroValueLog] }
          : fixture.lastPage;
      }, calls),
    });
    expect(data.logs).toHaveLength(2);
    expect(data.logs.map((log) => log.transactionHash)).toEqual([
      fixture.logTemplate.transactionHash,
      fixture.lastPage.result[0].transactionHash,
    ]);
    expect(data.currentTotalSupplyRaw).toBe(4n * 10n ** 18n);
    const ranges = calls
      .filter(({ init }) => !init?.method)
      .map(({ url }) => [
        Number(url.searchParams.get('fromBlock')),
        Number(url.searchParams.get('toBlock')),
      ]);
    const midpoint = Math.floor((AJNA.burnSeriesStartBlock + 18_078_700) / 2);
    expect(ranges).toEqual([
      [AJNA.burnSeriesStartBlock, 18_078_700],
      [AJNA.burnSeriesStartBlock, midpoint],
      [midpoint + 1, 18_078_700],
    ]);
    const rpc = calls.filter(({ init }) => init?.method === 'POST');
    expect(JSON.parse(String(rpc[1]?.init?.body))).toMatchObject({
      method: 'eth_call',
      params: [{ to: AJNA.contractAddress }, '0x113dbec'],
    });
  });

  it('keeps every event when ranges need repeated splitting', async () => {
    const start = AJNA.burnSeriesStartBlock;
    const data = await fetchAjnaBurnData('fixture-key', {
      indexedThroughBlock: start + 3,
      fetcher: mockFetcher((from, to) => ({
        result:
          from === to
            ? [
                {
                  ...fixture.logTemplate,
                  blockNumber: `0x${from.toString(16)}`,
                },
              ]
            : Array.from({ length: 1_000 }, () => fixture.logTemplate),
      })),
    });

    expect(data.logs.map((log) => log.blockNumber)).toEqual([
      start,
      start + 1,
      start + 2,
      start + 3,
    ]);
  });

  it.each([
    ['HTTP error', () => new Response('', { status: 429 }), 'HTTP 429'],
    [
      'RPC error',
      () => response({ error: { message: 'RPC unavailable' } }),
      'RPC unavailable',
    ],
    ['missing result', () => response({}), 'response missing result'],
    [
      'invalid logs',
      () => response({ result: { unexpected: true } }),
      'Invalid Blockscout logs response',
    ],
  ])('rejects a %s response', async (_name, makeResponse, message) => {
    await expect(
      fetchAjnaBurnData('fixture-key', {
        indexedThroughBlock: 18_078_700,
        fetcher: async () => makeResponse(),
      }),
    ).rejects.toThrow(message);
  });

  it('fails rather than silently truncate a single overloaded block', async () => {
    await expect(
      fetchAjnaBurnData('fixture-key', {
        indexedThroughBlock: AJNA.burnSeriesStartBlock,
        fetcher: mockFetcher(() => ({
          result: Array.from({ length: 1_000 }, () => fixture.logTemplate),
        })),
      }),
    ).rejects.toThrow('log limit reached within block');
  });

  it('treats an empty range as no events', async () => {
    const data = await fetchAjnaBurnData('fixture-key', {
      indexedThroughBlock: 18_078_700,
      fetcher: mockFetcher(() => ({
        message: 'No records found',
        result: 'No records found',
      })),
    });
    expect(data.logs).toEqual([]);
  });

  it('surfaces Blockscout API errors', async () => {
    await expect(
      fetchAjnaBurnData('fixture-key', {
        indexedThroughBlock: 18_078_700,
        fetcher: mockFetcher(() => fixture.apiError),
      }),
    ).rejects.toThrow('Max rate limit reached');
  });
});
