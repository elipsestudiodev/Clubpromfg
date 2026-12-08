// Helpers shared by both database drivers.

const LIVE_EXCLUDED = ['cancelled', 'refunded'];

/** Build dashboard stats from a list of plain orders (used by the MySQL driver). */
function statsFromOrders(orders, since) {
  const live = orders.filter((o) => !LIVE_EXCLUDED.includes(o.status));
  const byStatus = {};
  for (const o of orders) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
  const daily = new Map();
  for (const o of live) {
    const d = new Date(o.createdAt);
    if (d < since) continue;
    const key = d.toISOString().slice(0, 10);
    const cur = daily.get(key) || { date: key, revenue: 0, orders: 0 };
    cur.revenue += o.total || 0;
    cur.orders += 1;
    daily.set(key, cur);
  }
  const top = new Map();
  for (const o of live)
    for (const i of o.items || []) {
      const cur = top.get(i.name) || { name: i.name, qty: 0, revenue: 0 };
      cur.qty += i.quantity;
      cur.revenue += i.price * i.quantity;
      top.set(i.name, cur);
    }
  const revenue = live.reduce((s, o) => s + (o.total || 0), 0);
  return {
    count: orders.length,
    pending: byStatus.pending || 0,
    revenue,
    liveCount: live.length,
    recent: orders.slice(0, 6),
    daily: [...daily.values()],
    byStatus,
    top: [...top.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
  };
}

const countValues = (rows, field) => {
  const m = new Map();
  for (const r of rows) for (const v of r[field] || []) m.set(v, (m.get(v) || 0) + 1);
  return [...m.entries()].map(([name, count]) => ({ name, count }));
};

module.exports = { statsFromOrders, countValues, LIVE_EXCLUDED };
