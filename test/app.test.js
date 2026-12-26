import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/coingecko.js";
import { searchCoins, sortCoins } from "../src/lib/sort.js";

const coins = [
  { name: "Ethereum", symbol: "eth", market_cap_rank: 2, current_price: 20 },
  { name: "Bitcoin", symbol: "btc", market_cap_rank: 1, current_price: 100 },
];
const reply = () => ({ setHeader() {}, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } });

test("sorts without changing the input", () => {
  assert.equal(sortCoins(coins, "rank", "asc")[0].symbol, "btc");
  assert.equal(sortCoins(coins, "price", "asc")[0].symbol, "eth");
  assert.equal(coins[0].symbol, "eth");
});

test("searches by name or symbol", () => {
  assert.equal(searchCoins(coins, " BTC ").length, 1);
  assert.equal(searchCoins(coins, "ether")[0].symbol, "eth");
});

test("proxy rejects other methods and paths", async () => {
  process.env.COINGECKO_API_KEY = "test";
  assert.equal((await handler({ method: "POST", query: {} }, reply())).code, 405);
  assert.equal((await handler({ method: "GET", query: { path: "/coins/list" } }, reply())).code, 400);
});

test("proxy forwards only known parameters", async (t) => {
  process.env.COINGECKO_API_KEY = "test";
  let sent;
  t.mock.method(globalThis, "fetch", async (url) => { sent = url; return { ok: true, status: 200, json: async () => ({}) }; });
  await handler({ method: "GET", query: { path: "/coins/markets", vs_currency: "usd", junk: "1" } }, reply());
  assert.equal(sent.search, "?vs_currency=usd");
});

test("homepage cards use real moves, and nothing when data is missing", async () => {
  const { cardData } = await import("../src/lib/heroData.js");
  const d = cardData({ price_change_percentage_24h: -2.345, sparkline_in_7d: { price: [3, 2, 1] } });
  assert.equal(d.change, "-2.3");
  assert.equal(d.up, false);
  assert.equal(d.spark, "0.0,3.2 50.0,20.0 100.0,36.8");
  assert.equal(cardData({}), null);
});

test("imported data keeps only plain values", async () => {
  const { flat } = await import("../src/lib/sanitize.js");
  assert.deepEqual(flat({ a: "x", b: 2, c: {}, d: [1], e: Infinity, f: false }), { a: "x", b: 2, f: false });
});
