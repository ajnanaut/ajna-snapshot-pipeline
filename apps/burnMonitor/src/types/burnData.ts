/** One normalized AJNA burn event returned by the source provider. */
export interface BurnLog {
  readonly amountBurnedRaw: bigint;
  readonly blockNumber: number;
  readonly logIndex: number;
  readonly timestamp: number;
  readonly transactionHash: string;
}

/** Everything the snapshot transformation needs from its source provider. */
export interface BurnData {
  readonly currentTotalSupplyRaw: bigint;
  readonly indexedThroughBlock: number;
  readonly logs: readonly BurnLog[];
}
