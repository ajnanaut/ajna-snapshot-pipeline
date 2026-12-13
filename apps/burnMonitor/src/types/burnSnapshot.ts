/** One JSON-ready burn transaction in data/burns.json. */
export interface BurnTransaction {
  readonly transactionHash: string;
  readonly blockNumber: number;
  readonly timestamp: number;
  readonly date: string;
  readonly amountBurnedRaw: string;
  readonly amountBurnedFormatted: string;
  readonly cumulativeBurnedRaw: string;
  readonly cumulativeBurnedFormatted: string;
  readonly remainingSupplyRaw: string;
  readonly remainingSupplyFormatted: string;
  readonly blockscoutUrl: string;
}

/** The public contents of data/summary.json. */
export interface BurnSummary {
  readonly chainId: number;
  readonly contractAddress: string;
  readonly originalSupplyRaw: string;
  readonly originalSupplyFormatted: string;
  readonly currentTotalSupplyRaw: string;
  readonly currentTotalSupplyFormatted: string;
  readonly indexedBurnTotalRaw: string;
  readonly indexedBurnTotalFormatted: string;
  readonly calculatedBurnTotalRaw: string;
  readonly calculatedBurnTotalFormatted: string;
  readonly percentSupplyBurned: string;
  readonly burnTransactionCount: number;
  readonly latestBurnTimestamp: number | null;
  readonly latestBurnAmountFormatted: string | null;
  readonly lastIndexedBlock: number;
  readonly generatedAt: string;
  readonly indexedFromBlock: number;
  readonly indexedThroughBlock: number;
  readonly dataConsistent: boolean;
  readonly discrepancyRaw: string;
  readonly deploymentBlock: number;
  readonly deploymentTimestamp: number;
}

/** Both files produced by one successful snapshot run. */
export interface BurnSnapshot {
  readonly burns: readonly BurnTransaction[];
  readonly summary: BurnSummary;
}
