// Pure functions on integer cents, usable in Convex and in the browser.

export type BalanceExpense<Id extends string> = {
  _id: string;
  amountCents: number;
  paidBy: Id;
  participantIds: readonly Id[];
  shares?: readonly { memberId: Id; cents: number }[];
};

export type Repayment<Id extends string> = {
  fromId: Id;
  toId: Id;
  amountCents: number;
};

export type Balance = {
  paidCents: number;
  shareCents: number;
  /** Positive: gets money back. Negative: owes money. */
  netCents: number;
};

/**
 * Splits an amount equally; the shares always add up to the exact amount.
 * Leftover cents start at a position derived from `seed`, so that it isn't
 * always the same person who pays one cent more.
 */
export function splitCents<Id extends string>(
  amountCents: number,
  participantIds: readonly Id[],
  seed: string,
): Map<Id, number> {
  const ids = [...participantIds].sort();
  const base = Math.floor(amountCents / ids.length);
  const remainder = amountCents % ids.length;
  const offset = [...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return new Map(
    ids.map((id, index) => {
      const position = (index + offset) % ids.length;
      return [id, position < remainder ? base + 1 : base];
    }),
  );
}

export function computeBalances<Id extends string>(
  memberIds: readonly Id[],
  expenses: readonly BalanceExpense<Id>[],
  repayments: readonly Repayment<Id>[],
): Map<Id, Balance> {
  const balances = new Map<Id, Balance>();
  const balanceOf = (id: Id) => {
    let balance = balances.get(id);
    if (balance === undefined) {
      balance = { paidCents: 0, shareCents: 0, netCents: 0 };
      balances.set(id, balance);
    }
    return balance;
  };
  memberIds.forEach(balanceOf);

  for (const expense of expenses) {
    const payer = balanceOf(expense.paidBy);
    payer.paidCents += expense.amountCents;
    payer.netCents += expense.amountCents;
    const shares = expense.shares
      ? new Map<Id, number>(expense.shares.map((s) => [s.memberId, s.cents]))
      : splitCents(expense.amountCents, expense.participantIds, expense._id);
    for (const [id, share] of shares) {
      const balance = balanceOf(id);
      balance.shareCents += share;
      balance.netCents -= share;
    }
  }
  for (const { fromId, toId, amountCents } of repayments) {
    balanceOf(fromId).netCents += amountCents;
    balanceOf(toId).netCents -= amountCents;
  }
  return balances;
}

type Open<Id extends string> = { id: Id; cents: number };

// The exact search needs 2^n steps; above this, only the greedy pass is used.
const MAX_EXACT = 16;

/**
 * The payments that even out all balances. A group of n people whose balances
 * add up to zero needs at most n - 1 payments, so the fewest payments result
 * from splitting everyone into as many such groups as possible. This is exact
 * for up to 16 people with an open balance, and close to it beyond that.
 */
export function computeTransfers<Id extends string>(
  netCents: ReadonlyMap<Id, number>,
): Repayment<Id>[] {
  const open = [...netCents]
    .filter(([, cents]) => cents !== 0)
    .map(([id, cents]) => ({ id, cents }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const groups = open.length <= MAX_EXACT ? zeroSumGroups(open) : [open];
  return groups.flatMap(settleGreedily);
}

/** Partitions into the largest possible number of groups with sum zero. */
function zeroSumGroups<Id extends string>(open: Open<Id>[]): Open<Id>[][] {
  const size = 1 << open.length;
  const sum = new Array<number>(size).fill(0);
  // Most zero-sum groups that can be completed while adding the set one by one.
  const count = new Array<number>(size).fill(0);
  const last = new Array<number>(size).fill(0);
  for (let mask = 1; mask < size; mask++) {
    let best = -1;
    open.forEach(({ cents }, i) => {
      const bit = 1 << i;
      if ((mask & bit) === 0) return;
      sum[mask] = sum[mask ^ bit] + cents;
      if (count[mask ^ bit] > best) {
        best = count[mask ^ bit];
        last[mask] = i;
      }
    });
    count[mask] = best + (sum[mask] === 0 ? 1 : 0);
  }

  const groups: Open<Id>[][] = [];
  for (let mask = size - 1; mask !== 0; mask ^= 1 << last[mask]) {
    if (sum[mask] === 0) groups.push([]);
    groups[groups.length - 1].push(open[last[mask]]);
  }
  return groups;
}

/** Repeatedly lets the largest debtor pay the largest creditor. */
function settleGreedily<Id extends string>(open: Open<Id>[]): Repayment<Id>[] {
  const rest = open.map((entry) => ({ ...entry }));
  const transfers: Repayment<Id>[] = [];
  for (;;) {
    rest.sort((a, b) => a.cents - b.cents || a.id.localeCompare(b.id));
    const debtor = rest[0];
    const creditor = rest[rest.length - 1];
    if (!debtor || debtor.cents >= 0 || creditor.cents <= 0) return transfers;
    const amountCents = Math.min(-debtor.cents, creditor.cents);
    transfers.push({ fromId: debtor.id, toId: creditor.id, amountCents });
    debtor.cents += amountCents;
    creditor.cents -= amountCents;
  }
}
