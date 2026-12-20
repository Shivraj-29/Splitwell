const { splitEqually, validateCustomSplits } = require('../src/utils/splitCalculator');
const { computeBalances } = require('../src/utils/balances');
const { suggestSettlements } = require('../src/utils/settleUp');

describe('splitEqually', () => {
  test('shares always add up exactly, leftover paise go to the first people', () => {
    const shares = splitEqually(1000, ['a', 'b', 'c']).map((s) => s.share);
    expect(shares).toEqual([334, 333, 333]);
    expect(shares.reduce((x, y) => x + y, 0)).toBe(1000);
  });
  test('single participant gets everything', () => {
    expect(splitEqually(500, ['a'])).toEqual([{ user: 'a', share: 500 }]);
  });
  test('rejects bad amounts and empty participants', () => {
    expect(() => splitEqually(0, ['a'])).toThrow();
    expect(() => splitEqually(10.5, ['a'])).toThrow();
    expect(() => splitEqually(100, [])).toThrow();
  });
});

describe('validateCustomSplits', () => {
  test('accepts shares that match the amount', () => {
    expect(() => validateCustomSplits(100, [{ user: 'a', share: 60 }, { user: 'b', share: 40 }])).not.toThrow();
  });
  test('rejects mismatched totals, duplicates and negatives', () => {
    expect(() => validateCustomSplits(100, [{ user: 'a', share: 60 }])).toThrow(/total/);
    expect(() => validateCustomSplits(100, [{ user: 'a', share: 50 }, { user: 'a', share: 50 }])).toThrow(/Duplicate/);
    expect(() => validateCustomSplits(100, [{ user: 'a', share: -10 }, { user: 'b', share: 110 }])).toThrow();
  });
});

describe('computeBalances + suggestSettlements', () => {
  const members = ['a', 'b', 'c'];
  const expenses = [{ paidBy: 'a', amount: 900, splits: [{ user: 'a', share: 300 }, { user: 'b', share: 300 }, { user: 'c', share: 300 }] }];

  test('payer is owed, others owe', () => {
    expect(computeBalances(members, expenses, [])).toEqual({ a: 600, b: -300, c: -300 });
  });
  test('balances always sum to zero', () => {
    const net = computeBalances(members, expenses, [{ from: 'b', to: 'a', amount: 100 }]);
    expect(Object.values(net).reduce((x, y) => x + y, 0)).toBe(0);
  });
  test('a settlement reduces what the payer owes', () => {
    expect(computeBalances(members, expenses, [{ from: 'b', to: 'a', amount: 300 }])).toEqual({ a: 300, b: 0, c: -300 });
  });
  test('suggestions clear everyone with at most n-1 payments', () => {
    const net = computeBalances(members, expenses, []);
    const payments = suggestSettlements(net);
    expect(payments.length).toBeLessThanOrEqual(2);
    const after = { ...net };
    payments.forEach((p) => { after[p.from] += p.amount; after[p.to] -= p.amount; });
    expect(Object.values(after).every((v) => v === 0)).toBe(true);
  });
  test('nothing to settle when everyone is even', () => {
    expect(suggestSettlements({ a: 0, b: 0 })).toEqual([]);
  });
  test('three-way case needs only two payments', () => {
    const payments = suggestSettlements({ a: 500, b: -200, c: -300 });
    expect(payments).toHaveLength(2);
  });
});
