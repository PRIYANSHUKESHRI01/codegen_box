import math
from typing import Any
from .common import build_20_sets_for_subject, mcq_multi, mcq_single, numeric_q


def _digital_retail_marketing_sets() -> list[dict[str, Any]]:
    specs = [
        ("Technical & On-Page SEO Architecture", "Crawlability, canonicals, Core Web Vitals & schema", "seo_sem_and_content_marketing"),
        ("SEM, Google Ads Auctions & Quality Score", "Ad Rank, CPC, match types & negative keywords", "seo_sem_and_content_marketing"),
        ("Content Marketing & Editorial Funnels", "TOFU/MOFU/BOFU, lead magnets & pillar clusters", "seo_sem_and_content_marketing"),
        ("Social Media Strategy & Paid Social", "Meta/LinkedIn targeting, reach, frequency & CPM", "social_media_and_influencer_marketing"),
        ("Influencer Marketing & Creator Economics", "Engagement rate, affiliate codes & brand safety", "social_media_and_influencer_marketing"),
        ("E-Commerce Business Models & Marketplaces", "D2C vs marketplace, ONDC, buy-box & AOV", "e_commerce_and_marketplaces"),
        ("Conversion Rate Optimisation & Cart Recovery", "Checkout friction, A/B testing & abandoned carts", "e_commerce_and_marketplaces"),
        ("Omnichannel Retail & Quick Commerce", "BOPIS, dark stores, endless aisle & last-mile", "e_commerce_and_marketplaces"),
        ("Brick-and-Mortar Retail Formats & Ownership", "Hypermarkets, category killers, franchises & co-ops", "retail_formats_and_merchandising"),
        ("Visual Merchandising & Store Planograms", "Eye-level zones, cross-merchandising & shrinkage", "retail_formats_and_merchandising"),
        ("Retail Inventory & Merchandise Financial Metrics", "GMROI, sell-through %, markdown % & open-to-buy", "retail_formats_and_merchandising"),
        ("Space Productivity & Store P&L", "Sales per sq ft, footfall conversion & basket size", "retail_formats_and_merchandising"),
        ("Digital Analytics: CTR, CPC, CPA & ROAS", "Exact campaign efficiency & unit economics", "marketing_analytics_and_funnels"),
        ("CAC, LTV, Payback Period & Cohort Retention", "SaaS/D2C LTV:CAC & churn impact", "marketing_analytics_and_funnels"),
        ("Multi-Touch Attribution & Marketing Mix", "First-touch, last-touch, linear, time-decay & MMM", "marketing_analytics_and_funnels"),
        ("Email Automation, CRM & Lifecycle Marketing", "RFM segmentation, open/CTOR & drip workflows", "marketing_analytics_and_funnels"),
        ("Programmatic Display & Retargeting", "RTB, DSP/SSP, viewability & frequency capping", "seo_sem_and_content_marketing"),
        ("Retail Supply Chain & Private Labels", "Store brands, slotting fees & vendor scorecards", "retail_formats_and_merchandising"),
        ("Privacy-First Marketing & First-Party Data", "Cookie deprecation, server-side tracking & consent", "marketing_analytics_and_funnels"),
        ("Comprehensive Digital & Retail Marketing Mock", "Hard ROAS, GMROI & funnel numericals", "marketing_analytics_and_funnels"),
    ]

    pool: list[dict[str, Any]] = []

    # 1. Digital Ads Numericals: ROAS, CPA, CTR, CPC
    for spend, rev, clicks, impr, conv in [
        (50000, 225000, 2500, 100000, 100),
        (80000, 320000, 4000, 200000, 160),
        (40000, 140000, 1600, 80000, 80),
        (100000, 450000, 5000, 250000, 250),
        (60000, 210000, 3000, 150000, 120),
        (120000, 600000, 6000, 300000, 300),
    ]:
        roas = round(rev / spend, 2)
        cpa = round(spend / conv, 2)
        ctr = round((clicks / impr) * 100, 2)
        pool.append(numeric_q(
            f"NUM-DRM-ROAS-{spend}-{rev}",
            "marketing_analytics_and_funnels",
            f"A performance campaign spends ₹{spend:,}, generating {impr:,} impressions, {clicks:,} clicks, {conv} purchases, and ₹{rev:,} in revenue. Compute **Return on Ad Spend (ROAS)** as a multiple (e.g. 4.5).",
            roas,
            f"$\\text{{ROAS}} = \\frac{{\\text{{Revenue}}}}{{\\text{{Ad Spend}}}} = \\frac{{{rev:,}}}{{{spend:,}}} = {roas}x$.",
            tolerance=0.05,
        ))
        pool.append(numeric_q(
            f"NUM-DRM-CPA-{spend}-{conv}",
            "marketing_analytics_and_funnels",
            f"Given Ad Spend = ₹{spend:,} yielding {conv} paid conversions across {clicks:,} clicks, compute the **Cost Per Acquisition (CPA)** in ₹.",
            cpa,
            f"$\\text{{CPA}} = \\frac{{{spend:,}}}{{{conv}}} = ₹{cpa:,.2f}$.",
            tolerance=0.5, unit="₹",
        ))
        pool.append(numeric_q(
            f"NUM-DRM-CTR-{clicks}-{impr}",
            "seo_sem_and_content_marketing",
            f"An ad group logs {clicks:,} clicks out of {impr:,} impressions. Compute the **Click-Through Rate (CTR %)**.",
            ctr,
            f"$\\text{{CTR}} = \\frac{{{clicks:,}}}{{{impr:,}}} \\times 100 = {ctr}\\%$.",
            tolerance=0.02, unit="%",
        ))

    # 2. Retail GMROI = Gross Margin / Average Inventory at Cost
    for gm, avg_inv in [(450000, 150000), (600000, 250000), (840000, 280000), (360000, 120000), (500000, 200000), (720000, 180000)]:
        gmroi = round(gm / avg_inv, 2)
        pool.append(numeric_q(
            f"NUM-DRM-GMROI-{gm}-{avg_inv}",
            "retail_formats_and_merchandising",
            f"A retail apparel category earned ₹{gm:,} in Gross Margin on an Average Inventory at Cost of ₹{avg_inv:,}. Compute **GMROI (Gross Margin Return on Inventory Investment)** as a ratio.",
            gmroi,
            f"$\\text{{GMROI}} = \\frac{{\\text{{Gross Margin}}}}{{\\text{{Avg Inventory Cost}}}} = \\frac{{{gm:,}}}{{{avg_inv:,}}} = {gmroi}$.",
            tolerance=0.05,
        ))

    # 3. Retail Sell-Through Rate (%) = Units Sold / (Units Sold + Ending Inv) * 100
    for sold, ending in [(750, 250), (1200, 300), (900, 600), (640, 160), (1400, 600), (850, 150)]:
        str_pct = round(sold / (sold + ending) * 100, 2)
        pool.append(numeric_q(
            f"NUM-DRM-STR-{sold}-{ending}",
            "retail_formats_and_merchandising",
            f"A footwear store began the season with {sold + ending:,} units, sold {sold:,} units, and ended with {ending:,} units on hand. Compute the **Sell-Through Rate (%)**.",
            str_pct,
            f"$\\text{{Sell-Through \\%}} = \\frac{{{sold}}}{{{sold + ending}}} \\times 100 = {str_pct}\\%$.",
            tolerance=0.05, unit="%",
        ))

    # 4. E-Commerce AOV & Cart Abandonment
    for rev, orders in [(900000, 600), (1250000, 500), (720000, 480), (1600000, 800)]:
        aov = round(rev / orders, 2)
        pool.append(numeric_q(
            f"NUM-DRM-AOV-{rev}-{orders}",
            "e_commerce_and_marketplaces",
            f"An e-commerce storefront processes {orders} completed orders generating ₹{rev:,} in gross merchandise revenue. Compute **Average Order Value (AOV)** in ₹.",
            aov,
            f"$\\text{{AOV}} = \\frac{{{rev:,}}}{{{orders}}} = ₹{aov:,.2f}$.",
            tolerance=0.5, unit="₹",
        ))

    drm_concepts = [
        ("seo_sem_and_content_marketing", "In Google Ads Search Auctions, a bidder with a lower **Max CPC Bid** can still win a higher **Ad Rank** than a rival bidding more when:", "Their Quality Score (Expected CTR, Ad Relevance, Landing Page Experience) is substantially higher", ["They add 500 broad-match keywords", "They disable conversion tracking pixels", "They increase bounce rate on landing pages"], "Ad Rank combines Max CPC Bid with Quality Score and ad-extension impact; higher Quality Score lowers actual CPC paid."),
        ("seo_sem_and_content_marketing", "What is the primary SEO purpose of a `rel=\"canonical\"` HTML link tag?", "Prevent duplicate-content indexing issues by telling search engines which URL is the master preferred version", ["Block Googlebot completely like noindex", "Force immediate 301 redirect in browser", "Increase paid CPC quality score directly"], "Canonical tags consolidate ranking signals across parameterized or duplicate URLs onto one authoritative URL."),
        ("e_commerce_and_marketplaces", "How does **ONDC (Open Network for Digital Commerce)** in India structurally differ from closed marketplaces like Amazon or Flipkart?", "ONDC is an unbundled interoperable protocol network connecting independent buyer apps, seller apps, and logistics partners without platform lock-in", ["ONDC is a single government-owned warehouse chain", "ONDC bans private retail sellers", "ONDC only supports international wholesale exports"], "ONDC replaces closed platform silos with open Beckn-protocol interoperability across any buyer and seller apps."),
        ("retail_formats_and_merchandising", "Which retail format specializes in deep assortment within ONE narrow product category at aggressive low prices (e.g. Decathlon for sports or IKEA for furniture)?", "Category Killer", ["Convenience Store", "Department Store", "Kiosk Vending"], "Category Killers dominate a single merchandise vertical with massive depth, scale, and competitive pricing."),
        ("marketing_analytics_and_funnels", "Under **Time-Decay Multi-Touch Attribution**, how is conversion credit distributed across customer touchpoints?", "Exponentially more credit goes to touchpoints closer in time to the final purchase, while earlier touches still receive smaller credit", ["100% credit goes strictly to the very first ad click", "100% credit goes strictly to the final click before checkout", "Equal credit goes to every click regardless of recency"], "Time-Decay emphasizes recent high-intent touches near conversion without ignoring earlier awareness touches."),
    ]
    for i, (t, s, a, d, e) in enumerate(drm_concepts):
        pool.append(mcq_single(f"TMP-DRM-{i}", t, s, a, d, e))

    drm_multi = [
        ("seo_sem_and_content_marketing", "Which signals are key **Core Web Vitals** used by Google Search to evaluate page experience?", ["Largest Contentful Paint (LCP) and Cumulative Layout Shift (CLS)", "Interaction to Next Paint (INP)"], ["Domain age in years alone", "Meta keywords tag density"], "Google Core Web Vitals measure loading (LCP), visual stability (CLS), and interactivity (INP)."),
        ("retail_formats_and_merchandising", "Which strategies reduce **Retail Inventory Shrinkage** (theft, admin errors, damage)?", ["RFID item-level tagging and POS exception analytics", "Cycle counting and vendor pre-ticketing audits"], ["Removing all CCTV and receiving counts", "Eliminating barcode scanning at checkout"], "RFID, cycle counts, POS exception monitoring, and strict receiving checks curb retail shrinkage."),
    ]
    for i, (t, s, ok, bad, e) in enumerate(drm_multi):
        pool.append(mcq_multi(f"MUL-DRM-{i}", t, s, ok, bad, e))

    drm_scenarios = [
        ("seo_sem_and_content_marketing", "Negative Keywords in SEM", "Adding 'free', 'jobs', and 'PDF' to a paid Google Search campaign selling B2B CRM software to eliminate wasted ad clicks", "Negative Keyword Filtering", "Broad Match Expansion", "Canonical Tagging", "Cloaking"),
        ("social_media_and_influencer_marketing", "Micro-Influencer Engagement Edge", "Partnering with 25 niche creators (15k-50k followers) achieving 5.2% engagement and lower CPA than one celebrity mega-influencer", "Micro-Influencer Strategy", "Programmatic CPM Spray", "Dark-Pattern Retargeting", "Paid Search Bidding"),
        ("e_commerce_and_marketplaces", "BOPIS (Buy Online, Pick Up In Store)", "Allowing shoppers to pay online and collect items at the nearest retail outlet within 2 hours, saving shipping cost and driving store upsells", "BOPIS (Omnichannel Fulfilment)", "Pure Drop-Shipping", "Cash-on-Delivery Only", "Showrooming Loss"),
        ("retail_formats_and_merchandising", "Planogram Compliance", "Mapping exact shelf facings, eye-level placement, and cross-merchandising adjacencies across 300 stores", "Planogramming", "Open-to-Buy Budgeting", "Shrinkage Write-Off", "Private-Label Dumping"),
        ("marketing_analytics_and_funnels", "RFM Segmentation", "Scoring CRM customers by Recency, Frequency, and Monetary value to target VIP retention vs win-back campaigns", "RFM Analysis", "Last-Click Attribution", "Quality Score Audit", "FIFO Valuation"),
    ]
    ctxs = [
        "for a D2C skincare brand", "at an electronics omnichannel chain", "in a quick-commerce grocery app",
        "for a fashion & footwear marketplace", "at a B2B SaaS demand-gen team", "in a luxury watch retailer",
        "for a home-decor e-tailer", "at a fitness nutrition brand", "in a consumer-appliances retailer",
        "for an edtech subscription funnel", "at a pharmacy retail network", "in a sporting-goods chain",
        "for an eyewear omnichannel brand", "at a book & stationery marketplace", "in a gourmet coffee D2C brand",
        "for a pet-supplies retailer", "at a kids apparel chain", "in a travel booking OTA",
        "for an automotive accessories portal", "at a supermarket hypermarket chain",
    ]
    c_idx = 0
    while len(pool) < 400:
        for topic_code, label, desc, ans, d1, d2, d3 in drm_scenarios:
            if len(pool) >= 400:
                break
            ctx = ctxs[c_idx % len(ctxs)]
            c_idx += 1
            stem = f"Digital & Retail Case #{c_idx:03d} ({label}): Executed {ctx} — {desc[0].lower() + desc[1:]}. Which strategy or metric applies?"
            pool.append(mcq_single(f"SC-DRM-{c_idx}", topic_code, stem, ans, [d1, d2, d3], f"In Digital & Retail Marketing, this is **{ans}**."))

    return build_20_sets_for_subject("BBA-DRM", "digital_retail_marketing", specs, pool[:400])


def _banking_insurance_sets() -> list[dict[str, Any]]:
    specs = [
        ("Indian Banking Structure & Scheduled Banks", "Public, private, foreign, RRB, SFB & Payments Banks", "structure_of_the_indian_banking_system"),
        ("NBFCs, Co-operative Banks & Regulatory Norms", "RBI Ombudsman, Basel III & NPA 90-day rules", "structure_of_the_indian_banking_system"),
        ("RBI Quantitative Tools: CRR, SLR & Repo", "NDTL reserve mechanics & money multiplier", "rbi_and_monetary_policy_tools"),
        ("LAF Corridor: SDF, Repo, MSF & OMO", "MPC 4%±2% target & liquidity sterilisation", "rbi_and_monetary_policy_tools"),
        ("Core Principles of Insurance Contracts", "Utmost good faith, insurable interest & indemnity", "insurance_principles_and_products"),
        ("Subrogation, Contribution & Proximate Cause", "Causa proxima & double-insurance sharing", "insurance_principles_and_products"),
        ("Life, Health & General Insurance Products", "Term, endowment, ULIP, motor & marine hulls", "insurance_principles_and_products"),
        ("Reinsurance, Bancassurance & IRDAI Norms", "Treaty vs facultative & solvency margins", "insurance_principles_and_products"),
        ("Primary Capital Markets: IPO, Book Building & ASBA", "QIB/NII/RII quotas, FPO & rights issues", "capital_market_instruments"),
        ("Secondary Markets: NSE/BSE, T+1 & Derivatives", "Futures, options, short selling & circuit filters", "capital_market_instruments"),
        ("Mutual Funds, ETFs, Bonds & Money Market", "T-Bills, Commercial Paper, CDs & NAV", "capital_market_instruments"),
        ("SEBI Governance, Insider Trading & Depositories", "NSDL/CDSL demat & investor protection", "capital_market_instruments"),
        ("Digital Payments: UPI, NPCI, IMPS, NEFT & RTGS", "Settlement cycles, RuPay, AePS & BBPS", "digital_payments_and_upi"),
        ("CBDC (e-Rupee), Account Aggregator & FinTech", "Tokenisation, PPIs & cyber-fraud liability", "digital_payments_and_upi"),
        ("Financial Inclusion: PMJDY, Priority Sector & MFI", "PSL 40% target, Business Correspondents & SHG", "financial_inclusion"),
        ("Credit Appraisal, CIBIL & Priority Lending", "DSCR, collateral & Mudra/KCC credit", "financial_inclusion"),
        ("ALM, Interest Rate Risk & Bank Profitability", "NIM, CASA ratio, Credit-Deposit & RoA", "structure_of_the_indian_banking_system"),
        ("AML, KYC & PMLA Compliance in Banking", "STR/CTR reporting & beneficial ownership", "structure_of_the_indian_banking_system"),
        ("Actuarial Risk, Deductibles & Claim Settlement", "Co-insurance, average clause & moral hazard", "insurance_principles_and_products"),
        ("Comprehensive Banking & Insurance Mock", "Hard regulatory, RBI & insurance synthesis", "rbi_and_monetary_policy_tools"),
    ]

    pool: list[dict[str, Any]] = []

    # 1. Insurance Pro-Rata Average Clause & Contribution numericals
    for sum_insured, actual_val, loss in [
        (400000, 500000, 100000), (600000, 800000, 200000), (300000, 500000, 150000),
        (900000, 1200000, 240000), (500000, 1000000, 180000), (750000, 1000000, 320000),
    ]:
        claim = round(loss * (sum_insured / actual_val), 2)
        pool.append(numeric_q(
            f"NUM-BI-AVG-{sum_insured}-{loss}",
            "insurance_principles_and_products",
            f"A warehouse worth ₹{actual_val:,} is insured for ₹{sum_insured:,} under a fire policy containing an **Average Clause** (under-insurance). Fire causes an actual loss of ₹{loss:,}. Compute the exact **claim payable (₹)** by the insurer.",
            claim,
            f"Under the Average Clause, Claim $= \\text{{Loss}} \\times \\frac{{\\text{{Sum Insured}}}}{{\\text{{Actual Value}}}} = {loss:,} \\times \\frac{{{sum_insured:,}}}{{{actual_val:,}}} = ₹{claim:,.2f}$.",
            tolerance=1.0, unit="₹",
        ))

    # 2. Double Insurance Contribution numericals
    for pol_a, pol_b, loss in [(300000, 600000, 180000), (400000, 400000, 120000), (200000, 800000, 250000), (500000, 1000000, 300000)]:
        share_a = round(loss * (pol_a / (pol_a + pol_b)), 2)
        pool.append(numeric_q(
            f"NUM-BI-CONT-{pol_a}-{pol_b}",
            "insurance_principles_and_products",
            f"A factory insures the same risk with Insurer A for ₹{pol_a:,} and Insurer B for ₹{pol_b:,}. A covered loss of ₹{loss:,} occurs. Under the **Principle of Contribution**, how much (₹) does **Insurer A** pay?",
            share_a,
            f"Insurer A's pro-rata share $= {loss:,} \\times \\frac{{{pol_a:,}}}{{{pol_a + pol_b:,}}} = ₹{share_a:,.2f}$.",
            tolerance=1.0, unit="₹",
        ))

    # 3. Mutual Fund NAV = (Market Value of Assets - Liabilities) / Units
    for assets, liab, units in [(52000000, 2000000, 1000000), (85000000, 5000000, 2000000), (31500000, 1500000, 500000), (64000000, 4000000, 1500000)]:
        nav = round((assets - liab) / units, 2)
        pool.append(numeric_q(
            f"NUM-BI-NAV-{assets}-{units}",
            "capital_market_instruments",
            f"A Mutual Fund scheme holds securities worth ₹{assets:,}, accrued expenses/liabilities of ₹{liab:,}, and {units:,} units outstanding. Compute the **Net Asset Value (NAV)** per unit in ₹.",
            nav,
            f"$\\text{{NAV}} = \\frac{{{assets:,} - {liab:,}}}{{{units:,}}} = ₹{nav}$.",
            tolerance=0.05, unit="₹",
        ))

    # 4. Regulatory thresholds (NPA 90 days, PSL 40%, RTGS ₹2L min, Payments Bank ₹2L max deposit, DICGC ₹5L)
    bi_nums = [
        ("structure_of_the_indian_banking_system", "Under RBI prudential norms, a term loan is classified as a **Non-Performing Asset (NPA)** when interest and/or principal remains overdue for more than how many days?", 90.0, "RBI defines an NPA when interest/principal remains overdue for a period exceeding 90 days."),
        ("structure_of_the_indian_banking_system", "Under the **Deposit Insurance and Credit Guarantee Corporation (DICGC)** cover in India, what is the maximum insured limit (in ₹ Lakhs) per depositor per bank (principal + interest)?", 5.0, "DICGC insures deposits up to ₹5 Lakhs per depositor per bank."),
        ("digital_payments_and_upi", "In India, what is the minimum transaction amount (in ₹ Lakhs) required to use **RTGS (Real Time Gross Settlement)**?", 2.0, "RTGS is designed for high-value settlements starting from a minimum of ₹2 Lakhs (no upper cap)."),
        ("financial_inclusion", "Under RBI Priority Sector Lending (PSL) guidelines, scheduled domestic commercial banks (other than SFBs/RRBs) must lend at least what percentage (%) of Adjusted Net Bank Credit (ANBC) to Priority Sectors?", 40.0, "Domestic commercial banks must meet a 40% PSL target of ANBC (75% for RRBs and SFBs)."),
        ("structure_of_the_indian_banking_system", "In India, **Payments Banks** (like Airtel/India Post Payments Bank) are permitted to accept demand deposits up to what maximum balance (in ₹ Lakhs) per individual customer?", 2.0, "RBI raised the maximum end-of-day balance for Payments Banks from ₹1 Lakh to ₹2 Lakhs per customer."),
    ]
    for i, (t, s, v, e) in enumerate(bi_nums):
        pool.append(numeric_q(f"NUM-BI-REG-{i}", t, s, v, e))

    bi_concepts = [
        ("rbi_and_monetary_policy_tools", "In RBI's modern Liquidity Adjustment Facility (LAF) corridor, which uncollateralized facility sits **below** the Repo Rate and acts as the interest-rate **floor** to absorb surplus bank liquidity?", "Standing Deposit Facility (SDF)", ["Marginal Standing Facility (MSF)", "Bank Rate", "Cash Reserve Ratio (CRR)"], "Introduced in April 2022, SDF absorbs liquidity without requiring RBI to post G-Sec collateral, acting as the LAF corridor floor (Repo - 25 bps)."),
        ("insurance_principles_and_products", "In **Life Insurance**, when must **Insurable Interest** legally exist for the policy to be valid?", "Strictly at the time of taking/effecting the policy (need not exist at death/claim)", ["Strictly at the time of claim only", "At both inception AND death simultaneously", "Never required for life policies"], "Life insurance requires insurable interest at inception; Marine requires it at loss; Fire requires it at BOTH inception and loss."),
        ("insurance_principles_and_products", "Under the **Principle of Subrogation**, once a motor insurer pays a full total-loss theft claim to the policyholder:", "All legal rights to recover the stolen vehicle or sue the negligent third party transfer to the insurer so the insured cannot profit twice", ["The insured keeps both full claim cash AND recovers/sells the car", "The insurer shares 50% of salvage with the thief", "The policy automatically converts into a life annuity"], "Subrogation reinforces Indemnity by transferring recovery rights to the insurer after claim settlement."),
        ("capital_market_instruments", "How do **Commercial Paper (CP)** and **Certificate of Deposit (CD)** differ in the Indian Money Market?", "CP is an unsecured promissory note issued by high-rated corporates/NBFCs, whereas CD is a negotiable money-market instrument issued by Scheduled Commercial Banks / All-India FIs", ["CP is issued exclusively by RBI", "CD has a 30-year sovereign maturity", "Both are equity shares traded on NSE SME"], "CPs are short-term corporate debt (7 days-1 year); CDs are issued by banks/FIs."),
        ("digital_payments_and_upi", "Which Indian umbrella institution owns and operates **UPI, IMPS, RuPay, NACH, AePS, and NETC FASTag**?", "National Payments Corporation of India (NPCI)", ["Securities and Exchange Board of India (SEBI)", "SIDBI", "CIBIL TransUnion"], "NPCI (promoted by RBI and IBA) operates India's retail payment rails including UPI, IMPS, RuPay, NACH, and FASTag."),
    ]
    for i, (t, s, a, d, e) in enumerate(bi_concepts):
        pool.append(mcq_single(f"TMP-BI-{i}", t, s, a, d, e))

    bi_scenarios = [
        ("insurance_principles_and_products", "Uberrimae Fidei (Utmost Good Faith)", "An applicant concealing a recent bypass heart surgery while buying a ₹1 Cr term life policy, entitling the insurer to void the policy", "Breach of Utmost Good Faith (Uberrimae Fidei)", "Causa Proxima", "Contribution", "Subrogation"),
        ("insurance_principles_and_products", "Causa Proxima (Proximate Cause)", "A ship's cargo gets seawater-damaged after a storm pierces the hull; the dominant efficient cause is Perils of the Sea (covered), not mere delay", "Doctrine of Proximate Cause", "Insurable Interest", "Moral Hazard", "Grace Period"),
        ("structure_of_the_indian_banking_system", "CASA Ratio Strength", "A bank holding 48% of total deposits in low-cost Current and Savings Accounts, protecting its Net Interest Margin (NIM)", "High CASA Ratio", "High NPA Slippage", "Inverted Yield Curve", "SLR Deficit"),
        ("capital_market_instruments", "ASBA in IPO Applications", "Blocking IPO application funds inside the retail investor's own bank account until allotment rather than debiting cash upfront", "ASBA (Application Supported by Blocked Amount)", "Short Selling", "Circuit Breaker", "Repo Sterilisation"),
        ("digital_payments_and_upi", "Zero-Liability Cyber Fraud (RBI)", "Promptly reporting an unauthorized electronic banking debit caused by third-party breach within 3 working days entitles the customer to:", "Zero Customer Liability (full reversal within 10 working days)", "100% customer loss", "50% shared penalty", "No investigation under PMLA"),
        ("financial_inclusion", "Business Correspondent (BC) Model", "Deploying local micro-entrepreneurs with biometric AePS micro-ATMs to deliver banking in unbanked rural villages", "Business Correspondent (BC) Model", "QIB Book Building", "Call Money Desk", "Syndicated Eurobond"),
    ]
    ctxs = [
        "at a scheduled private-sector bank", "in a general insurance claims audit", "during an RBI monetary policy review",
        "at a retail asset management firm", "in a rural RRB financial inclusion drive", "at a fintech UPI payment partner",
        "during a Basel III capital review", "at a life insurance underwriting desk", "in a corporate treasury money-market desk",
        "at a Small Finance Bank branch", "during a SEBI IPO compliance audit", "at an NBFC credit-risk committee",
        "in a marine cargo underwriting unit", "at a cooperative urban bank", "during an internal AML/KYC check",
        "at a digital payments aggregator", "in a health insurance TPA review", "at an investment banking IPO syndicate",
        "in a PSL agri-credit camp", "at a depository participant desk",
    ]
    c_idx = 0
    while len(pool) < 400:
        for topic_code, label, desc, ans, d1, d2, d3 in bi_scenarios:
            if len(pool) >= 400:
                break
            ctx = ctxs[c_idx % len(ctxs)]
            c_idx += 1
            stem = f"Banking & Insurance Case #{c_idx:03d} ({label}): Observed {ctx} — {desc[0].lower() + desc[1:]}. Which rule or concept applies?"
            pool.append(mcq_single(f"SC-BI-{c_idx}", topic_code, stem, ans, [d1, d2, d3], f"Under Indian Banking & Insurance regulations, this reflects **{ans}**."))

    return build_20_sets_for_subject("BBA-BI", "banking_insurance_basics", specs, pool[:400])


def _hr_labour_laws_sets() -> list[dict[str, Any]]:
    specs = [
        ("Code on Wages 2019: Definitions & Floor Wage", "Uniform wage definition (50% rule) & National Floor Wage", "the_four_labour_codes"),
        ("Industrial Relations Code 2020: Thresholds & FTE", "300-worker retrenchment, Standing Orders & FTE", "the_four_labour_codes"),
        ("Code on Social Security 2020: Gig, EPF & Gratuity", "Gig/platform funds, ESIC & 1-yr FTE gratuity", "the_four_labour_codes"),
        ("OSH Code 2020: Safety, Night Shifts & Leave", "Women night shifts, welfare & 180-day EL eligibility", "the_four_labour_codes"),
        ("Trade Unions Recognition & Sole Negotiating Union", "51% majority union & Negotiating Council", "industrial_disputes_and_trade_unions"),
        ("Strikes, Lockouts & 14-Day Notice Rules", "Public utility extension to ALL establishments", "industrial_disputes_and_trade_unions"),
        ("Lay-off, Retrenchment & Compensation Math", "15 days avg pay per year & last-in-first-out", "industrial_disputes_and_trade_unions"),
        ("Industrial Tribunals & Re-skilling Fund", "15-day retrenchment contribution & adjudication", "industrial_disputes_and_trade_unions"),
        ("Payment of Wages & Statutory Deductions", "Permissible fines, wage periods & timely payout", "wages_bonus_and_social_security"),
        ("Payment of Bonus: 8.33% Min to 20% Max & Allocable Surplus", "Set-on, set-off & 30-day eligibility", "wages_bonus_and_social_security"),
        ("EPF, EPS & EDLI Contributions & Thresholds", "12% employer/employee split & ₹15,000 wage ceiling", "wages_bonus_and_social_security"),
        ("ESIC & Payment of Gratuity Calculations", "15/26 formula, ₹20L ceiling & forfeiture", "wages_bonus_and_social_security"),
        ("Maternity Benefit Act: 26 Weeks & Creche", "Paid leave, WFH option & 50-employee creche", "wages_bonus_and_social_security"),
        ("POSH Act 2013: IC Composition & Timelines", "Presiding woman, external NGO, 90d inquiry", "workplace_safety_and_posh"),
        ("POSH Redressal, Conciliation & Confidentiality", "Interim relief, appeal 90d & Sec 16 privacy", "workplace_safety_and_posh"),
        ("Factories & OSH Safety: Working Hours & Canteens", "48-hr week, 2x overtime & safety officers", "workplace_safety_and_posh"),
        ("Grievance Redressal Committees (GRC)", "20-worker threshold, 10 members & 30-day disposal", "grievance_handling_and_discipline"),
        ("Domestic Enquiry & Principles of Natural Justice", "Charge-sheet, show-cause & Nemo Judex", "grievance_handling_and_discipline"),
        ("Misconduct, Suspension & Progressive Discipline", "Hot-stove rule (McGregor) & proportionality", "grievance_handling_and_discipline"),
        ("Comprehensive Labour Laws & IR Mock", "Hard statutory & gratuity/POSH synthesis", "the_four_labour_codes"),
    ]

    pool: list[dict[str, Any]] = []

    # 1. Exact Gratuity Calculation: (15 / 26) * LastDrawnSalary * CompletedYears
    for salary, yrs in [(26000, 10), (52000, 8), (39000, 12), (65000, 6), (78000, 15), (26000, 20), (52000, 14), (104000, 5)]:
        grat = round((15.0 / 26.0) * salary * yrs, 2)
        pool.append(numeric_q(
            f"NUM-LL-GRAT-{salary}-{yrs}",
            "wages_bonus_and_social_security",
            f"An employee covered under the Payment of Gratuity provisions retires after {yrs} completed years of continuous service with last drawn Basic + DA = ₹{salary:,}/month. Compute the **Statutory Gratuity payable (₹)** using the 26-day month formula.",
            grat,
            f"Gratuity $= \\frac{{15}}{{26}} \\times {salary:,} \\times {yrs} = ₹{grat:,.2f}$.",
            tolerance=1.0, unit="₹",
        ))

    # 2. Statutory Thresholds Numericals (IR Code, Bonus, Maternity, POSH)
    ll_nums = [
        ("the_four_labour_codes", "Under the **Industrial Relations Code, 2020**, what is the uniform employee threshold at or above which industrial establishments (factories/mines/plantations) must obtain prior government permission before lay-off, retrenchment, or closure?", 300.0, "The IR Code, 2020 raised the prior-permission threshold from 100 to 300 workers."),
        ("industrial_disputes_and_trade_unions", "Under the **Industrial Relations Code, 2020**, what minimum percentage (%) of workers on the muster roll must a single registered trade union represent to be recognized as the **Sole Negotiating Union**?", 51.0, "A trade union with 51% or more worker support is recognized as the Sole Negotiating Union; otherwise a Negotiating Council is formed (20%+ per union)."),
        ("industrial_disputes_and_trade_unions", "Under the **Industrial Relations Code, 2020**, NO person employed in ANY industrial establishment may go on strike without giving the employer notice within how many days before striking (and minimum 14 days advance notice)?", 60.0, "Under Sec 62 of the IR Code, 14 days minimum notice (within 60 days before strike) now applies uniformly to ALL industrial establishments, not just public utilities."),
        ("wages_bonus_and_social_security", "Under the **Maternity Benefit (Amendment) Act, 2017** (and Social Security Code), how many weeks of paid maternity leave is a woman entitled to for her first two surviving children?", 26.0, "Paid maternity leave is 26 weeks for the first two children (12 weeks for 3rd+ child or adopting/commissioning mothers)."),
        ("workplace_safety_and_posh", "Under the **POSH Act, 2013**, constituting an Internal Committee (IC) is mandatory at every workplace employing at least how many employees?", 10.0, "Every workplace with 10 or more employees must constitute an Internal Committee (IC)."),
        ("workplace_safety_and_posh", "Under Section 11 of the **POSH Act, 2013**, within how many days must the Internal Committee complete its inquiry into a sexual harassment complaint?", 90.0, "The IC must complete its inquiry within 90 days of receiving the complaint and submit its report within 10 days thereafter."),
        ("grievance_handling_and_discipline", "Under the **Industrial Relations Code, 2020**, a Grievance Redressal Committee (GRC) is mandatory in every industrial establishment employing at least how many workers?", 20.0, "Establishments with 20 or more workers must set up a GRC (max 10 members, equal employer/worker representation) to resolve individual grievances within 30 days."),
    ]
    for i, (t, s, v, e) in enumerate(ll_nums):
        pool.append(numeric_q(f"NUM-LL-TH-{i}", t, s, v, e))

    ll_concepts = [
        ("the_four_labour_codes", "Under the **Code on Wages, 2019** (and uniform wage definition across all four Labour Codes), if allowances/exclusions exceed **50%** of total remuneration:", "The excess above 50% is automatically added back into 'Wages' for computing gratuity, PF, and overtime", ["The entire salary becomes exempt from income tax", "Allowances are forfeited by the employer", "Gratuity drops to zero"], "The 50% wage rule prevents employers from artificially shrinking Basic+DA via bloated allowances to depress statutory PF/gratuity."),
        ("the_four_labour_codes", "A major social-security milestone of the **Code on Social Security, 2020** for **Fixed-Term Employees (FTEs)** is:", "FTEs qualify for pro-rata gratuity after completing just 1 year of service (instead of 5 years)", ["FTEs are barred from EPF and ESIC", "FTEs receive double the statutory notice pay only after 10 years", "FTEs must be regularized after 90 days"], "Fixed-term employees get equal benefits as permanent workers plus pro-rata gratuity upon completing 1 year of contract service."),
        ("workplace_safety_and_posh", "Under Section 4 of the **POSH Act, 2013**, which composition rule is mandatory for the **Internal Committee (IC)**?", "Presiding Officer must be a senior woman employee, at least 50% of members must be women, plus 1 external NGO/legal member", ["Presiding Officer must be the male CEO", "External member must be a current company shareholder", "Only 1 HR clerk constitutes the entire committee"], "POSH Sec 4 mandates a senior woman Presiding Officer, >=2 internal members, >=1 external NGO/legal expert, and at least half total members being women."),
        ("grievance_handling_and_discipline", "Douglas McGregor's **'Hot Stove Rule'** for workplace discipline states that effective disciplinary action should be:", "Immediate, with prior warning, consistent across all employees, and impersonal (like touching a hot stove)", ["Delayed, secret, harsher for junior staff, and personal", "Arbitrary without show-cause notice", "Imposed publicly to humiliate offenders"], "Like a hot stove: burns immediately, gave prior warning (heat), burns everyone equally (consistent), and burns because of the act, not personal malice (impersonal)."),
    ]
    for i, (t, s, a, d, e) in enumerate(ll_concepts):
        pool.append(mcq_single(f"TMP-LL-{i}", t, s, a, d, e))

    ll_scenarios = [
        ("the_four_labour_codes", "National Floor Wage (Code on Wages)", "Central Government setting a binding minimum wage floor after consulting the Central Advisory Board, below which no State can notify minimum wages", "National Floor Wage (Sec 9)", "Living Bonus Cap", "Voluntary NITI Benchmark", "Gig Cess Only"),
        ("industrial_disputes_and_trade_unions", "Last-In, First-Out (LIFO) Retrenchment", "Retrenching the most recently hired worker in a category first unless the employer records valid reasons otherwise", "LIFO Principle of Retrenchment", "Lockout Closure", "Wildcat Arbitration", "Constructive Dismissal"),
        ("wages_bonus_and_social_security", "Allocable Surplus (Bonus)", "Setting bonus between 8.33% minimum and 20% maximum with set-on/set-off carry-forward over 4 accounting years", "Statutory Bonus Set-On / Set-Off", "Gratuity Forfeiture", "ESIC Medical Benefit", "Maternity Creche Rule"),
        ("workplace_safety_and_posh", "Quid Pro Quo vs Hostile Environment", "A manager conditioning a trainee's permanent confirmation on unwelcome personal favours (explicitly prohibited under POSH Sec 3)", "Quid Pro Quo Sexual Harassment", "Constructive Appraisal", "Procedural Justice", "Domestic Enquiry"),
        ("grievance_handling_and_discipline", "Audi Alteram Partem (Natural Justice)", "Refusing to terminate an employee for alleged misconduct until a charge-sheet is served and a fair domestic enquiry hears their defence", "Audi Alteram Partem (Right to be Heard)", "Ex-Parte Summary Dismissal", "Nemo Dat Quod Non Habet", "Caveat Emptor"),
    ]
    ctxs = [
        "at an automotive assembly plant", "in an IT/ITES services campus", "at a textile manufacturing mill",
        "in a pharmaceutical factory", "at a retail warehouse hub", "in a commercial bank head office",
        "at a multi-specialty hospital", "in a logistics fleet company", "at a food-processing unit",
        "in an e-commerce delivery network", "at a construction EPC project", "in a BPO contact centre",
        "at a hospitality hotel group", "in a chemicals plant", "at an electronics EMS factory",
        "in a media broadcasting house", "at a renewable solar plant", "in a dairy cooperative",
        "at a fintech startup", "in a mining & metals PSU",
    ]
    c_idx = 0
    while len(pool) < 400:
        for topic_code, label, desc, ans, d1, d2, d3 in ll_scenarios:
            if len(pool) >= 400:
                break
            ctx = ctxs[c_idx % len(ctxs)]
            c_idx += 1
            stem = f"Labour Law Case #{c_idx:03d} ({label}): Arising {ctx} — {desc[0].lower() + desc[1:]}. Which statutory rule applies?"
            pool.append(mcq_single(f"SC-LL-{c_idx}", topic_code, stem, ans, [d1, d2, d3], f"Under Indian Labour Codes & Industrial Law, this is **{ans}**."))

    return build_20_sets_for_subject("BBA-LL", "hr_labour_laws", specs, pool[:400])


def _business_analytics_sets() -> list[dict[str, Any]]:
    specs = [
        ("Descriptive Statistics, Quartiles & Outliers", "IQR fences, z-scores & Chebyshev's rule", "descriptive_statistics_and_charts"),
        ("Data Visualisation & Chart Selection", "Histograms, box plots, heatmaps & misleading axes", "descriptive_statistics_and_charts"),
        ("Data Interpretation: Multi-Table Growth & Ratios", "CAGR, YoY variance & weighted share shifts", "data_interpretation_tables_and_graphs"),
        ("DI Caselets: Funnel Drop-Offs & Margin Bridges", "Mix effects, price-volume-mix & retention", "data_interpretation_tables_and_graphs"),
        ("Spreadsheet Modelling: Lookup & Dynamic Arrays", "XLOOKUP, INDEX-MATCH, SUMIFS & volatile traps", "spreadsheet_modelling"),
        ("Excel Financial & What-If Decision Models", "Goal Seek, Data Tables, Solver & XNPV", "spreadsheet_modelling"),
        ("Relational Data Modelling & Normalisation", "Primary/foreign keys, 1NF-3NF & star schema", "sql_and_data_basics"),
        ("SQL Aggregation: GROUP BY, HAVING & Joins", "INNER vs LEFT JOIN, NULL handling & CASE", "sql_and_data_basics"),
        ("Analytical SQL: Window Functions & CTEs", "RANK, ROW_NUMBER, LAG & running totals", "sql_and_data_basics"),
        ("Time-Series Decomposition & Moving Averages", "Trend, seasonality, additive vs multiplicative", "forecasting_and_kpis"),
        ("Exponential Smoothing & Forecast Accuracy", "Simple smoothing, MAPE, MAD & tracking signal", "forecasting_and_kpis"),
        ("Business KPIs, North Star Metrics & OKRs", "Leading vs lagging KPIs & Goodhart's Law", "forecasting_and_kpis"),
        ("Hypothesis Testing & A/B Experimentation", "p-value, Type I/II error, power & peeking bias", "descriptive_statistics_and_charts"),
        ("Regression Diagnostics & Multicollinearity", "Adjusted R^2, VIF & residual heteroscedasticity", "forecasting_and_kpis"),
        ("Data Cleaning, Imputation & ETL Pipelines", "Missingness MCAR/MAR, deduplication & schemas", "sql_and_data_basics"),
        ("Cohort Retention & Churn Analytics", "Cohort heatmaps, survival curves & NRR", "data_interpretation_tables_and_graphs"),
        ("Data Privacy, India DPDP Act 2023 & Governance", "Data Fiduciary, consent & anonymisation", "data_ethics_and_privacy"),
        ("Algorithmic Bias & Ethical AI in Analytics", "Proxy discrimination, fairness & GDPR/DPDP", "data_ethics_and_privacy"),
        ("BI Dashboards & Executive Storytelling", "Cognitive load, pre-attentive cues & actionability", "descriptive_statistics_and_charts"),
        ("Comprehensive Business Analytics Mock", "Hard SQL, forecasting, DI & privacy synthesis", "forecasting_and_kpis"),
    ]

    pool: list[dict[str, Any]] = []

    # 1. Exponential Smoothing: F_{t+1} = alpha * A_t + (1 - alpha) * F_t
    for alpha, actual, prev_fcst in [
        (0.3, 120, 100), (0.4, 250, 200), (0.2, 550, 500), (0.5, 180, 140),
        (0.25, 440, 400), (0.3, 300, 260), (0.4, 150, 180), (0.6, 220, 200),
    ]:
        nxt = round(alpha * actual + (1 - alpha) * prev_fcst, 2)
        pool.append(numeric_q(
            f"NUM-BA-EXP-{alpha}-{actual}-{prev_fcst}",
            "forecasting_and_kpis",
            f"Using Single Exponential Smoothing with smoothing constant $\\alpha = {alpha}$, if Period $t$ Actual Demand $A_t = {actual}$ and Forecast $F_t = {prev_fcst}$, compute the forecast **$F_{{t+1}}$**.",
            nxt,
            f"$F_{{t+1}} = \\alpha A_t + (1 - \\alpha) F_t = {alpha}({actual}) + {1 - alpha}({prev_fcst}) = {nxt}$.",
            tolerance=0.05,
        ))

    # 2. Tukey IQR Upper Outlier Fence = Q3 + 1.5 * (Q3 - Q1)
    for q1, q3 in [(20, 40), (30, 50), (15, 35), (40, 80), (25, 45), (50, 90), (12, 28), (60, 100)]:
        iqr = q3 - q1
        upper = round(q3 + 1.5 * iqr, 2)
        pool.append(numeric_q(
            f"NUM-BA-IQR-{q1}-{q3}",
            "descriptive_statistics_and_charts",
            f"A SaaS latency dataset has 25th percentile $Q_1 = {q1}$ ms and 75th percentile $Q_3 = {q3}$ ms. Compute Tukey's **Upper Outlier Fence** ($Q_3 + 1.5 \\times IQR$) in ms.",
            upper,
            f"$IQR = {q3} - {q1} = {iqr}$. Upper Fence $= {q3} + 1.5({iqr}) = {upper}$ ms.",
            tolerance=0.05, unit="ms",
        ))

    # 3. CAGR = (End / Start)^(1/n) - 1 (%)
    for start, end, yrs in [(100, 144, 2), (100, 133.1, 3), (200, 288, 2), (500, 864, 3), (1000, 1210, 2), (400, 691.2, 3)]:
        cagr = round((((end / start) ** (1.0 / yrs)) - 1) * 100, 2)
        pool.append(numeric_q(
            f"NUM-BA-CAGR-{start}-{end}-{yrs}",
            "data_interpretation_tables_and_graphs",
            f"Annual revenue grew from ₹{start} Cr to ₹{end} Cr over {yrs} years. Compute the exact **Compound Annual Growth Rate (CAGR %)**.",
            cagr,
            f"$CAGR = ({end}/{start})^{{1/{yrs}}} - 1 = {cagr}\\%$.",
            tolerance=0.05, unit="%",
        ))

    # 4. MAPE = mean(|A - F| / A) * 100
    for a1, f1, a2, f2 in [(100, 90, 200, 220), (100, 110, 50, 45), (200, 180, 100, 120), (400, 360, 200, 220)]:
        mape = round(((abs(a1 - f1) / a1 + abs(a2 - f2) / a2) / 2.0) * 100, 2)
        pool.append(numeric_q(
            f"NUM-BA-MAPE-{a1}-{f1}",
            "forecasting_and_kpis",
            f"Forecast actuals/predictions across 2 months: Month 1 ($A={a1}, F={f1}$), Month 2 ($A={a2}, F={f2}$). Compute the **Mean Absolute Percentage Error (MAPE %)**.",
            mape,
            f"Errors: $|{a1}-{f1}|/{a1}={abs(a1-f1)/a1*100:.1f}\\%$, $|{a2}-{f2}|/{a2}={abs(a2-f2)/a2*100:.1f}\\%$. Mean = {mape}%.",
            tolerance=0.05, unit="%",
        ))

    ba_concepts = [
        ("sql_and_data_basics", "In SQL, what is the critical semantic difference between `WHERE` and `HAVING`?", "`WHERE` filters individual rows BEFORE `GROUP BY` aggregation, whereas `HAVING` filters grouped aggregates AFTER `GROUP BY`", ["`HAVING` executes before `FROM`", "`WHERE` can filter `SUM(amount) > 1000` directly", "Both execute identically in every query"], "SQL order of execution: FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY."),
        ("sql_and_data_basics", "In a `LEFT JOIN` between `Orders` (left) and `Refunds` (right), placing `AND r.status = 'Approved'` in the `ON` clause vs in the `WHERE` clause differs because:", "Placing it in `WHERE` turns the LEFT JOIN into an effective INNER JOIN by dropping non-refunded orders with `NULL` status", ["Placing it in `ON` deletes unmatched rows from `Orders`", "SQL syntax forbids `AND` inside `ON`", "Both produce identical row counts even with unmatched left rows"], "Filtering right-table columns in `WHERE` eliminates `NULL`-padded unmatched left rows; filtering in `ON` preserves all left rows."),
        ("spreadsheet_modelling", "Why do financial modellers prefer `INDEX(..., MATCH(...))` or `XLOOKUP` over legacy `VLOOKUP(..., col_index, FALSE)`?", "`INDEX/MATCH` and `XLOOKUP` can look left, survive column insertions without breaking hardcoded column indices, and default cleanly", ["`VLOOKUP` cannot handle numbers", "`INDEX/MATCH` automatically deletes duplicate rows", "`XLOOKUP` bypasses formula recalculation"], "Hardcoded column index numbers in `VLOOKUP` silently break when columns are inserted; `INDEX/MATCH` and `XLOOKUP` remain resilient."),
        ("data_ethics_and_privacy", "Under India's **Digital Personal Data Protection (DPDP) Act, 2023**, the entity that determines the purpose and means of processing personal data is called the:", "Data Fiduciary (with heightened obligations for Significant Data Fiduciaries)", ["Data Principal", "Data Broker", "Consent Warden"], "DPDP Act 2023 defines the individual as 'Data Principal' and the processing entity determining purpose/means as 'Data Fiduciary'."),
        ("forecasting_and_kpis", "**Goodhart's Law** in KPI design warns managers that:", "'When a measure becomes a target, it ceases to be a good measure' because staff game the metric at the expense of real value", ["Adding more KPIs always improves focus", "Lagging KPIs predict future trends better than leading KPIs", "Moving averages never lag turning points"], "Incentivizing narrow proxy metrics (e.g. call handle time) invites gaming (hanging up on customers) unless balanced by guardrail KPIs."),
    ]
    for i, (t, s, a, d, e) in enumerate(ba_concepts):
        pool.append(mcq_single(f"TMP-BA-{i}", t, s, a, d, e))

    ba_scenarios = [
        ("descriptive_statistics_and_charts", "Simpson's Paradox", "Campaign A beats B within both Desktop and Mobile separately, yet loses overall due to skewed traffic mix sizes", "Simpson's Paradox", "Survivorship Bias", "Multicollinearity", "Type II Error"),
        ("descriptive_statistics_and_charts", "Survivorship Bias", "Analysing only surviving unicorns to claim startup failure rates are tiny while ignoring 90% of startups that shut down", "Survivorship Bias", "Hawthorne Effect", "Homoscedasticity", "Simpson's Reversal"),
        ("data_interpretation_tables_and_graphs", "Mix-Shift Effect", "Overall average order margin falling even though every individual product line's margin rose, because low-margin electronics grew faster", "Product Mix-Shift Effect", "P-Hacking", "Exponential Smoothing", "Serial Autocorrelation"),
        ("spreadsheet_modelling", "Excel Goal Seek", "Back-solving the exact unit selling price needed in cell B4 to force Net Profit in cell B12 to equal ₹0 (break-even)", "Goal Seek (Single-Variable What-If)", "Pivot Table Slicer", "Conditional Formatting", "SPARKLINE"),
        ("forecasting_and_kpis", "Multicollinearity (High VIF)", "Two highly correlated predictors (e.g., Ad Spend & Clicks, VIF > 10) causing unstable regression beta coefficients", "Multicollinearity", "Heteroscedasticity", "Overfitting Zero-Variance", "Box-Cox Normality"),
        ("data_ethics_and_privacy", "P-Value Hacking (Data Dredging)", "Testing 20 random sub-segments and reporting only the one $p = 0.04$ fluke without Bonferroni/multiple-testing correction", "P-Hacking / Multiple Comparisons Bias", "A/B Power Calibration", "Stratified Randomisation", "Data Minimisation"),
    ]
    ctxs = [
        "in a D2C e-commerce growth team", "at a fintech credit-risk analytics desk", "in a SaaS product telemetry audit",
        "at a retail demand forecasting unit", "in a healthcare operations BI team", "at a logistics route-optimisation desk",
        "in a digital marketing attribution study", "at a telecom churn-prediction team", "in a banking fraud-detection unit",
        "at an edtech funnel conversion review", "in a manufacturing quality dashboard", "at an airline pricing analytics desk",
        "in a supply-chain inventory review", "at a media streaming engagement team", "in an HR people-analytics project",
        "at a food-delivery marketplace", "in a B2B enterprise sales ops team", "at an insurance actuarial desk",
        "in a pharma clinical ops dashboard", "at a consumer payments startup",
    ]
    c_idx = 0
    while len(pool) < 400:
        for topic_code, label, desc, ans, d1, d2, d3 in ba_scenarios:
            if len(pool) >= 400:
                break
            ctx = ctxs[c_idx % len(ctxs)]
            c_idx += 1
            stem = f"Analytics Case #{c_idx:03d} ({label}): Encountered {ctx} — {desc[0].lower() + desc[1:]}. Which analytical concept or pitfall is shown?"
            pool.append(mcq_single(f"SC-BA-{c_idx}", topic_code, stem, ans, [d1, d2, d3], f"In Business Analytics, this describes **{ans}**."))

    return build_20_sets_for_subject("BBA-BA", "business_analytics_basics", specs, pool[:400])


def get_spec_mgmt_1_sets() -> list[dict[str, Any]]:
    return (
        _digital_retail_marketing_sets()
        + _banking_insurance_basics_sets()
        + _hr_labour_laws_sets()
        + _business_analytics_sets()
    )


def _banking_insurance_basics_sets() -> list[dict[str, Any]]:
    return _banking_insurance_sets()
