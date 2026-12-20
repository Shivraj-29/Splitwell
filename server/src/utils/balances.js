// Net balance per member (in paise): positive = is owed money, negative = owes money.
//   + what they paid   - their share of every expense
//   + settlements they paid   - settlements they received
function computeBalances(memberIds, expenses, settlements) {
  const net = {};
  memberIds.forEach((id) => (net[String(id)] = 0));
  for (const e of expenses) {
    net[String(e.paidBy)] = (net[String(e.paidBy)] || 0) + e.amount;
    for (const s of e.splits) net[String(s.user)] = (net[String(s.user)] || 0) - s.share;
  }
  for (const st of settlements) {
    net[String(st.from)] = (net[String(st.from)] || 0) + st.amount;
    net[String(st.to)] = (net[String(st.to)] || 0) - st.amount;
  }
  return net;
}
module.exports = { computeBalances };
