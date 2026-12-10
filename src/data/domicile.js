// ═══════════════════════════════════════════════════════════════════════════════
// FUND DOMICILE — tax for a Singapore-resident individual who is not a US person
// ═══════════════════════════════════════════════════════════════════════════════
// The 🌐 Countries tab's "For SG investors" view tags every fund with its
// domicile (the ISIN prefix: where the fund is constituted), because that,
// not the exchange it trades on, decides the withholding tax and the estate
// tax. SPY's SGX and Tokyo lines are still a US trust; VWRA on the LSE is an
// Irish fund; an LSE-listed closed-end fund can be British, Guernsey or Jersey.
//
// Singapore itself: 0% tax on capital gains, 0% on foreign-sourced dividends
// received by individuals, no estate duty (abolished 15 Feb 2008).
// Not for US citizens or green-card holders: non-US funds are PFICs for them.
//
// Checked Dec 2026. Thresholds: IRS, "Estate tax for nonresidents not citizens
// of the United States" (Form 706-NA filing threshold, on the total of
// US-situated assets); 26 USC 2102(b) (US$13,000 credit) and 2105(d) (RIC
// look-through, lapsed for deaths after 31 Dec 2011); HMRC "Inheritance Tax
// thresholds" (£325,000 frozen to 5 April 2031) and IHTM47000 (long-term UK
// residence test from 6 April 2025). All PRIMARY, read through search results.

export const DOM_CHECKED = "Dec 2026";

// tier: "clean" = no estate-tax exposure and no extra withholding beyond what
// the domicile is best used for; "caution" = fine in size or for some assets;
// "avoid" = estate-tax exposure and/or high withholding.
export const DOMS = {
  IE: { name: "Ireland", tier: "clean",
    us: "15% (US–Ireland treaty); about 0% in swap-based S&P 500 funds", out: "0%", estate: "None",
    use: "US and global equities, US-dollar bonds — prefer Acc (accumulating) share classes" },
  SG: { name: "Singapore", tier: "clean",
    us: "30% (no US–Singapore treaty)", out: "0% for individuals", estate: "None (abolished 2008)",
    use: "Singapore and ASEAN equities, S-REITs, SGD bonds — not US equities" },
  HK: { name: "Hong Kong", tier: "clean",
    us: "30% (no US–Hong Kong treaty)", out: "0%", estate: "None (abolished 2006)",
    use: "China and Hong Kong equities (10% China withholding inside the fund)" },
  GG: { name: "Guernsey", tier: "clean",
    us: "30% inside the fund (no treaty)", out: "0%", estate: "None — not UK-situs",
    use: "London-listed closed-end funds: private equity, infrastructure, credit, hedge funds" },
  JE: { name: "Jersey", tier: "clean",
    us: "30% inside the fund (no treaty)", out: "0%", estate: "None — not UK-situs",
    use: "London-listed closed-end funds, as Guernsey" },
  KY: { name: "Cayman Islands", tier: "caution",
    us: "30% inside the fund (no treaty)", out: "0%", estate: "No Cayman estate tax; in London the shares trade as UK depositary interests, whose UK-IHT situs is not settled",
    use: "Frontier single-country funds (VEIL): fine on tax, size it while the depositary-interest point is unsettled" },
  LU: { name: "Luxembourg", tier: "caution",
    us: "30% on US equities held physically", out: "0%", estate: "None",
    use: "European and ex-US assets; loses 15 points more on US dividends than an Irish fund" },
  GB: { name: "United Kingdom", tier: "caution",
    us: "15% (US–UK treaty)", out: "0% (20% on UK REIT property income)", estate: "UK IHT 40% above £325k of UK assets combined",
    use: "Investment trusts pay income gross, but the shares are UK-situs: keep the total under £325k" },
  US: { name: "United States", tier: "avoid",
    us: "30% on dividends; 0% on interest-related dividends (IRC §871(k)) with a W-8BEN", out: "—", estate: "US estate tax up to 40% above US$60k of US assets combined",
    use: "Avoid for equity income; a US bond CEF only in small size" },
  JP: { name: "Japan", tier: "avoid",
    us: "10% (US–Japan treaty)", out: "15.315%", estate: "Japanese inheritance tax 10–55% on Japan-situs assets",
    use: "Avoid: hold Japanese equities through an Irish fund instead" },
};
export const DOM_ORDER = ["IE", "SG", "HK", "GG", "JE", "KY", "LU", "GB", "US", "JP"];

export const TIERS = [
  { id: "clean", label: "✓ clean", tip: "Ireland, Singapore, Hong Kong, Guernsey, Jersey: no estate-tax exposure for a Singapore investor and 0% withholding on what the fund pays out." },
  { id: "caution", label: "! size it", tip: "United Kingdom (investment trusts are UK-situs: 40% UK inheritance tax above £325k of UK assets combined), Luxembourg (30% on US dividends inside the fund) and the Cayman Islands (London depositary interests: UK-IHT situs unsettled)." },
  { id: "avoid", label: "✗ avoid", tip: "United States (30% on dividends; US estate tax above US$60k of US assets combined) and Japan (15.315% on distributions; Japanese inheritance tax)." },
];

// The answer to "how much can I hold?": the thresholds are per estate, cumulative.
export const ESTATE_NOTE = {
  head: "US$60k and £325k are per estate, cumulative — not per fund",
  lines: [
    "US: every US-situs asset you own at death is added together — US-listed ETFs and closed-end funds (bond CEFs included), US shares held directly, US property. Above US$60,000 in total, US estate tax runs up to 40% and a Form 706-NA is required. Four US CEFs at US$20k each are US$80k against one US$60k line. The old look-through for bond funds (IRC §2105(d)) lapsed for deaths after 2011.",
    "UK: the £325,000 nil-rate band (frozen to April 2031) covers every UK-situs asset combined — UK-incorporated (GB) investment trusts, UK shares, UK property, plus gifts made in the 7 years before death. Guernsey- and Jersey-domiciled funds, and UK OEICs and unit trusts, are outside it for someone who is not a long-term UK resident.",
    "The two lines are separate and do not offset each other. Irish-, Singapore- and Hong Kong-domiciled funds count toward neither. Values are taken at the date of death, so a holding under the line today can grow over it.",
  ],
  src: "IRS: estate tax for nonresidents not citizens of the US · 26 USC §2105(d) · HMRC: IHT thresholds, IHTM47000 · checked Dec 2026",
};

// US closed-end funds: what US withholding to expect, by segment, for a
// non-US holder with a W-8BEN. Brokers often withhold 30% up front and leave
// the reclaim to a Form 1040-NR.
export const CEF_WHT = {
  equity: "Dividends: 30% US withholding (no US–Singapore treaty).",
  multisector: "Interest-related dividends from US-source interest can be paid free of US withholding (IRC §871(k)); the exempt share varies by fund and year, and non-US interest does not qualify.",
  hy: "Interest-related dividends from US corporate bonds can be paid free of US withholding (IRC §871(k)); the exempt share varies by fund and year.",
  float: "Loan interest is mostly US-source: much of the payout can qualify as interest-related dividends (0%); the share varies by fund and year.",
  hybrid: "Preferred dividends are dividends, not interest: 30% on most of the payout.",
  em: "Interest from non-US borrowers does not qualify under §871(k): expect 30% on most of the payout.",
  muni: "Exempt-interest dividends carry no US withholding, but the yield is priced for US taxpayers — usually poor value without the US tax break.",
  clo: "CLO-equity income is not portfolio interest: expect 30%.",
};
