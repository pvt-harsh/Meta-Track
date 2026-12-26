/** Turns one CoinGecko market row into what a homepage card shows: the real 24h move and its line. */
export function cardData(coin) {
  const pct = coin?.price_change_percentage_24h;
  if (!Number.isFinite(pct)) return null;
  const prices = coin.sparkline_in_7d?.price?.slice(-25) ?? []; // hourly points, so the last 24 hours
  const min = Math.min(...prices), max = Math.max(...prices);
  const spark = prices.length < 2 ? "" : prices
    .map((v, i) => `${((i / (prices.length - 1)) * 100).toFixed(1)},${(40 * (0.92 - 0.84 * ((v - min) / (max - min || 1)))).toFixed(1)}`)
    .join(" ");
  return { up: pct >= 0, change: pct.toFixed(1), spark };
}
