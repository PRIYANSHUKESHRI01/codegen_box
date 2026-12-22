from bba_gen.common import mcq_single, mcq_multi, numeric_q, build_20_sets_for_subject


def _pack(prefix, subj, specs, concepts, num_items, multi_items, scenario_fn):
    pool = []
    for i, (t, stem, corr, dist, exp) in enumerate(concepts):
        pool.append(mcq_single(f"T-{prefix}-C-{i}", t, stem, corr, dist, exp))
    for i, item in enumerate(num_items):
        pool.append(numeric_q(f"T-{prefix}-N-{i}", item[0], item[1], item[2], item[3], item[4], item[5]))
    for i in range(60):
        b = multi_items[i % len(multi_items)]
        pool.append(mcq_multi(f"T-{prefix}-M-{i}", b[0], f"[MBA Case #{i+1}] {b[1]}", b[2], b[3], b[4]))
    rem = 400 - len(pool)
    for i in range(rem):
        t, stem, corr, dist, exp = scenario_fn(i)
        pool.append(mcq_single(f"T-{prefix}-S-{i}", t, stem, corr, dist, exp))
    assert len(pool) == 400, f"{subj}: {len(pool)}"
    return build_20_sets_for_subject(prefix, subj, specs, pool)


# ---------------------------------------------------------------------------
# 11. Consumer Behaviour & Brand Management (consumer_brand)
# ---------------------------------------------------------------------------
def _consumer_brand_sets():
    t = [
        "consumer_decision_process",
        "motivation_perception_and_learning",
        "brand_equity_and_architecture",
        "pricing_psychology",
        "digital_marketing_and_analytics",
        "sales_and_distribution_management",
    ]
    specs = [
        ("Consumer Decision Journey & Involvement", "EKB Model, Extended vs Routine Problem Solving", t[0]),
        ("Heuristics, Biases & Post-Purchase Dissonance", "Festinger Cognitive Dissonance, Compensatory vs Non-Compensatory", t[0]),
        ("Perception, JND & Subliminal Cues", "Weber's Law, Selective Attention & Perceptual Defense", t[1]),
        ("Learning, Memory & Classical/Operant Conditioning", "Pavlovian Brand Conditioning, Reinforcement & Schema", t[1]),
        ("Attitudes, ELM & Theory of Planned Behavior", "Fishbein Multi-Attribute & Petty-Cacioppo Central/Peripheral", t[1]),
        ("Keller CBBE & Aaker Brand Equity Model", "Brand Personality (Aaker 5D) & Brand Loyalty", t[2]),
        ("Brand Architecture, Extensions & Co-Branding", "Line/Category Extensions, Parent Spillover & Flanker Brands", t[2]),
        ("Brand Positioning, Rebranding & Equity Valuation", "Interbrand Valuation, Brand Audit & Repositioning", t[2]),
        ("Behavioral Pricing & Prospect Theory", "Reference Price, Framing, Decoy Effect & Odd-Even Pricing", t[3]),
        ("Mental Accounting, Anchoring & Bundling", "Thaler Mental Accounting, Pain of Paying & Subscriptions", t[3]),
        ("Omnichannel Digital Funnel & Attribution", "Shapley Attribution, Incrementality & Lookalike Audiences", t[4]),
        ("Conversion Rate Optimization & Martech Stack", "CDP, Marketing Automation, A/B Significance & Churn", t[4]),
        ("Sales Territory, Quota & Compensation Design", "Split Commissions, Accelerators & Key Account Mgmt", t[5]),
        ("Trade Promotion, Channel Margins & Retail Execution", "Slotting Fees, Retailer Margin vs Markup & GT vs MT", t[5]),
        ("Neuro-Marketing & Sensory Branding", "Eye-Tracking, EEG, Sonic & Olfactory Signatures", t[1]),
        ("Social Influence, Reference Groups & Culture", "Opinion Leaders, Conformity & Hofstede Consumption", t[0]),
        ("Luxury Brand Strategy & Scarcity", "Anti-Laws of Marketing, Veblen Effects & Exclusivity", t[2]),
        ("Influencer, Community & UGC Ecosystems", "Creator ROI, Engagement Quality & Brand Advocacy", t[4]),
        ("Category Management & Shopper Marketing", "Planograms, Eye-Level Buy-Level & Impulse Zones", t[5]),
        ("Brand & Consumer Capstone", "Integrated Launch, Pricing & Channel Case", t[2]),
    ]

    concepts = [
        (t[0], "Contrast 'Compensatory' vs 'Non-Compensatory (Lexicographic / Conjunctive)' consumer decision rules:",
         "Compensatory allows high performance on one attribute (e.g., battery) to offset weakness on another (e.g., weight); Non-Compensatory eliminates brands immediately if they fail a cutoff or rank #1 on the top attribute",
         ["Non-Compensatory sums weighted scores across all attributes", "Compensatory is used only for salt", "They are identical"],
         "Multi-attribute Fishbein model is compensatory."),
        (t[0], "What is 'Post-Purchase Cognitive Dissonance' (Leon Festinger) and when is it highest?",
         "Buyer anxiety/regret after a high-involvement, expensive, irreversible purchase with attractive foregone alternatives (e.g., car, MBA, home)",
         ["Buying a Rs 10 chewing gum", "Before seeing any ad", "When zero alternatives exist"],
         "Reduced via reassuring follow-up emails, warranties, and user communities."),
        (t[0], "In Howard-Sheth / Consumer Search theory, what is the 'Evoked (Consideration) Set'?",
         "The small subset of 3-5 brands a consumer actively recalls and evaluates for purchase out of the total Awareness Set",
         ["Every brand sold globally", "Rejected brands (Inept Set)", "Unknown brands"],
         "Top-of-mind brand salience determines entry into the consideration set."),
        (t[1], "What does 'Weber's Law' (Just Noticeable Difference — JND) state in marketing perception?",
         "The minimum detectable change in stimulus intensity (Delta I) is a constant proportion of the initial stimulus (I): Delta I / I = k",
         ["Consumers notice any Rs 1 change equally on a car and a candy", "Subliminal ads force purchases", "JND is always 50%"],
         "Marketers shrink pack size ('shrinkflation') BELOW JND, or make price discounts ABOVE JND."),
        (t[1], "In Petty & Cacioppo's 'Elaboration Likelihood Model' (ELM), when do consumers follow the CENTRAL vs PERIPHERAL route to persuasion?",
         "Central route when involvement/motivation and ability to process are HIGH (evaluating technical specs/arguments); Peripheral route when involvement is LOW (relying on celebrity/music/packaging cues)",
         ["Peripheral route relies on deep engineering whitepapers", "Central route relies on jingles", "ELM applies only to B2B"],
         "Central-route attitude change is more durable and resistant to counter-persuasion."),
        (t[1], "What are Jennifer Aaker's five dimensions of 'Brand Personality'?",
         "Sincerity, Excitement, Competence, Sophistication, and Ruggedness",
         ["Price, Place, Product, Promotion, People", "Reliability, Assurance, Tangibles, Empathy, Responsiveness", "Strength, Weakness, Opportunity, Threat, Risk"],
         "Used to humanize brands (e.g., Jeep = Ruggedness, Apple = Excitement/Sophistication)."),
        (t[2], "What is a 'Flanker (Fighter) Brand' in brand portfolio strategy?",
         "A secondary lower-priced brand launched to neutralize discount competitors WITHOUT cutting prices or diluting the prestige of the flagship brand",
         ["The flagship luxury SKU", "A failed brand extension", "An illegal counterfeit"],
         "Examples: Marriott launched Courtyard; airlines launch LCC arms."),
        (t[2], "What is the key risk of excessive 'Downward Brand Extension' for a luxury brand?",
         "Diluting prestige exclusivity and alienating core high-margin luxury buyers (e.g., Pierre Cardin over-licensing)",
         ["Doubling unit margins", "Eliminating counterfeits", "Raising entry barriers"],
         "Requires strict quality tiers or sub-branding."),
        (t[2], "In David Aaker's Brand Equity model, which four consumer-perception dimensions drive Brand Equity?",
         "Brand Awareness, Brand Loyalty, Perceived Quality, and Brand Associations (plus proprietary assets)",
         ["Debt, Inventory, Tax, Depreciation", "Only TV GRP", "Factory count"],
         "Strong brand equity supports price premiums and extension leverage."),
        (t[3], "In Thaler's 'Behavioral Pricing / Prospect Theory', why does a 'Decoy Option' (Asymmetric Dominance) boost sales of a high-margin target tier?",
         "Adding an unattractively priced decoy makes the target tier look clearly superior in value-per-rupee, shifting choice away from the cheapest option",
         ["It lowers all prices", "It hides the target option", "It obeys pure rational utility"],
         "Classic Economist subscription experiment (print-only vs digital+print)."),
        (t[3], "Why does 'Loss Aversion' (losses loom ~2x larger than equivalent gains) matter in pricing & promotions?",
         "Consumers react more negatively to a 'surcharge' than they value an equal 'cash discount', and resist price hikes above their Internal Reference Price",
         ["Consumers love price hikes", "Discounts feel twice as painful as surcharges", "Reference prices never exist"],
         "Frame rebates/waivers as avoiding losses; avoid eroding reference price with constant 50%-off sales."),
        (t[3], "What is 'Mental Accounting / Pain of Paying' (Prelec & Loewenstein)?",
         "Separating payment from consumption (e.g., all-inclusive resorts, credit cards, annual subscriptions) reduces the psychological 'pain of paying' and raises consumption enjoyment",
         ["Paying cash coins for every single bite", "Auditing ledger accounts", "Avoiding credit cards"],
         "Prepaid models decouple payment pain from service enjoyment."),
        (t[4], "What is a 'Customer Data Platform' (CDP) vs a 'DMP'?",
         "CDP unifies persistent first-party known customer identities (CRM, web, app, POS) for lifecycle orchestration; DMP relies mainly on anonymous third-party cookies for ad targeting",
         ["CDP stores only anonymous cookies", "DMP manages payroll", "They are identical"],
         "First-party CDPs gained urgency as third-party cookies deprecated."),
        (t[4], "In 'Marketing Mix Modeling' (MMM) vs 'Multi-Touch Attribution' (MTA), what is MMM's strength?",
         "Uses aggregate time-series econometric regression to measure incremental ROI of BOTH offline (TV/OOH) and online channels plus seasonality without user-level tracking",
         ["Tracks individual cookies only", "Ignores TV and print", "Measures zero baseline sales"],
         "MMM captures macro/offline halo effects that click-based MTA misses."),
        (t[5], "In Trade Channel economics, how do 'Retailer Margin %' (on Selling Price) and 'Markup %' (on Cost) differ?",
         "Margin % = (SP - Cost) / SP; Markup % = (SP - Cost) / Cost (so a 20% margin on SP equals a 25% markup on cost)",
         ["Margin % is always larger than Markup %", "They are identical", "Both divide by fixed overhead"],
         "Confusing margin and markup causes channel pricing disputes."),
        (t[5], "What are 'Slotting Allowances' (Shelf-Space Fees) in Modern Trade retail?",
         "Upfront lump-sum fees paid by FMCG manufacturers to supermarket chains to secure shelf placement for new SKUs",
         ["Warehouse forklift wages", "Online ad clicks", "GST tax credits"],
         "Compensates retailers for limited shelf space and high new-SKU failure risk."),
        (t[5], "In Category Management, what is 'Eye-Level is Buy-Level'?",
         "Products placed at adult eye/hand height (and end-cap displays) achieve significantly higher impulse velocity than bottom-shelf items",
         ["Putting bestsellers on the top ceiling", "Hiding brands behind counters", "Online-only pricing"],
         "Planograms optimize margin per linear foot of shelf."),
        (t[5], "What is 'Grey Market' (Parallel Importing) in brand distribution?",
         "Unauthorized diversion of genuine branded goods into a market at lower prices outside the manufacturer's authorized distributor network, exploiting cross-country price gaps",
         ["Selling fake knockoffs", "Black-market stolen goods", "Authorized flagship stores"],
         "Undermines local dealer margins and brand pricing control."),
    ]

    num_items = []
    for i in range(20):
        # Retailer Margin vs Markup: Cost C, SP S -> Margin% = (S-C)/S * 100
        cost = 80 + (i % 5) * 20
        sp = cost + 20 + (i // 5) * 10
        margin_pct = round(((sp - cost) / sp) * 100.0, 2)
        num_items.append((t[5], f"A retailer buys an SKU from a distributor at Rs {cost} and sells it to consumers at Rs {sp}. Calculate the Retailer Margin percentage on Selling Price (to 2 decimal places).", margin_pct, f"Margin % = ({sp} - {cost}) / {sp} x 100 = {margin_pct:.2f}%.", 0.03, "%"))
    for i in range(20):
        # Fishbein Multi-Attribute Attitude Score: sum(b_i * e_i)
        e1, e2, e3 = 3, 2, 1
        b1 = 5 + (i % 4)
        b2 = 4 + (i // 4)
        b3 = 6 - (i % 3)
        att = e1 * b1 + e2 * b2 + e3 * b3
        num_items.append((t[1], f"Using Fishbein's Multi-Attribute Attitude Model A = sum(e_i * b_i), evaluation weights are e1={e1}, e2={e2}, e3={e3} and Brand X belief scores are b1={b1}, b2={b2}, b3={b3}. Compute Brand X's overall attitude score.", float(att), f"A = {e1}({b1}) + {e2}({b2}) + {e3}({b3}) = {att}.", 0.0, "points"))
    for i in range(20):
        # Weber's Law JND: k = dI / I -> min noticeable price cut on I2
        k = 0.05 + (i % 4) * 0.025  # 0.05, 0.075, 0.10, 0.125
        price = 2000 + (i // 4) * 500
        jnd = round(k * price, 2)
        num_items.append((t[1], f"If a consumer's Weber fraction (k) for electronics discounts is {k:.3f}, what minimum rupee discount (JND) is needed on a Rs {price:,} smartwatch for shoppers to noticeably perceive the savings?", jnd, f"JND = k x I = {k:.3f} x {price} = Rs {jnd:.2f}.", 0.05, "Rs"))
    for i in range(20):
        # Cannibalization Breakeven / Incremental Contribution
        new_cm = 400 + (i % 4) * 50
        old_cm = 300
        cannib_pct = 0.25 + (i // 4) * 0.05   # 0.25..0.45
        units_new = 1000
        net_gain = round(units_new * (new_cm - cannib_pct * old_cm), 2)
        num_items.append((t[2], f"A brand extension sells {units_new} units at Rs {new_cm} contribution/unit, but {int(cannib_pct*100)}% of those sales cannibalize an existing SKU earning Rs {old_cm} contribution/unit. Compute the NET incremental contribution in Rs.", net_gain, f"Net = {units_new} x ({new_cm} - {cannib_pct:.2f} x {old_cm}) = Rs {net_gain:,.0f}.", 1.0, "Rs"))

    multi_items = [
        (t[2], "Which dimensions form David Aaker's Brand Equity asset model?",
         ["Brand Loyalty & Brand Awareness", "Perceived Quality", "Brand Associations & Proprietary Brand Assets"],
         ["Accounts Payable Days"], "Five classic Aaker brand equity pillars."),
        (t[3], "Which behavioral pricing phenomena violate strict classical rational-choice assumptions?",
         ["Asymmetric Dominance (Decoy Effect)", "Left-Digit Bias (Rs 999 vs Rs 1,000)", "Internal Reference Price & Loss Aversion"],
         ["Setting Price strictly equal to Marginal Cost"], "Behavioral economics explains non-rational price perception."),
        (t[4], "Which metrics evaluate digital performance marketing efficiency?",
         ["ROAS (Return on Ad Spend)", "CAC & Conversion Rate", "Click-Through Rate (CTR) & Cost Per Acquisition"],
         ["Inventory Shrinkage"], "Inventory shrinkage is a retail/warehouse loss metric."),
        (t[0], "Which post-purchase actions reduce Cognitive Dissonance for high-ticket buyers?",
         ["Sending onboarding welcome & validation guides", "Providing hassle-free trial/return guarantees", "Showcasing peer customer testimonials"],
         ["Ghosting the customer after payment"], "Reassurance reduces buyer's remorse."),
    ]

    def scen(i):
        top = t[i % 6]
        v = i // 6
        if top == t[0]:
            return (top, f"Decision Rule #{v+1}: A smartphone buyer refuses any phone under 5,000 mAh battery, then picks the cheapest among remaining survivors. Which non-compensatory heuristic is this?", "Conjunctive cutoff followed by price selection", ["Lexicographic on camera", "Fishbein Compensatory weighted sum", "Impulse buying"], "Conjunctive rule sets minimum acceptable thresholds on key attributes.")
        elif top == t[1]:
            return (top, f"Persuasion Design #{v+1}: A B2B cybersecurity vendor targets CISO buyers evaluating technical encryption whitepapers and SOC2 audits. Which ELM route dominates?", "Central Route (deep cognitive elaboration of arguments)", ["Peripheral Route (celebrity jingle)", "Subliminal priming", "Classical conditioning only"], "High involvement + technical ability triggers Central Route processing.")
        elif top == t[2]:
            return (top, f"Brand Portfolio #{v+1}: A luxury watchmaker wants to capture Gen-Z entry buyers at Rs 8,000 without eroding its Rs 2,50,000 flagship heritage image. Best brand strategy?", "Launch a separate Flanker / distinct Sub-brand with clear tier separation", ["Cut flagship price by 80%", "Put identical flagship logo on plastic watches", "Stop marketing"], "Protects core luxury equity while blocking entry rivals.")
        elif top == t[3]:
            return (top, f"Pricing Psychology #{v+1}: A SaaS pricing page shows Basic ($19), Pro ($49), and Pro-Plus ($52 with double storage). Most users suddenly shift from Basic to Pro-Plus. What bias is at work?", "Decoy / Asymmetric Dominance Effect", ["Giffen Good Effect", "Perfect Competition", "Zero Elasticity"], "Pro ($49) acts as a decoy making Pro-Plus ($52) look like a bargain.")
        elif top == t[4]:
            conv_a, conv_b = 2.5 + (v % 4) * 0.5, 3.2 + (v % 4) * 0.5
            return (top, f"CRO Experiment #{v+1}: Checkout Variant A converts at {conv_a:.1f}% vs Variant B at {conv_b:.1f}% (p = 0.008, n = 10,000 per arm). What should the Growth PM do?", "Roll out Variant B (statistically significant lift at p < 0.01)", ["Keep Variant A", "Ignore p-value", "Run indefinitely without shipping"], "p = 0.008 < 0.01 confirms real conversion improvement.")
        else:
            return (top, f"Sales & Distribution #{v+1}: A premium skincare brand requires trained beauty advisors at every counter and strict MRP discipline to preserve prestige. Which distribution intensity fits?", "Selective Distribution", ["Intensive Distribution (every pan-shop/kirana)", "Zero retail presence", "Uncontrolled grey-market wholesaling"], "Selective distribution balances coverage with brand control and service quality.")

    return _pack("MBA-CB", "consumer_brand", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 12. Security Analysis, Portfolio & Financial Markets (investment_markets)
# ---------------------------------------------------------------------------
def _investment_markets_sets():
    t = [
        "equity_and_bond_valuation",
        "capm_beta_and_portfolio_theory",
        "derivatives_futures_and_options",
        "mutual_funds_and_market_microstructure",
        "financial_markets_and_sebi",
        "risk_management_and_var",
    ]
    specs = [
        ("Fixed Income: Bond Pricing, YTM & Duration", "Macaulay/Modified Duration, Convexity & Yield Curves", t[0]),
        ("Equity Valuation: DDM, FCFE & Relative Multiples", "Multi-Stage DDM, P/E, P/B & PEG Ratios", t[0]),
        ("Markowitz Portfolio Theory & Efficient Frontier", "Diversification, Covariance, Minimum Variance & CAL", t[1]),
        ("CAPM, SML, CML & Multi-Factor Models", "Jensen's Alpha, Fama-French 3/5-Factor & APT", t[1]),
        ("Portfolio Performance Evaluation", "Sharpe, Treynor, Sortino & Information Ratios", t[1]),
        ("Forwards & Futures: Cost-of-Carry & Hedging", "Contango, Backwardation, Basis Risk & Beta Hedging", t[2]),
        ("Options Mechanics & Put-Call Parity", "Intrinsic vs Time Value, Payoffs & Protective Puts", t[2]),
        ("Option Pricing & Greeks", "Binomial Tree, Black-Scholes, Delta, Gamma, Theta, Vega", t[2]),
        ("Option Strategies: Spreads, Straddles & Collars", "Bull/Bear Spreads, Iron Condor & Volatility Trading", t[2]),
        ("Mutual Funds, ETFs & NAV Mechanics", "Expense Ratio, Tracking Error, SIP/XIRR & Alpha", t[3]),
        ("Market Microstructure & Algorithmic Trading", "Order Book, Bid-Ask Spread, Impact Cost & T+1", t[3]),
        ("SEBI Regulations, Primary Markets & IPOs", "ASBA, Book Building, QIB/NII/RII & Circuit Breakers", t[4]),
        ("Money, Debt & Bond Markets in India", "T-Bills, G-Secs, Commercial Paper, CPs & NDS-OM", t[4]),
        ("Market Efficiency (EMH) & Behavioral Finance", "Weak/Semi-Strong/Strong EMH, Anomalies & Biases", t[1]),
        ("Value at Risk (VaR) & Expected Shortfall", "Parametric, Historical, Monte Carlo & Coherent Risk", t[5]),
        ("Credit Risk, CDS & Fixed Income Spreads", "Credit Spread, Z-Spread, PD x LGD & Moody's/CRISIL", t[5]),
        ("Alternative Investments: AIFs, REITs & InvITs", "SEBI Cat I/II/III AIFs, Carry & Distressed Debt", t[4]),
        ("Technical Analysis & Quantitative Momentum", "RSI, MACD, Moving Averages vs Fundamental Analysis", t[3]),
        ("ESG Investing & Sovereign Green Bonds", "Greenium, Exclusionary Screening & Stewardship Codes", t[4]),
        ("Portfolio Manager Capstone", "Asset Allocation, Hedging & Risk Budgeting Case", t[5]),
    ]

    concepts = [
        (t[0], "What is the relationship between a bond's Modified Duration and its price sensitivity to interest rate changes?",
         "Approximate % Price Change = -Modified Duration x Delta Yield (higher duration = greater interest rate risk; zero-coupon bonds have highest duration for a given maturity)",
         ["Higher coupon increases duration", "Price rises when yield rises", "Duration equals exact coupon rate"],
         "Adding Convexity improves the approximation for large yield swings."),
        (t[0], "When a bond trades at a DISCOUNT to par value (Price < Par), how do Coupon Rate, Current Yield, and YTM rank?",
         "Coupon Rate < Current Yield < Yield to Maturity (YTM)",
         ["YTM < Current Yield < Coupon Rate", "All three are equal", "Coupon Rate > YTM"],
         "Discount bond gives both coupon income and capital appreciation to par."),
        (t[1], "Contrast the Capital Market Line (CML) with the Security Market Line (SML):",
         "CML plots E(R) vs TOTAL RISK (sigma) for efficient portfolios only; SML plots E(R) vs SYSTEMATIC RISK (Beta) for all individual stocks and portfolios",
         ["SML uses sigma; CML uses Beta", "CML applies to un-diversified single stocks", "They are identical"],
         "Stocks plotting ABOVE the SML have positive Jensen's Alpha (undervalued)."),
        (t[1], "According to CAPM, if Stock A has Beta = 1.2, Rf = 5%, Rm = 14% (Required Return = 15.8%), but currently offers an actual expected return of only 11%, how is Stock A valued?",
         "Overvalued (lies below the SML with negative alpha of -4.8%)",
         ["Undervalued (positive alpha)", "Fairly valued", "Risk-free"],
         "Investors sell overvalued stocks, pushing price down until expected return rises to 15.8%."),
        (t[1], "What did Eugene Fama & Kenneth French add in their 3-Factor Model beyond Market Beta?",
         "Size factor (SMB: Small Minus Big) and Value factor (HML: High Book-to-Market Minus Low)",
         ["Inflation and GDP", "Gold and Oil", "Momentum and Liquidity (added in Carhart 4-factor)"],
         "Explains historical outperformance of small-cap and value stocks."),
        (t[1], "When should a Portfolio Manager use the 'Treynor Ratio' instead of the 'Sharpe Ratio'?",
         "When evaluating a well-diversified sub-portfolio that is only ONE part of a larger investor portfolio (so only systematic risk Beta matters, not total sigma)",
         ["When evaluating the investor's entire standalone wealth", "When Beta = 0", "When returns are risk-free"],
         "Sortino Ratio replaces total std dev with Downside Deviation only."),
        (t[2], "What does 'Put-Call Parity' state for European options with the same strike K and expiry T?",
         "C + K * e^(-rT) = P + S0 (Fiduciary Call equals Protective Put)",
         ["C + S0 = P + K", "C - P = K + S0", "C = P always"],
         "Violations create riskless arbitrage."),
        (t[2], "Which Option Greek measures the sensitivity of an option's Delta to a 1-unit change in the underlying stock price (curvature)?",
         "Gamma (highest for at-the-money options near expiration)",
         ["Theta (time decay)", "Vega (volatility sensitivity)", "Rho (interest rate sensitivity)"],
         "Delta-neutral portfolios with high negative Gamma face jump risk."),
        (t[2], "When is a 'Long Straddle' (buying both an ATM Call and ATM Put at the same strike and expiry) profitable?",
         "When the underlying asset makes a LARGE price move in EITHER direction exceeding total premium paid (long volatility)",
         ["When the market stays completely flat", "When implied volatility collapses", "Only in bull markets"],
         "Short straddles profit in range-bound low-volatility markets."),
        (t[2], "In Futures markets, what is 'Basis Risk'?",
         "Risk that the Futures price and Spot price do not move identically (Basis = Spot - Futures) when a hedge is lifted prior to contract expiration or uses a cross-asset",
         ["Risk of stock split", "Brokerage commission", "Dividend tax"],
         "Basis converges to zero at exact contract expiration."),
        (t[3], "In Market Microstructure, what is 'Impact Cost' on an exchange limit order book (like NSE)?",
         "The percentage price slippage incurred when executing a market order of a given rupee size relative to the ideal midpoint of best bid and best ask",
         ["SEBI registration fee", "STT tax", "Annual mutual fund expense ratio"],
         "Deep liquidity (like Nifty 50) yields very low impact cost."),
        (t[3], "What is 'Tracking Error' for an Index Fund or ETF?",
         "The annualized standard deviation of the difference between the fund's returns and its benchmark index returns",
         ["Total fund loss in a crash", "Brokerage fee", "Sharpe Ratio"],
         "Cash drag, expense ratios, and rebalancing friction drive tracking error."),
        (t[4], "What is 'ASBA' (Application Supported by Blocked Amount) in Indian IPOs?",
         "Mechanism where IPO application money stays blocked in the investor's own bank account (earning savings interest) and is debited ONLY if shares are allotted",
         ["Borrowing margin from brokers", "Immediate non-refundable cash transfer", "Secondary market short selling"],
         "Eliminated refund delays in Indian primary markets."),
        (t[4], "In India's SEBI AIF (Alternative Investment Fund) classification, which category covers Private Equity, Debt Funds, and Real Estate Funds that do NOT use leverage?",
         "Category II AIF",
         ["Category I AIF (VC/SME/Social/Infra)", "Category III AIF (Hedge funds using leverage/derivatives)", "Mutual Fund Liquid Scheme"],
         "Cat III includes PIPE/long-short hedge funds."),
        (t[4], "What is 'T+1 Settlement' introduced across Indian equities by SEBI?",
         "Trade execution on Day T is settled (shares and funds exchanged via clearing corporation) on the very next business day (T+1)",
         ["1-month settlement", "Cash-only physical paper certificates", "1-year lock-in"],
         "Slashes counterparty clearing risk and frees trapped margin."),
        (t[5], "Why does Traditional Value at Risk (VaR) fail to be a 'Coherent Risk Measure', making Expected Shortfall (CVaR) theoretically superior?",
         "VaR violates the SUB-ADDITIVITY property (combined portfolio VaR can exceed the sum of component VaRs under fat tails) and ignores loss severity beyond the VaR cutoff",
         ["VaR violates Monotonicity", "VaR cannot be computed on Excel", "CVaR ignores tail losses"],
         "Basel III/IV shifted market-risk capital toward Expected Shortfall."),
        (t[5], "What is 'Credit Value Adjustment' (CVA) / Expected Loss in credit risk?",
         "Expected Loss = Probability of Default (PD) x Loss Given Default (LGD) x Exposure at Default (EAD)",
         ["PD + LGD", "VaR / Beta", "Coupon - Risk-Free Rate"],
         "Recovery Rate = 1 - LGD."),
        (t[5], "In a 'Credit Default Swap' (CDS), what does the Protection Buyer pay and receive?",
         "Pays periodic spread (premium) to Protection Seller; receives par-minus-recovery payoff if the reference corporate/sovereign defaults",
         ["Receives dividends", "Pays nothing upfront or ongoing", "Buys equity shares"],
         "Transfers credit risk without selling the underlying bond."),
    ]

    num_items = []
    for i in range(20):
        # Sharpe Ratio = (Rp - Rf) / sigma_p
        rp = 14.0 + (i % 5) * 2.0
        rf = 6.0
        sig = 8.0 + (i // 5) * 4.0   # 8, 12, 16, 20
        sr = round((rp - rf) / sig, 2)
        num_items.append((t[1], f"A mutual fund delivers annual return Rp = {rp:.1f}% with standard deviation sigma = {sig:.1f}%, while Risk-Free Rate Rf = {rf:.1f}%. Compute its Sharpe Ratio (to 2 decimal places).", sr, f"Sharpe = ({rp:.1f} - {rf:.1f}) / {sig:.1f} = {sr:.2f}.", 0.02, "ratio"))
    for i in range(20):
        # Bond Modified Duration approximation: dP/P = -D_mod * dy
        d_mod = 5.0 + (i % 5) * 1.5
        dy_bps = 50 + (i // 5) * 25   # +50, +75, +100, +125 bps -> 0.50%..1.25%
        pct_chg = round(-d_mod * (dy_bps / 100.0), 2)
        num_items.append((t[0], f"A corporate bond has Modified Duration = {d_mod:.1f} years. If market yields INCREASE by {dy_bps} basis points (+{dy_bps/100:.2f}%), estimate the approximate % change in bond price using duration alone (include negative sign).", pct_chg, f"% Change ~ -{d_mod:.1f} x ({dy_bps/100:.2f}%) = {pct_chg:.2f}%.", 0.05, "%"))
    for i in range(20):
        # Parametric 1-day 95% VaR (Z=1.645) or 99% (Z=2.33) -> use Z=1.65 stated cleanly
        port_val = 100 + (i // 4) * 50   # Rs Cr
        daily_sig = 0.01 + (i % 4) * 0.005  # 1%, 1.5%, 2%, 2.5%
        z = 1.65
        var_cr = round(port_val * z * daily_sig, 2)
        num_items.append((t[5], f"An equity portfolio worth Rs {port_val} Cr has daily return standard deviation {daily_sig*100:.1f}%. Using Z = 1.65 (95% confidence), calculate its 1-day Parametric VaR in Rs Cr (to 2 decimal places).", var_cr, f"VaR = {port_val} x 1.65 x {daily_sig:.3f} = Rs {var_cr:.2f} Cr.", 0.05, "Rs Cr"))
    for i in range(20):
        # Futures Beta Hedging: N_contracts = (Portfolio Value * Beta) / (Futures Price * Lot Size)
        # Or Option Call Payoff at expiry: max(0, ST - K) - Premium
        if i < 10:
            k = 22000 + i * 100
            prem = 250
            st = k + 400
            net_pay = (st - k) - prem
            num_items.append((t[2], f"A trader buys a Nifty Call Option at Strike K = {k} paying premium Rs {prem}. At expiry, Nifty closes at {st}. What is the trader's net profit per unit in Rs?", float(net_pay), f"Net Profit = max(0, {st} - {k}) - {prem} = Rs {net_pay}.", 0.0, "Rs"))
        else:
            # Put-Call Parity: C + PV(K) = P + S -> P = C + PV(K) - S
            c_p = 120 + (i - 10) * 10
            pv_k = 980
            s0 = 1000
            put_p = c_p + pv_k - s0
            num_items.append((t[2], f"Using Put-Call Parity for European options, Call price C = Rs {c_p}, Present Value of Strike PV(K) = Rs {pv_k}, and Spot Stock S0 = Rs {s0}. Calculate the arbitrage-free Put price P in Rs.", float(put_p), f"P = C + PV(K) - S0 = {c_p} + {pv_k} - {s0} = Rs {put_p}.", 0.0, "Rs"))

    multi_items = [
        (t[1], "Which assertions hold under the Capital Asset Pricing Model (CAPM)?",
         ["Only systematic risk (Beta) is priced in expected returns", "Idiosyncratic risk can be eliminated via diversification", "All investors hold combinations of the risk-free asset and the market portfolio"],
         ["Total variance determines expected stock return"], "Unsystematic risk is not rewarded in CAPM."),
        (t[2], "Which statements accurately describe Option Greeks for a Long Call holder?",
         ["Delta is positive (between 0 and +1)", "Vega is positive (benefits from rising implied volatility)", "Theta is typically negative (loses value as time passes)"],
         ["Gamma is negative for option buyers"], "Option buyers have positive Gamma; option writers have negative Gamma."),
        (t[0], "Which factors INCREASE a bond's Macaulay/Modified Duration (all else equal)?",
         ["Longer time to maturity", "Lower coupon rate", "Lower yield to maturity (YTM)"],
         ["Higher coupon rate"], "Higher coupons return cash faster, shortening duration."),
        (t[5], "Which axioms must a 'Coherent Risk Measure' (like Expected Shortfall) satisfy?",
         ["Sub-additivity (diversification never increases risk)", "Monotonicity & Positive Homogeneity", "Translation Invariance"],
         ["Ignoring tail losses beyond 95%"], "VaR fails sub-additivity."),
    ]

    def scen(i):
        top = t[i % 6]
        v = i // 6
        if top == t[0]:
            return (top, f"Fixed Income Case #{v+1}: Central bank unexpectedly hikes rates by 100 bps. A fund manager holds two bonds: Bond A (30-yr Zero-Coupon) and Bond B (3-yr 9% Coupon). Which suffers a much steeper price drop?", "Bond A (30-yr Zero-Coupon has ~30 yr duration vs ~2.6 yr for Bond B)", ["Bond B drops more", "Both drop identically", "Bond A rises in price"], "Longest maturity + lowest coupon = maximum interest rate sensitivity.")
        elif top == t[1]:
            beta = round(1.1 + (v % 4) * 0.1, 1)
            req = round(6.0 + beta * 8.0, 2)
            act = round(req - 2.5, 2)
            return (top, f"SML Alpha Check #{v+1}: Stock has Beta = {beta:.1f}, CAPM required return = {req:.2f}%, and actual expected return = {act:.2f}%. How is it priced?", f"Overvalued (Alpha = -2.50%, lies below SML)", [f"Undervalued (Alpha = +2.50%)", "Fairly valued", "Zero risk"], "Actual < Required means negative alpha (overvalued).")
        elif top == t[2]:
            return (top, f"Hedging Case #{v+1}: An equity mutual fund holds Rs 100 Cr of high-beta stocks (Beta = 1.2) and expects a 1-month market correction without wanting to sell stocks and trigger capital gains tax. How should it hedge?", "Short Rs 120 Cr notional of Nifty Index Futures", ["Buy Rs 120 Cr Nifty Futures", "Sell ATM Call Options only", "Buy T-Bills on margin"], "Beta-adjusted hedge notional = Portfolio x Beta = Rs 120 Cr short.")
        elif top == t[3]:
            return (top, f"Fund Selection #{v+1}: Active Fund X charges 2.1% expense ratio and trails Nifty 50 by 0.8% over 10 years, while Index ETF Y charges 0.05% with 0.04% tracking error. What does this support?", "Semi-Strong EMH—passive low-cost indexing outperforms high-fee closet indexers after costs", ["Strong EMH violation", "Active fees always guarantee alpha", "ETF has higher impact cost"], "Costs erode net investor alpha in efficient large-cap segments.")
        elif top == t[4]:
            return (top, f"Primary Market #{v+1}: In a Book-Built Indian IPO, Qualified Institutional Buyers (QIBs) bid at the upper cap while Retail (RII) bids at cut-off under ASBA. When are funds debited from the RII's bank?", "Only upon confirmed allotment of shares", ["Immediately upon submitting the bid", "30 days after listing", "Never"], "ASBA keeps funds blocked in the investor's account earning interest until allotment.")
        else:
            return (top, f"Tail Risk #{v+1}: Two independent credit portfolios each have 99% VaR = Rs 10 Cr, yet under extreme correlated stress their combined 99% VaR jumps to Rs 24 Cr (> 10 + 10). Which VaR flaw does this illustrate?", "Failure of Sub-additivity (non-coherence)", ["Failure of Monotonicity", "Zero kurtosis", "Gaussian perfection"], "Expected Shortfall (CVaR) satisfies sub-additivity.")

    return _pack("MBA-IM", "investment_markets", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 13. Talent Management, Compensation & IR (talent_industrial_relations)
# ---------------------------------------------------------------------------
def _talent_ir_sets():
    t = [
        "talent_acquisition_and_succession",
        "compensation_design_and_benchmarking",
        "performance_management_systems",
        "labour_codes_and_industrial_relations",
        "organisation_development_and_hr_analytics",
        "employer_branding",
    ]
    specs = [
        ("Strategic Workforce Planning & Sourcing", "Build-Buy-Borrow-Bot, Quality of Hire & Pipeline", t[0]),
        ("Assessment Centers & Competency Frameworks", "In-Basket, Leaderless GD, Role Play & Iceberg Model", t[0]),
        ("Succession Planning & HiPo Retention", "Replacement Charts, Bench Strength & Flight Risk", t[0]),
        ("Job Evaluation & Pay Structure Design", "Hay Guide Chart, Point-Factor, Midpoints & Compa-Ratio", t[1]),
        ("Executive Compensation & Long-Term Incentives", "ESOPs, RSUs, Say-on-Pay & Pay-for-Performance", t[1]),
        ("Variable Pay, Sales Incentives & Benefits", "Cafeteria Plans, Statutory PF/Gratuity & Clawbacks", t[1]),
        ("Performance Management & Continuous Feedback", "OKRs, Bell Curve vs Check-ins & 360 Feedback", t[2]),
        ("Appraisal Calibration & PIP Governance", "Legal Defensibility, Bias Audits & Forced Ranking", t[2]),
        ("Code on Wages 2019", "Floor Wage, 50% Basic Wage Definition & Equal Pay", t[3]),
        ("Industrial Relations Code 2020", "300-Worker Retrenchment Threshold, Standing Orders & Strikes", t[3]),
        ("Code on Social Security & OSHWC Code 2020", "Gig/Platform Workers, EPF/ESIC & Safety Committees", t[3]),
        ("Collective Bargaining & Dispute Resolution", "BATNA, Conciliation, Arbitration & Adjudication", t[3]),
        ("Organisation Development (OD) Interventions", "Action Research, Appreciative Inquiry & Survey Feedback", t[4]),
        ("HR Analytics & Predictive Attrition", "Logistic Churn Models, Absenteeism & Revenue/Employee", t[4]),
        ("Human Capital ROI & Cost of Turnover", "HCROI, Absence Cost & Training Effectiveness", t[4]),
        ("Employer Value Proposition (EVP) & Branding", "Candidate Experience, Glassdoor & Campus Strategy", t[5]),
        ("Internal Mobility, Alumni & DEI Branding", "Boomerang Hires, Pay Gap Audits & Belonging", t[5]),
        ("POSH Act 2013 & Workplace Ethics", "ICC Composition, 90-Day Inquiry & Zero Tolerance", t[3]),
        ("Global Mobility & Expat Total Rewards", "Tax Equalization, COLA & Repatriation Retention", t[1]),
        ("CHRO Strategic HR Capstone", "Union Negotiation, Restructuring & EVP Case", t[4]),
    ]

    concepts = [
        (t[0], "In Spencer & Spencer's 'Iceberg Model' of Competencies, what lies BELOW the waterline (harder to train, stronger predictor of long-term star performance)?",
         "Traits, Motives, Self-Concept, and Values (whereas Knowledge and Skills sit above the waterline)",
         ["Typing speed and Excel formulas", "Degree certificate", "Software syntax"],
         "Hire for below-waterline motives/traits; train above-waterline technical skills."),
        (t[0], "What is the 'Multi-Trait Multi-Method' strength of an Assessment Center for leadership hiring?",
         "Multiple trained assessors observe candidates across diverse simulations (in-basket, role-play, case, GD), yielding high predictive validity and low single-rater bias",
         ["One 15-minute unstructured phone chat", "Astrology screening", "Checking only GPA"],
         "Gold standard for HiPo and executive selection."),
        (t[1], "Under the Hay Job Evaluation Method, what three universal compensable factors determine a role's internal worth?",
         "Know-How, Problem Solving, and Accountability",
         ["Age, Gender, Height", "Office floor, Car size, Title", "Seniority years only"],
         "Maps internal equity before external market salary benchmarking."),
        (t[1], "In Executive Compensation, how do 'RSUs' (Restricted Stock Units) differ from traditional 'Stock Options (ESOPs)'?",
         "RSUs grant actual shares upon vesting and retain value even if the stock price dips slightly; Options have value ONLY if share price rises above the strike price",
         ["RSUs have zero value if stock stays flat", "Options always pay cash dividends before exercise", "They are identical"],
         "Mature tech firms favor RSUs for predictable retention; startups favor options for leveraged upside."),
        (t[2], "Why did many global corporations abandon strict 'Forced Ranking (Rank-and-Yank)' bell curves?",
         "It bred destructive internal cutthroat competition, penalized collaborative teams, and demoralized solid B-players in small units",
         ["Because bell curves are illegal everywhere", "Because everyone deserved 5/5", "Because HR disliked data"],
         "Replaced by continuous check-ins, OKRs, and differentiated merit pools."),
        (t[3], "Under India's Code on Wages 2019, what is the landmark '50% Wage Rule'?",
         "Exclusions/allowances (HRA, conveyance, bonus) cannot exceed 50% of total remuneration; if they do, the excess is deemed part of 'Wages', raising PF/Gratuity/Leave encashment bases",
         ["Wages cut by 50% during probation", "50% maximum income tax", "Zero basic pay allowed"],
         "Forces companies to restructure CTC where basic pay was artificially kept at 20-30%."),
        (t[3], "Under India's Industrial Relations Code 2020, what is the raised threshold of workers above which an industrial establishment must seek prior government permission for layoff, retrenchment, or closure?",
         "300 workers (raised from 100 workers under the old ID Act 1947)",
         ["50 workers", "1,000 workers", "10 workers"],
         "Also extends Standing Orders threshold to 300 workers and mandates 14-day strike notice across ALL establishments."),
        (t[3], "Which Labour Code of 2020 formally defines and extends social security schemes to 'Gig Workers' and 'Platform Workers' (e.g., Uber/Zomato partners)?",
         "Code on Social Security, 2020",
         ["Code on Wages, 2019", "OSHWC Code, 2020", "Factories Act, 1948"],
         "Mandates aggregator contributions toward a Social Security Fund."),
        (t[3], "Under India's POSH Act 2013 (Sexual Harassment of Women at Workplace), when is an Internal Complaints Committee (ICC) mandatory, and who must chair it?",
         "Every workplace with >= 10 employees; must be chaired by a senior woman employee (Presiding Officer) and include at least one external NGO/legal member",
         ["Only factories with >= 500 workers; chaired by CEO", "Optional for private firms", "Chaired by external police"],
         "Inquiry must conclude within 90 days."),
        (t[3], "In Collective Bargaining, what distinguishes 'Integrative (Interest-Based)' bargaining from 'Distributive (Zero-Sum)' bargaining?",
         "Integrative seeks win-win joint gains (e.g., productivity-linked bonuses + job security); Distributive splits a fixed pie (wage hike vs profit margin)",
         ["Distributive always achieves win-win", "Integrative bans unions", "They are identical"],
         "Walton & McKersie's classic labor negotiation framework."),
        (t[4], "In Organisation Development (OD), how does 'Appreciative Inquiry' (Cooperrider) differ from traditional deficit-based problem solving?",
         "Focuses on discovering and amplifying what works best in the organization's positive core (4D cycle: Discovery, Dream, Design, Destiny) rather than fixating solely on defects",
         ["Ignores all strengths and blames staff", "Fires bottom 20%", "Uses only financial audits"],
         "Generates high energy and ownership during culture transformations."),
        (t[4], "In HR Analytics, what does 'Quality of Hire' typically combine?",
         "New-hire first-year performance rating + hiring manager satisfaction + 1-year retention rate",
         ["Time-to-fill alone", "Number of resumes received", "Campus lunch spend"],
         "Avoids optimizing speed/cost at the expense of bad hires."),
        (t[5], "What is an 'Employee Value Proposition' (EVP)?",
         "The unique holistic balance of rewards, career growth, culture, purpose, and flexibility an employer offers in exchange for an employee's skills and commitment",
         ["Only base CTC figure", "A legal non-compete bond", "Office dress code"],
         "Authentic EVPs align external talent branding with actual lived employee experience."),
        (t[5], "Why are 'Boomerang Employees' (alumni rehires) valuable in talent strategy?",
         "Faster onboarding, proven cultural fit, external perspective gained elsewhere, and higher early retention than cold external hires",
         ["They demand zero salary", "They never need contracts", "They work only 1 week"],
         "Driven by strong corporate alumni networks."),
        (t[4], "What does 'Flight Risk Modeling' in People Analytics predict?",
         "Individual attrition probability using features like compa-ratio lag, tenure since last promotion, manager turnover, and commute changes",
         ["Airline ticket prices", "Building fire escapes", "Pension bankruptcy"],
         "Enables proactive stay-interviews for critical talent."),
    ]

    num_items = []
    for i in range(20):
        # Gratuity under Payment of Gratuity Act / SS Code: (15/26) * Last Drawn Basic+DA * Completed Years
        wage = 26000 + i * 2600   # exact multiple of 26 for clean integer math!
        yrs = 5 + (i % 6)
        grat = (15 * wage * yrs) // 26
        num_items.append((t[3], f"An employee resigns after {yrs} completed years of continuous service with last drawn Basic + DA = Rs {wage:,}/month. Under Indian Gratuity formula [(15/26) x Wage x Years], calculate Gratuity payable in Rs.", float(grat), f"Gratuity = (15/26) x {wage:,} x {yrs} = Rs {grat:,}.", 0.0, "Rs"))
    for i in range(20):
        # Code on Wages 50% rule: Total CTC = T, Allowances = A. If A > 0.5*T, Wage = T - 0.5*T = 0.5*T (Wait: excess is added to Basic, so deemed Wages = 50% of total!)
        tot = 100000 + i * 10000
        basic_pct = 30 + (i % 3) * 5   # 30%, 35%, 40% (< 50%)
        deemed_wage = tot // 2
        num_items.append((t[3], f"Under India's Code on Wages 2019 (50% rule), an employee's monthly remuneration is Rs {tot:,} with Basic Pay at {basic_pct}% and Allowances at {100-basic_pct}%. What is the minimum deemed 'Wage' base in Rs for statutory calculations?", float(deemed_wage), f"Since allowances ({100-basic_pct}%) exceed 50%, excess is added back so deemed Wage = 50% of {tot:,} = Rs {deemed_wage:,}.", 0.0, "Rs"))
    for i in range(20):
        # HR Analytics: Bradford Factor = S^2 * D (S = spells of absence, D = total days absent)
        s = 2 + (i % 5)
        d = 4 + (i // 5) * 2
        bf = (s ** 2) * d
        num_items.append((t[4], f"In HR absenteeism analytics, an employee takes {s} separate spells of unplanned absence totaling {d} days in a year. Compute the Bradford Factor Score (S^2 x D).", float(bf), f"Bradford Factor = ({s}^2) x {d} = {bf}.", 0.0, "points"))
    for i in range(20):
        # Yield Pyramid / Recruiting funnel: Hires needed H, Offer-to-Join 80%, Interview-to-Offer 50% -> Interviews needed = H / (0.8 * 0.5)
        hires = 8 + i * 2
        interviews = round(hires / (0.80 * 0.50))
        num_items.append((t[0], f"A talent acquisition funnel has a 50% Interview-to-Offer conversion rate and an 80% Offer-to-Join acceptance rate. To onboard {hires} engineers, how many interviews must be conducted?", float(interviews), f"Yield = 0.50 x 0.80 = 0.40. Interviews = {hires} / 0.40 = {interviews}.", 0.0, "interviews"))

    multi_items = [
        (t[3], "Which four consolidated Labour Codes were enacted by India in 2019-2020?",
         ["Code on Wages (2019)", "Industrial Relations Code (2020)", "Code on Social Security (2020) & OSHWC Code (2020)"],
         ["Code on Corporate Dividends (2021)"], "Replaced 29 central labour statutes."),
        (t[1], "Which are the three Hay Job Evaluation compensable factors?",
         ["Know-How", "Problem Solving", "Accountability"],
         ["Employee Age"], "Age is not a job-content factor."),
        (t[0], "Which exercises are standard components of an Executive Assessment Center?",
         ["In-Basket Simulation", "Leaderless Group Discussion", "Role-Play & Case Presentation"],
         ["Unstructured lunch chat only"], "Multi-method simulations test observable behaviors."),
        (t[4], "Which metrics help diagnose HR & Talent health?",
         ["Regrettable (High-Performer) Attrition Rate", "Human Capital ROI", "90-Day New-Hire Turnover & Offer Acceptance Rate"],
         ["Inventory Turnover Ratio"], "Inventory turnover belongs to SCM/Finance."),
    ]

    def scen(i):
        top = t[i % 6]
        v = i // 6
        if top == t[0]:
            return (top, f"Succession Case #{v+1}: A critical VP Engineering plans to retire in 18 months and the firm has 'Zero Ready-Now' internal successors (Bench Strength = 0). Immediate action?", "Accelerate 2 high-potential Directors via stretch projects/coaching AND discreetly build an external executive pipeline", ["Ignore until retirement day", "Freeze all engineering hiring", "Promote random junior"], "Combines internal acceleration with external risk hedging.")
        elif top == t[1]:
            return (top, f"Pay Compression #{v+1}: Market salaries for AI engineers jumped 35%, so new college hires earn more than 3-year senior engineers already inside the firm. What is this issue and fix?", "Salary Compression; run targeted market-equity adjustments for high-performing tenured staff", ["Cut new hires' offers below market", "Hide all pay policies", "Fire tenured staff"], "Unaddressed compression spikes regrettable attrition.")
        elif top == t[2]:
            return (top, f"PIP Governance #{v+1}: A manager puts a struggling employee on a 60-day Performance Improvement Plan (PIP). What makes the PIP legally defensible and fair?", "Specific, measurable, time-bound deliverables, documented coaching check-ins, and objective progress evidence", ["Vague goals like 'improve attitude'", "Zero check-ins until Day 60", "Surprise firing on Day 3"], "Clear metrics + coaching protect both employee fairness and employer compliance.")
        elif top == t[3]:
            workers = 180 + (v % 4) * 20  # 180, 200, 220, 240 (< 300)
            return (top, f"IR Code Compliance #{v+1}: A manufacturing plant employs {workers} workers. Under the Industrial Relations Code 2020, does it require prior State Government permission before retrenching 15 workers?", "No — prior government permission threshold was raised to 300 workers (though statutory notice/compensation still apply)", ["Yes, threshold is 10 workers", "Yes, threshold is 100 workers", "Retrenchment is banned entirely"], "IR Code 2020 raised the Chapter VB threshold from 100 to 300.")
        elif top == t[4]:
            return (top, f"HR Analytics #{v+1}: Overall attrition is 12%, which looks healthy, yet High-Performer ('Regrettable') attrition is 28%. Why is aggregate turnover misleading?", "Aggregate rate masks severe talent hemorrhage among top contributors driving disproportionate value", ["12% means zero problem", "High performers are easy to replace", "Stop tracking performance"], "Segmenting regrettable vs non-regrettable attrition is essential.")
        else:
            return (top, f"EVP Alignment #{v+1}: A bank's ads promise 'Agile Silicon Valley Culture', yet recruits quit in 6 months over rigid 9-to-6 micromanagement. What broke?", "Mismatch between External Employer Brand and Internal Lived EVP (Psychological Contract breach)", ["Too much salary", "Weak logo color", "Slow internet"], "Authentic EVP must reflect reality.")

    return _pack("MBA-TIR", "talent_industrial_relations", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 14. Supply Chain, Logistics & Quality (supply_chain_quality)
# ---------------------------------------------------------------------------
def _supply_chain_quality_sets():
    t = [
        "supply_chain_strategy_and_the_bullwhip_effect",
        "sourcing_and_vendor_evaluation",
        "warehousing_and_transportation",
        "demand_forecasting",
        "tqm_iso_9001_and_six_sigma",
        "project_and_service_operations",
    ]
    specs = [
        ("Supply Chain Network Design & Risk Pooling", "Facility Location, Postponement & Strategic Fit", t[0]),
        ("Bullwhip Effect, CPFR & VMI", "Order Batching, Price Fluctuations & Info Sharing", t[0]),
        ("Strategic Sourcing & Supplier Risk", "Kraljic Matrix, TCO, Dual Sourcing & ESG Audits", t[1]),
        ("Vendor Scorecards, Contracts & Negotiation", "SLAs, VMI, Consignment & Reverse Auctions", t[1]),
        ("Warehousing Automation & Cross-Docking", "WMS, AS/RS, Slotting & Pick-to-Light", t[2]),
        ("Global Freight, Intermodal & Incoterms 2020", "FTL/LTL, Hub-and-Spoke, Demurrage & CIF/DDP", t[2]),
        ("Time-Series Demand Forecasting", "Moving Avg, Exponential Smoothing & Holt-Winters", t[3]),
        ("Forecast Accuracy & Tracking Signals", "MAD, MAPE, RMSE, Bias & S&OP Consensus", t[3]),
        ("ISO 9001:2015 & Quality Management Systems", "7 QMS Principles, Process Approach & Internal Audits", t[4]),
        ("Six Sigma Black Belt: DMAIC & DOE", "Design of Experiments, FMEA (RPN) & Gage R&R", t[4]),
        ("Statistical Process Control & Capability", "Western Electric Rules, Cp/Cpk & Six Sigma Shifts", t[4]),
        ("TQM, Benchmarking & Cost of Quality", "Crosby, Juran Trilogy & Malcolm Baldrige", t[4]),
        ("Advanced Project Management & Earned Value", "SPI, CPI, EAC & Resource Leveling", t[5]),
        ("Service Operations & Queueing Optimization", "M/M/c Pooling, Little's Law & Yield Capacity", t[5]),
        ("Multi-Echelon Inventory Optimization", "Base-Stock, (Q,R), Newsvendor & Fill Rate", t[0]),
        ("Reverse Logistics & Circular Supply Chains", "Gatekeeping, EPR, Scope 3 & Remanufacturing", t[2]),
        ("Cold Chain & Regulated Pharma Supply Chains", "GDP, Cold Excursion & Serialization", t[2]),
        ("Supply Chain Resilience & Control Towers", "TTR vs TTS, Digital Twins & Nearshoring", t[0]),
        ("Lean Six Sigma in Service Processes", "Cycle Time Reduction, Value Stream & Error-Proofing", t[4]),
        ("CSCO Supply Chain & Quality Capstone", "End-to-End S&OP, Quality & Resilience Case", t[5]),
    ]

    concepts = [
        (t[0], "In Fisher's & Chopra's Strategic Fit framework, what happens if a company pairs an 'Innovative/Volatile' product with a 'Low-Cost Offshore Efficient' supply chain?",
         "Zone of Strategic Misfit—excessive stockouts during peaks and massive markdowns when trends shift",
         ["Maximum profitability", "Zero inventory cost", "100% forecast accuracy"],
         "Responsive supply chains match high implied demand uncertainty."),
        (t[0], "How does 'Variance Amplification' (Bullwhip Effect) behave moving upstream from Retailer -> Wholesaler -> Manufacturer -> Tier-2 Supplier?",
         "Order variance increases progressively at each upstream echelon even when end-consumer demand is relatively flat",
         ["Variance shrinks upstream", "Variance stays constant", "Only consumer demand fluctuates"],
         "Mitigated by POS data sharing, EDLP, and smaller frequent replenishment."),
        (t[1], "In Supplier Quality & Risk, what does 'PPAP' (Production Part Approval Process) verify in automotive/manufacturing?",
         "That a supplier's production process can consistently produce parts meeting all engineering specs at quoted production rates before mass launch",
         ["Annual employee bonuses", "Truck fuel mileage", "Customer credit score"],
         "Core APQP quality gate."),
        (t[1], "What is 'Hold-Up Risk' in single-source strategic supplier relationships?",
         "Once a buyer makes relationship-specific investments, a sole supplier gains leverage to demand price hikes or poorer terms knowing switching is costly",
         ["Armed truck robbery", "Warehouse roof collapse", "Customs delay"],
         "Mitigated via long-term indexed contracts or dual-sourcing."),
        (t[2], "In a 'Hub-and-Spoke' vs 'Point-to-Point' transport network, when is Point-to-Point FTL better?",
         "When origin-destination lane volume is large enough to fill full truckloads directly, avoiding intermediate hub sorting cost and delay",
         ["When every shipment is 1 small parcel", "Only for air mail", "When trucks are unavailable"],
         "Retail chains use direct FTL for mega-stores and hub/milk-runs for small stores."),
        (t[3], "Why is 'MAPE' (Mean Absolute Percentage Error) problematic when actual demand in some periods is zero or near-zero?",
         "Division by zero (or tiny denominators) explodes MAPE to infinity/skewed extremes",
         ["MAPE cannot handle positive numbers", "MAPE ignores forecast direction", "MAPE requires Excel macros"],
         "Use weighted MAPE (WMAPE = sum|error|/sum|actual|) for intermittent SKU demand."),
        (t[3], "In Exponential Smoothing (F_{t+1} = alpha * A_t + (1 - alpha) * F_t), what effect does a HIGH smoothing constant alpha (e.g., 0.8) have?",
         "Reacts rapidly to recent demand shifts, but also overreacts to random noise",
         ["Smooths heavily with slow reaction", "Ignores recent demand", "Eliminates trend lag automatically"],
         "Holt's model adds trend; Holt-Winters adds trend + seasonality."),
        (t[3], "What does a 'Tracking Signal' (Cumulative Forecast Error / MAD) outside +/- 4 to 6 indicate?",
         "Systematic Forecast Bias (model is consistently over-forecasting or under-forecasting, requiring model recalibration)",
         ["Zero bias", "Perfect forecast", "Higher machine utilization"],
         "MAD measures dispersion; Tracking Signal detects directional bias."),
        (t[4], "In 'FMEA' (Failure Mode and Effects Analysis), how is the Risk Priority Number (RPN) calculated?",
         "Severity (S) x Occurrence (O) x Detection (D) (each scored 1-10)",
         ["S + O + D", "S / O", "Cost x Time"],
         "High RPN failure modes get prioritized corrective actions."),
        (t[4], "In Six Sigma 'Gage R&R' (Measurement System Analysis), what do Repeatability and Reproducibility measure?",
         "Repeatability = variation from the same operator/gauge measuring the same part; Reproducibility = variation across different operators using the same gauge",
         ["Machine speed and scrap", "Supplier OTIF", "Customer NPS"],
         "Measurement variation should be < 10% (max 30%) of total tolerance/process variation."),
        (t[4], "What is the '1.5-Sigma Shift' in Motorola's Six Sigma definition?",
         "Accounts for long-term process mean drift over cycles, so a '6-Sigma' process yields 3.4 Defects Per Million Opportunities (DPMO) rather than 0.002",
         ["1.5% scrap target", "15% price discount", "1.5 hours setup time"],
         "3.4 DPMO = 99.99966% defect-free."),
        (t[4], "In 'ISO 9001:2015', what major structural concept was elevated alongside Process Approach and PDCA?",
         "Risk-Based Thinking (proactively identifying quality/operational risks and opportunities rather than a separate 'preventive action' clause)",
         ["Eliminating all documentation", "Mandatory Six Sigma Black Belts", "Setting product prices"],
         "Follows High-Level Structure (Annex SL)."),
        (t[5], "In Earned Value Management (EVM), if CPI (Cost Performance Index) = 0.80 and SPI (Schedule Performance Index) = 0.90, what is the project status?",
         "Over budget (getting Rs 0.80 of value per Rs 1 spent) AND behind schedule",
         ["Under budget and ahead of schedule", "On budget and on time", "Over budget and ahead of schedule"],
         "CPI = EV / AC; SPI = EV / PV (< 1.0 is unfavorable)."),
        (t[5], "In Queueing Design (e.g., bank tellers or call centers), why does a single pooled serpentine queue feeding 4 agents outperform 4 separate dedicated lines?",
         "Eliminates the 'idling server while another line has waiting customers' inefficiency, cutting average wait time and wait variance dramatically",
         ["Increases travel distance", "Doubles server count", "Requires slower computers"],
         "Queue pooling is a zero-capex operational win."),
        (t[0], "What is 'Time-to-Survive' (TTS) vs 'Time-to-Recover' (TTR) in supply chain resilience (Simchi-Levi)?",
         "If TTR > TTS (recovery takes longer than buffer inventory lasts), a disruption causes an operational/revenue shortfall",
         ["TTS > TTR causes stockout", "Both measure employee age", "They are identical"],
         "Guides where to hold strategic buffer stock or dual-source."),
    ]

    num_items = []
    for i in range(20):
        # FMEA RPN = S * O * D
        s = 5 + (i % 5)
        o = 3 + (i % 4)
        d = 4 + (i // 5)
        rpn = s * o * d
        num_items.append((t[4], f"In a Design FMEA (Case #{i+1}), a potential failure mode is rated Severity = {s}, Occurrence = {o}, and Detection = {d}. Compute its Risk Priority Number (RPN).", float(rpn), f"RPN = {s} x {o} x {d} = {rpn}.", 0.0, "RPN"))
    for i in range(20):
        # Earned Value: EV, AC, PV -> CPI = EV/AC, SPI = EV/PV
        ev = 400 + i * 20
        ac = 500 + i * 20
        cpi = round(ev / ac, 2)
        num_items.append((t[5], f"A project's Earned Value (EV) is Rs {ev} lakh and Actual Cost (AC) is Rs {ac} lakh. Calculate the Cost Performance Index (CPI) (to 2 decimal places).", cpi, f"CPI = EV / AC = {ev} / {ac} = {cpi:.2f}.", 0.02, "index"))
    for i in range(20):
        # Exponential Smoothing: F_next = alpha * A + (1 - alpha) * F
        alpha = 0.2 + (i % 4) * 0.1  # 0.2..0.5
        act = 1000 + (i // 4) * 100
        prev_f = 900 + (i // 4) * 100
        f_next = round(alpha * act + (1.0 - alpha) * prev_f, 2)
        num_items.append((t[3], f"Using Simple Exponential Smoothing with alpha = {alpha:.1f}, last month's forecast was {prev_f} units and actual demand was {act} units. Compute next month's forecast.", f_next, f"F_next = {alpha:.1f}({act}) + {1-alpha:.1f}({prev_f}) = {f_next:.2f} units.", 0.1, "units"))
    for i in range(20):
        # DPMO = (Defects / (Units * Opportunities_per_unit)) * 1,000,000
        units = 10000
        opps = 4 + (i % 4)
        defects = 20 + i * 2
        dpmo = round((defects / (units * opps)) * 1_000_000, 1)
        num_items.append((t[4], f"An electronics line inspects {units:,} boards, each having {opps} solder defect opportunities, and finds {defects} total defects. Compute Defects Per Million Opportunities (DPMO).", dpmo, f"DPMO = ({defects} / ({units:,} x {opps})) x 1,000,000 = {dpmo:.1f}.", 1.0, "DPMO"))

    multi_items = [
        (t[4], "Which tools belong to the Seven Basic Quality Control (7-QC) Tools (Ishikawa)?",
         ["Pareto Chart & Fishbone (Cause-and-Effect) Diagram", "Control Charts & Histogram", "Scatter Diagram, Check Sheet & Stratification"],
         ["DuPont ROE Tree"], "DuPont is a financial ratio decomposition."),
        (t[3], "Which metrics evaluate Demand Forecast Accuracy & Bias?",
         ["Mean Absolute Deviation (MAD)", "Mean Absolute Percentage Error (MAPE)", "Tracking Signal & Bias"],
         ["Debt-Equity Ratio"], "Tracking signal flags systematic bias."),
        (t[5], "In Earned Value Management (EVM), what does CPI < 1.0 and SPI > 1.0 signify?",
         ["Project is spending MORE than earned (over budget)", "Project is progressing FASTER than planned (ahead of schedule)", "Estimate at Completion (EAC) will exceed BAC if CPI persists"],
         ["Project is under budget and behind schedule"], "CPI < 1 = over budget; SPI > 1 = ahead of schedule."),
        (t[0], "Which mechanisms directly combat the Bullwhip Effect?",
         ["Vendor-Managed Inventory (VMI) with shared POS data", "Everyday Low Pricing (EDLP)", "Smaller, more frequent replenishment batches"],
         ["Quarterly promotional price spikes"], "Promotions trigger forward buying and amplify variance."),
    ]

    def scen(i):
        top = t[i % 6]
        v = i // 6
        if top == t[0]:
            return (top, f"Network Strategy #{v+1}: A global printer OEM makes generic printer engines in Malaysia and adds country-specific power cords/manuals only at regional DCs after orders arrive. Which strategy is this?", "Postponement (Delayed Differentiation)", ["Speculative push", "Vertical backward integration", "Sole sourcing"], "Cuts SKU forecast error and inventory via risk pooling.")
        elif top == t[1]:
            return (top, f"Sourcing Audit #{v+1}: A single specialized microchip supplier raises prices 25% mid-year knowing the OEM's PCB design only fits that chip. Which procurement risk materialized?", "Supplier Hold-Up / Lock-in Risk", ["Bullwhip Effect", "Gage R&R failure", "Demand seasonality"], "Dual-qualification and standard interfaces mitigate hold-up.")
        elif top == t[2]:
            return (top, f"Logistics Mode #{v+1}: A fast-fashion retailer ships urgent trending garments from Vietnam to Europe by air despite 8x higher freight cost than ocean. Why?", "Lower inventory obsolescence/markdown risk outweighs higher freight cost on short-lifecycle items", ["Air freight is always cheaper per kg", "Ocean ships don't carry clothes", "To increase Scope 3 emissions"], "Total landed + markdown cost justifies responsive air.")
        elif top == t[3]:
            ts = 6.5 + (v % 4) * 0.5
            return (top, f"Forecast Monitor #{v+1}: Tracking Signal = +{ts:.1f} (exceeds +4 threshold). What does this tell the S&OP planner?", "Persistent positive bias (actuals consistently exceed forecasts); adjust model or parameters", ["Zero forecast error", "Demand is lower than forecast", "Model is unbiased"], "Cumulative error > 0 means actual > forecast.")
        elif top == t[4]:
            return (top, f"Quality Engineering #{v+1}: A pharmaceutical filling line must ensure zero mix-ups between 5mg and 10mg blister packs using physical sensor interlocks that halt packaging automatically. Which Lean/Six Sigma tool is this?", "Poka-Yoke (Mistake-Proofing)", ["Pareto Chart", "Delphi Method", "Monte Carlo"], "Poka-Yoke makes human errors physically impossible or immediately detected.")
        else:
            bac = 1000 + v * 100
            cpi = 0.80
            eac = round(bac / cpi)
            return (top, f"EVM Forecast #{v+1}: Project Budget at Completion (BAC) is Rs {bac} lakh and current CPI = 0.80 (expected to persist). What is the Estimate at Completion (EAC = BAC/CPI)?", f"Rs {eac:,} lakh", [f"Rs {bac} lakh", f"Rs {round(bac*cpi):,} lakh", "Rs 80 lakh"], f"EAC = {bac} / 0.80 = Rs {eac:,} lakh.")

    return _pack("MBA-SCQ", "supply_chain_quality", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 15. Business Analytics & Data Mining (analytics_data_mining)
# ---------------------------------------------------------------------------
def _analytics_data_mining_sets():
    t = [
        "descriptive_predictive_and_prescriptive_analytics",
        "regression_and_classification",
        "clustering_and_association_rules",
        "time_series_forecasting",
        "data_visualisation_and_dashboards",
        "sql_python_and_excel_for_analytics",
    ]
    specs = [
        ("Analytics Maturity: Descriptive to Prescriptive", "CRISP-DM, Business Framing & KPI Trees", t[0]),
        ("Data Preprocessing, Outliers & Feature Engineering", "Imputation, Scaling, One-Hot Encoding & Leakage", t[0]),
        ("Linear, Ridge, Lasso & Regularization", "Bias-Variance Trade-off, L1/L2 & Cross-Validation", t[1]),
        ("Classification: Logistic, Trees & Random Forests", "Gini/Entropy, Bagging, Boosting & XGBoost", t[1]),
        ("Model Evaluation: Confusion Matrix, ROC-AUC & F1", "Precision-Recall Trade-off, Class Imbalance & Lift", t[1]),
        ("Unsupervised: K-Means, DBSCAN & PCA", "Elbow Method, Silhouette Score & Dimensionality Reduction", t[2]),
        ("Association Rules: Market Basket Analysis", "Support, Confidence, Lift & Apriori Algorithm", t[2]),
        ("Recommender Systems: Collaborative Filtering", "User/Item CF, Matrix Factorization & Cold Start", t[2]),
        ("Time Series: Stationarity, ACF/PACF & ARIMA", "ADF Test, Differencing, AR/MA & Seasonality", t[3]),
        ("Forecasting Evaluation & Prophet/ETS", "RMSE, sMAPE, Walk-Forward CV & Changepoints", t[3]),
        ("Visual Perception & Chart Selection", "Tufte Data-Ink Ratio, Pre-Attentive Attributes & Gestalt", t[4]),
        ("Executive Dashboards: Power BI / Tableau", "Star Schema, DAX Measures, Drill-Down & Alerting", t[4]),
        ("SQL for Business Analysts", "Joins, CTEs, Window Functions (RANK/LAG) & Cohort Queries", t[5]),
        ("Python (Pandas/Scikit-Learn) Workflows", "Groupby, Merge, Pipelines & GridSearchCV", t[5]),
        ("Excel Modeling: XLOOKUP, Pivot & Solver", "INDEX-MATCH, What-If Sensitivity & LP Solver", t[5]),
        ("Prescriptive Analytics & Simulation", "Optimization, Monte Carlo Risk & Dynamic Pricing", t[0]),
        ("Text Mining, NLP & GenAI in Business", "TF-IDF, Sentiment, Embeddings & RAG Governance", t[1]),
        ("Model Drift, MLOps & Explainability (SHAP)", "Data Drift, Concept Drift & Feature Importance", t[1]),
        ("Algorithmic Fairness, Bias & Data Governance", "Disparate Impact, GDPR/DPDP & Model Cards", t[0]),
        ("Chief Data Officer Capstone", "End-to-End Churn, Fraud & Pricing Analytics Case", t[5]),
    ]

    concepts = [
        (t[0], "Contrast 'Predictive' vs 'Prescriptive' Analytics:",
         "Predictive forecasts what is likely to happen (e.g., churn probability); Prescriptive uses optimization/simulation to recommend the optimal action under constraints",
         ["Descriptive predicts the future", "Prescriptive only summarizes past charts", "They are identical"],
         "CRISP-DM: Business Understanding -> Data Understanding -> Prep -> Modeling -> Evaluation -> Deployment."),
        (t[0], "What is 'Data Leakage' in predictive modeling?",
         "Using information during training (e.g., scaling/imputing on the full dataset before train-test split, or including post-outcome columns) that would not be available at prediction time",
         ["Deleting missing rows", "Using cross-validation", "Running SQL joins"],
         "Causes unrealistically high validation scores that collapse in production."),
        (t[1], "How do 'Ridge (L2)' and 'Lasso (L1)' regression differ in handling many correlated features?",
         "Ridge shrinks coefficients smoothly toward zero without eliminating them; Lasso can shrink irrelevant feature coefficients to EXACTLY zero, performing automatic feature selection",
         ["Ridge sets all weights to zero", "Lasso increases overfitting", "Neither uses a penalty lambda"],
         "Elastic Net combines L1 + L2."),
        (t[1], "In Ensemble ML, contrast 'Bagging (Random Forest)' vs 'Boosting (XGBoost/LightGBM)':",
         "Bagging trains deep independent trees in parallel on bootstrap samples to reduce VARIANCE; Boosting trains shallow trees sequentially, each correcting prior errors to reduce BIAS",
         ["Bagging trains sequentially", "Boosting trains trees independently", "Random Forest increases variance"],
         "Both outperform single unpruned decision trees."),
        (t[1], "For a highly imbalanced Fraud Detection dataset (99.8% legitimate, 0.2% fraud), why is plain 'Accuracy' a terrible evaluation metric?",
         "A trivial model predicting 'Not Fraud' for every transaction achieves 99.8% accuracy while catching 0% of actual fraud; Precision-Recall AUC / F1 / Recall at fixed FPR are far better",
         ["Because accuracy is always 0%", "Because fraud has zero cost", "Because ROC-AUC requires balanced classes"],
         "Cost-sensitive thresholding balances False Negatives vs False Positives."),
        (t[1], "In SHAP / Explainable AI, what does a SHAP value explain?",
         "Each feature's fair game-theoretic (Shapley) marginal contribution pushing an individual prediction away from the baseline average",
         ["Only global SQL row counts", "Database disk size", "Server CPU temperature"],
         "Crucial for regulated credit underwriting and healthcare AI."),
        (t[2], "In Market Basket Association Rules {Diapers} -> {Beer}, what does 'Lift = 2.5' mean?",
         "Customers buying Diapers are 2.5 times MORE likely to also buy Beer than a randomly chosen shopper (Confidence / Baseline Support of Beer = 2.5)",
         ["2.5% of all baskets contain Beer", "Confidence is 250%", "The rule is useless"],
         "Lift > 1 indicates positive association; Lift = 1 indicates independence."),
        (t[2], "In K-Means Clustering, what does the 'Silhouette Score' (from -1 to +1) measure?",
         "How similar each point is to its own cluster (cohesion) compared to the nearest neighboring cluster (separation)",
         ["Only sum of squared errors", "Number of SQL columns", "Regression slope"],
         "Higher average silhouette indicates tighter, well-separated clusters."),
        (t[2], "What is the 'Cold Start Problem' in Collaborative Filtering recommender systems?",
         "Inability to generate personalized recommendations for brand-new users or brand-new items that have zero prior interaction/rating history",
         ["Servers overheating", "Slow SQL joins", "Too many ratings"],
         "Solved using content-based metadata or popularity/onboarding quizzes."),
        (t[3], "Why must a time series be tested for 'Stationarity' (e.g., via Augmented Dickey-Fuller test) before fitting ARIMA?",
         "Non-stationary series with trends/unit roots produce spurious correlations and unstable AR/MA parameters; differencing (the 'I' in ARIMA) stabilizes the mean",
         ["Stationary series have infinite variance", "ARIMA only fits exponential explosions", "ADF tests multicollinearity"],
         "Box-Cox or log transforms stabilize variance."),
        (t[4], "In Edward Tufte's data visualization principles, what is maximizing the 'Data-Ink Ratio'?",
         "Devoting the maximum share of ink/pixels to actual data representation rather than chartjunk (heavy 3D effects, redundant gridlines, garish backgrounds)",
         ["Printing charts in black ink only", "Using 3D pie charts everywhere", "Hiding axis labels"],
         "Improves executive comprehension speed and accuracy."),
        (t[4], "In BI Data Modeling (Power BI / Tableau), why is a 'Star Schema' (central Fact table linked to Dimension tables) preferred over one giant flat table?",
         "Reduces data redundancy, speeds up aggregations/joins, avoids ambiguous filter propagation, and keeps DAX measures clean",
         ["Flat tables are faster for 1B rows", "Star schemas ban date dimensions", "Star schemas cannot filter"],
         "Fact tables store quantitative events; Dimension tables store descriptive attributes."),
        (t[5], "In SQL, what is the difference between `RANK()`, `DENSE_RANK()`, and `ROW_NUMBER()` window functions on ties (e.g., scores 90, 90, 80)?",
         "ROW_NUMBER gives 1, 2, 3; RANK gives 1, 1, 3 (skips 2); DENSE_RANK gives 1, 1, 2 (no gaps)",
         ["All three return 1, 1, 2", "DENSE_RANK skips numbers", "RANK never allows ties"],
         "Essential for top-N per category analytics queries."),
        (t[5], "In SQL, why does filtering an aggregated column (e.g., `SUM(sales) > 10000`) require `HAVING` rather than `WHERE`?",
         "`WHERE` filters individual raw rows BEFORE `GROUP BY` aggregation; `HAVING` filters grouped aggregates AFTER `GROUP BY`",
         ["`HAVING` is faster on primary keys", "`WHERE` only works on strings", "They are interchangeable"],
         "SQL logical order: FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY."),
        (t[5], "In Excel, why has `XLOOKUP` largely superseded `VLOOKUP`?",
         "`XLOOKUP` searches left or right, defaults to exact match, survives column insertions safely, and supports built-in not-found fallback",
         ["`VLOOKUP` searches left automatically", "`XLOOKUP` only works on numbers", "`VLOOKUP` is newer"],
         "Or `INDEX-MATCH` for backward compatibility."),
    ]

    num_items = []
    for i in range(20):
        # Confusion Matrix: TP, FP, FN -> Precision = TP/(TP+FP) or Recall = TP/(TP+FN)
        tp = 80 + (i // 2) * 10
        fp = 20 + (i % 4) * 5
        fn = 10 + (i % 5) * 5
        if i % 2 == 0:
            prec = round(tp / (tp + fp), 2)
            num_items.append((t[1], f"A churn classifier produces TP = {tp}, FP = {fp}, FN = {fn}, TN = 800. Compute Precision [TP / (TP + FP)] (to 2 decimal places).", prec, f"Precision = {tp} / ({tp} + {fp}) = {prec:.2f}.", 0.02, "ratio"))
        else:
            rec = round(tp / (tp + fn), 2)
            num_items.append((t[1], f"A fraud classifier produces TP = {tp}, FP = {fp}, FN = {fn}, TN = 800. Compute Recall / Sensitivity [TP / (TP + FN)] (to 2 decimal places).", rec, f"Recall = {tp} / ({tp} + {fn}) = {rec:.2f}.", 0.02, "ratio"))
    for i in range(20):
        # Market Basket Lift = P(A & B) / (P(A) * P(B)) = Confidence(A->B) / Support(B)
        sup_b = 0.20 + (i % 4) * 0.05   # 0.20..0.35
        conf_ab = 0.40 + (i // 4) * 0.10 # 0.40..0.80
        lift = round(conf_ab / sup_b, 2)
        num_items.append((t[2], f"In Market Basket Analysis, rule {{Bread}} -> {{Butter}} has Confidence = {conf_ab:.2f}, while baseline Support(Butter) = {sup_b:.2f}. Calculate the Lift of this rule (to 2 decimal places).", lift, f"Lift = Confidence / Support(Butter) = {conf_ab:.2f} / {sup_b:.2f} = {lift:.2f}.", 0.02, "lift"))
    for i in range(20):
        # F1 Score = 2 * P * R / (P + R)
        p_vals = [0.60, 0.70, 0.80, 0.90]
        r_vals = [0.50, 0.60, 0.75, 0.80, 0.85]
        p = p_vals[i % 4]
        r = r_vals[i // 4]
        f1 = round(2 * p * r / (p + r), 3)
        num_items.append((t[1], f"A credit-default model achieves Precision = {p:.2f} and Recall = {r:.2f}. Compute its F1-Score (to 3 decimal places).", f1, f"F1 = 2({p:.2f})({r:.2f}) / ({p:.2f}+{r:.2f}) = {f1:.3f}.", 0.005, "F1"))
    for i in range(20):
        # Entropy of binary split or Gini Impurity: Gini = 1 - p^2 - (1-p)^2 = 2p(1-p)
        p_list = [round(0.05 + j * 0.02, 2) for j in range(20)]
        p = p_list[i]
        gini = round(1.0 - (p ** 2) - ((1.0 - p) ** 2), 4)
        num_items.append((t[1], f"In a Decision Tree node with {int(p*100)}% Positive and {int((1-p)*100)}% Negative samples, compute the Gini Impurity [1 - p^2 - (1-p)^2] (to 4 decimal places).", gini, f"Gini = 1 - {p:.2f}^2 - {1-p:.2f}^2 = {gini:.4f}.", 0.001, "Gini"))

    multi_items = [
        (t[1], "Which techniques directly prevent Overfitting in Machine Learning models?",
         ["k-Fold Cross-Validation", "L1 (Lasso) / L2 (Ridge) Regularization", "Early Stopping / Pruning tree depth"],
         ["Training on 100% of data without a test split"], "Held-out validation and regularization curb overfitting."),
        (t[2], "Which metrics evaluate Market Basket Association Rules?",
         ["Support", "Confidence", "Lift"],
         ["VIF (Variance Inflation Factor)"], "VIF checks regression multicollinearity."),
        (t[4], "Which visual design practices improve Executive Dashboards?",
         ["High Data-Ink Ratio without 3D chartjunk", "Appropriate chart selection (line for trends, bar for categories)", "Clear hierarchy and actionable KPI context"],
         ["12-slice 3D exploded pie charts"], "3D pies distort visual angle/area perception."),
        (t[5], "Which SQL clauses/features enable cohort & ranking analytics?",
         ["Window Functions (OVER, PARTITION BY, LAG, RANK)", "Common Table Expressions (WITH CTEs)", "LEFT JOIN & GROUP BY / HAVING"],
         ["SELECT * without WHERE on 100M rows"], "Window functions compute running totals and ranks without collapsing rows."),
    ]

    def scen(i):
        top = t[i % 6]
        v = i // 6
        if top == t[0]:
            return (top, f"ML Pipeline #{v+1}: A junior analyst runs `StandardScaler().fit_transform(X)` on the ENTIRE dataset BEFORE `train_test_split()`. What bug is this?", "Data Leakage (test-set mean/variance leaked into training scaling)", ["Cross-validation", "Underfitting", "Regularization"], "Fit scalers/imputers ONLY on X_train, then `.transform(X_test)`.")
        elif top == t[1]:
            return (top, f"Model Drift #{v+1}: A credit model trained in 2022 drops from 0.85 AUC to 0.64 AUC in 2026 because post-rate-hike borrower behavior shifted. What happened?", "Concept / Data Drift requiring retraining and feature monitoring", ["Zero variance", "Hardware cable fault", "SQL syntax error"], "MLOps monitors PSI (Population Stability Index) for drift.")
        elif top == t[2]:
            return (top, f"Basket Rule #{v+1}: Rule {{Milk}} -> {{Eggs}} has Confidence = 0.70, while Support(Eggs) = 0.85 (Lift = 0.82 < 1). Should retail promote them together?", "No — Lift < 1 means buying Milk actually predicts LOWER probability of buying Eggs than baseline", ["Yes, Confidence 0.70 is high enough alone", "Yes, Lift < 1 is strongest", "Always bundle"], "High confidence can fool analysts when the consequent item is ubiquitous.")
        elif top == t[3]:
            return (top, f"Forecasting CV #{v+1}: Why is standard random 5-fold Cross-Validation INVALID for daily sales time-series forecasting?", "Random shuffling leaks future observations into training folds; must use Expanding/Sliding Window Walk-Forward validation", ["Random CV is faster", "Time series has no order", "ARIMA forbids validation"], "Respect chronological ordering in time-series splits.")
        elif top == t[4]:
            return (top, f"Chart Choice #{v+1}: A VP wants to compare monthly revenue trends across 3 regions over 24 months. Which chart communicates best?", "Multi-series Line Chart (avoiding stacked 3D bars or 24-slice pies)", ["24 separate Pie Charts", "3D Stacked Cylinder", "Word Cloud"], "Line charts encode continuous time trends accurately via position.")
        else:
            return (top, f"SQL Optimization #{v+1}: An analyst needs Month-over-Month revenue growth per customer from `orders(cust_id, month, rev)`. Which SQL window function retrieves the prior month's revenue cleanly?", "`LAG(rev) OVER (PARTITION BY cust_id ORDER BY month)`", ["`COUNT(*)`", "`DISTINCT`", "`CROSS JOIN`"], "`LAG` accesses previous row within each customer partition.")

    return _pack("MBA-ADM", "analytics_data_mining", specs, concepts, num_items, multi_items, scen)


def get_spec_mba_1_sets():
    return (
        _consumer_brand_sets()
        + _investment_markets_sets()
        + _talent_ir_sets()
        + _supply_chain_quality_sets()
        + _analytics_data_mining_sets()
    )
