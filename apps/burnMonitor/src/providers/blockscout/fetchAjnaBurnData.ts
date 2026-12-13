import { AJNA } from '../../config/ajna.js';
import type { BurnData, BurnLog } from '../../types/burnData.js';

const API_URL = 'https://api.blockscout.com/v2/api';
const RPC_URL = `https://api.blockscout.com/${AJNA.chainId}/json-rpc`;
const TRANSFER_TOPIC =
  '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const ZERO_ADDRESS_TOPIC = `0x${'0'.repeat(64)}`;
// Blockscout caps log responses at 1,000 entries. A full response may be truncated.
const LOG_LIMIT = 1_000;

interface BlockscoutLog {
  readonly blockNumber: string;
  readonly data: string;
  readonly logIndex: string;
  readonly timeStamp: string;
  readonly transactionHash: string;
}

interface ApiResponse<Result> {
  readonly result?: Result;
  readonly error?: { message: string };
}

type Fetcher = (url: URL, init?: RequestInit) => Promise<Response>;

function hexToNumber(value: string): number {
  return Number(BigInt(value === '0x' ? 0 : value));
}

/** Fetches AJNA burn transfers and total supply from Blockscout. */
export async function fetchAjnaBurnData(
  apiKey: string,
  options: {
    readonly fetcher?: Fetcher;
    readonly indexedThroughBlock?: number;
  } = {},
): Promise<BurnData> {
  const fetcher = options.fetcher ?? globalThis.fetch;

  async function request<Result>(
    url: URL,
    init?: RequestInit,
  ): Promise<Result> {
    url.searchParams.set('apikey', apiKey);
    const response = await fetcher(url, {
      ...init,
      headers: { 'User-Agent': 'Mozilla/5.0', ...init?.headers },
    });
    if (!response.ok) {
      throw new Error(`Blockscout request failed: HTTP ${response.status}.`);
    }
    const body = (await response.json()) as ApiResponse<Result>;
    if (body.error)
      throw new Error(`Blockscout RPC error: ${body.error.message}`);
    if (body.result === undefined)
      throw new Error('Blockscout response missing result.');
    return body.result;
  }

  function rpc(method: string, params: unknown[]): Promise<string> {
    return request<string>(new URL(RPC_URL), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
  }

  async function getLogs(
    fromBlock: number,
    toBlock: number,
  ): Promise<BlockscoutLog[]> {
    const url = new URL(API_URL);
    url.search = new URLSearchParams({
      chain_id: String(AJNA.chainId),
      module: 'logs',
      action: 'getLogs',
      address: AJNA.contractAddress,
      fromBlock: String(fromBlock),
      toBlock: String(toBlock),
      topic0: TRANSFER_TOPIC,
      topic0_2_opr: 'and',
      topic2: ZERO_ADDRESS_TOPIC,
    }).toString();
    const result = await request<BlockscoutLog[] | string>(url);
    if (typeof result === 'string') {
      if (result === 'No records found') return [];
      throw new Error(`Blockscout logs request failed: ${result}`);
    }
    if (!Array.isArray(result))
      throw new Error('Invalid Blockscout logs response.');
    if (result.length < LOG_LIMIT) return result;
    if (fromBlock === toBlock) {
      throw new Error(
        `Blockscout log limit reached within block ${fromBlock}.`,
      );
    }
    const midpoint = Math.floor((fromBlock + toBlock) / 2);
    const left = await getLogs(fromBlock, midpoint);
    const right = await getLogs(midpoint + 1, toBlock);
    return [...left, ...right];
  }

  const indexedThroughBlock =
    options.indexedThroughBlock ??
    hexToNumber(await rpc('eth_blockNumber', []));
  if (indexedThroughBlock < AJNA.burnSeriesStartBlock) {
    throw new Error('Indexed block is before the start of the burn series.');
  }
  const results = await getLogs(AJNA.burnSeriesStartBlock, indexedThroughBlock);
  const logs: BurnLog[] = results.flatMap((log) => {
    const amountBurnedRaw = BigInt(log.data);
    if (amountBurnedRaw === 0n) return [];
    return [
      {
        amountBurnedRaw,
        blockNumber: hexToNumber(log.blockNumber),
        logIndex: hexToNumber(log.logIndex),
        timestamp: hexToNumber(log.timeStamp),
        transactionHash: log.transactionHash,
      },
    ];
  });
  const totalSupply = await rpc('eth_call', [
    { to: AJNA.contractAddress, data: '0x18160ddd' },
    `0x${indexedThroughBlock.toString(16)}`,
  ]);
  return {
    currentTotalSupplyRaw: BigInt(totalSupply),
    indexedThroughBlock,
    logs,
  };
}
