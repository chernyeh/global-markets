// What counts as a headline: pages, log-in walls and spam out, stories in.
import test from "node:test";
import assert from "node:assert/strict";
import { isJunkHeadline, isPageTitle } from "../src/headlineJunk.js";

const from = (name, url) => ({ outlets: [name], urls: [url] });

test("pages the feeds list as stories are dropped", () => {
  for (const [title, where] of [
    ["Economics", from("The Guardian", "https://www.theguardian.com")],
    ["- The Globe and Mail", from("The Globe and Mail", "https://www.theglobeandmail.com")],
    ["Bloomberg Europe", from("Bloomberg.com", "https://www.bloomberg.com")],
    ["Reuters | Breaking International News & Views", from("Reuters", "https://www.reuters.com")],
    ["China News | Today's Breaking Stories", from("Reuters", "https://www.reuters.com")],
    ["Breaking News, World News and Video from Al Jazeera", from("Al Jazeera", "https://www.aljazeera.com")],
    ["DAX | DAX Overview", from("MarketWatch", "https://www.marketwatch.com")],
    ["Northwind Chips Corp. Stock Price Live, Charts & News", from("The Economic Times", "https://economictimes.com")],
    ["A Writer news: Read stories by A Writer on The Economic Times", from("The Economic Times", "https://economictimes.com")],
    ["\u767b\u5165", from("\u660e\u5831\u8ca1\u7d93\u7db2", "https://finance.mingpao.com")],
    ["Gold price in Bangalore today, 22 December: Check latest 24K rates", {}],
    ["Harbour Ltd wins at the Management Excellence Awards 2026", {}],
  ]) assert.ok(isJunkHeadline(title, where), title);
});

test("real stories stay, short ones included", () => {
  for (const title of ["Economics of AI", "Fed holds rates", "Zero-sum thinking", "Bitcoin got boring", "What\u2019s on deck for 2027", "2027 in second paragraphs",
    "China stocks rise", "Reuters to cut jobs", "Cloudflare shares jump 12%", "High-yield spreads widen to 420bp", "Singapore awards 200MW of data centre capacity",
    "New Era Energy stock price target raised to $21", "Overview of Fed bill sales falls short", "\u5927\u76e4\u7bc9\u5e95 \u89c0\u5bdf\u4e09\u8a0a\u865f"])
    assert.ok(!isJunkHeadline(title, from("Reuters", "https://www.reuters.com")), title);
  assert.ok(!isPageTitle("Guardian Pharmacies lists in Kuala Lumpur", from("The Guardian", "https://www.theguardian.com")));
});
