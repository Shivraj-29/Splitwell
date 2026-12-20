// Greedy settle-up: repeatedly match the biggest debtor with the biggest creditor.
// Every payment clears at least one person, so there are at most (n - 1) payments.
function suggestSettlements(net) {
  const creditors = [];
  const debtors = [];
  for (const [user, bal] of Object.entries(net)) {
    if (bal > 0) creditors.push({ user, amt: bal });
    else if (bal < 0) debtors.push({ user, amt: -bal });
  }
  const desc = (a, b) => b.amt - a.amt;
  const payments = [];
  while (creditors.length && debtors.length) {
    creditors.sort(desc);
    debtors.sort(desc);
    const c = creditors[0];
    const d = debtors[0];
    const pay = Math.min(c.amt, d.amt);
    payments.push({ from: d.user, to: c.user, amount: pay });
    c.amt -= pay;
    d.amt -= pay;
    if (c.amt === 0) creditors.shift();
    if (d.amt === 0) debtors.shift();
  }
  return payments;
}
module.exports = { suggestSettlements };
