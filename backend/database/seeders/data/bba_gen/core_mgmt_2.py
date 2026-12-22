import math
from typing import Any
from .common import build_20_sets_for_subject, mcq_multi, mcq_single, numeric_q


def _marketing_management_sets() -> list[dict[str, Any]]:
    specs = [
        ("Marketing Orientations & Holistic Marketing", "Production, product, selling, societal & holistic", "marketing_concepts_and_the_4ps"),
        ("Marketing Mix: 4Ps, 4Cs & Extended 7Ps", "Kotler mix, service extensions & value delivery", "marketing_concepts_and_the_4ps"),
        ("Market Segmentation Bases & Criteria", "Demographic, psychographic, behavioural & VALS", "segmentation_targeting_and_positioning"),
        ("Targeting Strategies & Niche Positioning", "Undifferentiated, differentiated, concentrated & POD", "segmentation_targeting_and_positioning"),
        ("Perceptual Mapping & Repositioning", "Brand positioning errors & value propositions", "segmentation_targeting_and_positioning"),
        ("Consumer Buying Decision Process", "5-stage model, dissonance & involvement levels", "consumer_behaviour"),
        ("Psychological & Social Buying Influences", "Maslow, perception, reference groups & adoption", "consumer_behaviour"),
        ("B2B Organisational Buying Behaviour", "Buying center roles & buy-class situations", "consumer_behaviour"),
        ("Product Levels, Mix & Line Decisions", "Kotler 5 levels, width/depth & cannibalisation", "product_life_cycle_and_pricing"),
        ("Product Life Cycle (PLC) Strategies", "Intro, growth, maturity, decline & BCG/Ansoff", "product_life_cycle_and_pricing"),
        ("Pricing Objectives, Elasticity & Skimming", "Skimming vs penetration, psychological & value", "product_life_cycle_and_pricing"),
        ("Break-Even & Target-Return Pricing", "Cost-plus markup, target ROI & price discrimination", "product_life_cycle_and_pricing"),
        ("Marketing Channels & Intermediary Functions", "Zero/1/2/3-level, intensive/selective/exclusive", "channels_and_promotion"),
        ("Channel Conflict & Vertical Marketing Systems", "Corporate, administered & contractual VMS", "channels_and_promotion"),
        ("Integrated Marketing Communications (IMC)", "AIDA, DAGMAR, push vs pull & media mix", "channels_and_promotion"),
        ("Advertising, Sales Promotion & PR", "Budgeting methods & effectiveness metrics", "channels_and_promotion"),
        ("Personal Selling & Sales Force Management", "7-step selling & territory quotas", "channels_and_promotion"),
        ("Marketing Research Process & Designs", "Exploratory, descriptive & causal experiments", "marketing_research"),
        ("Sampling, Measurement Scales & Questionnaires", "Nominal, ordinal, interval, ratio & Likert", "marketing_research"),
        ("Comprehensive Marketing Management Mock", "Hard strategic & numerical synthesis", "marketing_concepts_and_the_4ps"),
    ]

    pool: list[dict[str, Any]] = []

    concepts = [
        ("marketing_concepts_and_the_4ps", "In Philip Kotler's **Holistic Marketing** framework, which four pillars integrate all marketing activities?", "Relationship Marketing, Integrated Marketing, Internal Marketing, and Performance (Socially Responsible) Marketing", ["Production, Product, Selling, and Advertising", "Price, Place, Promotion, and Packaging", "Segmentation, Targeting, Positioning, and Branding"], "Holistic Marketing rests on Relationship, Integrated, Internal, and Performance/Societal Marketing."),
        ("marketing_concepts_and_the_4ps", "'Marketing Myopia', coined by Theodore Levitt, warns firms against:", "Defining their business narrowly around a physical product rather than the underlying customer need it satisfies", ["Over-investing in customer satisfaction surveys", "Offering multiple product variants across segments", "Conducting global market expansion too slowly"], "Levitt showed railroads declined because they saw themselves in the 'railroad business' rather than the 'transportation business'."),
        ("segmentation_targeting_and_positioning", "For a market segment to be strategically useful (Kotler's MASDA criteria), it must be:", "Measurable, Accessible, Substantial, Differentiable, and Actionable", ["Monopolistic, Static, Undifferentiated, and Unmeasurable", "Homogeneous across competitors only", "Accessible only via personal selling"], "Effective segmentation requires segments to be Measurable, Accessible, Substantial, Differentiable, and Actionable."),
        ("consumer_behaviour", "In Assael's Four Types of Buying Behaviour, when a consumer buys an expensive, infrequently purchased item (e.g., carpeting/ceramics) with **high involvement** but **few perceived brand differences**, they exhibit:", "Dissonance-Reducing Buying Behaviour", ["Complex Buying Behaviour", "Variety-Seeking Buying Behaviour", "Habitual Buying Behaviour"], "High involvement + few brand differences = Dissonance-Reducing; High involvement + significant differences = Complex Buying."),
        ("consumer_behaviour", "In Webster & Wind's B2B Buying Center, who controls the flow of vendor brochures, schedules, and technical specs to the actual decision-makers?", "Gatekeepers", ["Initiators", "Users", "Approvers"], "Gatekeepers (e.g. procurement clerks, executive assistants) regulate information access to other buying-center members."),
        ("product_life_cycle_and_pricing", "In Kotler's Five Product Levels, the unexpected benefits and features a buyer receives (e.g. free roadside assistance on a car) constitute the:", "Augmented Product", ["Core Benefit", "Expected Product", "Potential Product"], "Core Benefit -> Basic Product -> Expected Product -> Augmented Product (exceeding expectations) -> Potential Product (future evolutions)."),
        ("product_life_cycle_and_pricing", "Market **Skimming Pricing** succeeds BEST when:", "A genuinely innovative product has inelastic early-adopter demand and high entry barriers protecting against rivals", ["The market is highly price-sensitive with low switching costs", "Economies of scale require massive Day-1 volume", "Competitors can instantly clone the product"], "Skimming captures high consumer surplus from early adopters when demand is inelastic and barriers slow imitators."),
        ("channels_and_promotion", "A **Contractual Vertical Marketing System (VMS)** differs from a Corporate VMS because:", "Independent firms at different channel levels integrate via formal contracts (e.g., Franchising or Retailer Cooperatives)", ["One company owns every stage from factory to retail store", "One dominant channel captain commands through sheer size alone without contracts", "Manufacturers sell strictly direct online without intermediaries"], "Corporate VMS = common ownership; Administered VMS = size/power coordination; Contractual VMS = legal franchise/coop agreements."),
        ("channels_and_promotion", "Russell Colley's **DAGMAR** model emphasizes setting advertising objectives that are:", "Specific, measurable communication tasks targeting a defined audience over a fixed time period", ["Defined solely by quarterly total profit margins", "Guaranteed to double sales overnight without brand awareness", "Limited exclusively to price discounts"], "DAGMAR (Defining Advertising Goals for Measured Advertising Results) focuses on measurable communication stages (Awareness->Comprehension->Conviction->Action)."),
        ("marketing_research", "Which measurement scale has a true, meaningful **absolute zero**, allowing valid statements like 'Brand A has twice the purchase volume of Brand B'?", "Ratio Scale", ["Nominal Scale", "Ordinal Scale", "Interval Scale"], "Nominal = labels; Ordinal = rank order; Interval = equal intervals without true zero (e.g. Celsius/Likert); Ratio = true zero allowing ratio comparisons."),
    ]
    for i, (t, s, a, d, e) in enumerate(concepts):
        pool.append(mcq_single(f"TMP-MM-{i}", t, s, a, d, e))

    # Numericals: Target Profit Pricing & Market Share / CLV
    for fc, vc, cap, target_roi_amt in [
        (300000, 100, 50000, 200000), (500000, 150, 40000, 300000),
        (240000, 80, 20000, 160000), (600000, 200, 30000, 300000),
        (400000, 120, 25000, 200000), (450000, 90, 30000, 150000),
    ]:
        # Target-return price = unit_cost + desired_return / unit_sales
        unit_cost = vc + (fc / cap)
        target_price = round(unit_cost + (target_roi_amt / cap), 2)
        pool.append(numeric_q(
            f"NUM-MM-TRP-{fc}-{cap}",
            "product_life_cycle_and_pricing",
            f"A firm has Fixed Costs = ₹{fc:,}, Variable Cost = ₹{vc}/unit, expected sales = {cap:,} units, and targets a total return of ₹{target_roi_amt:,}. Compute the **Target-Return Selling Price (₹/unit)**.",
            target_price,
            f"Unit Cost = {vc} + ({fc}/{cap}) = ₹{unit_cost:.2f}. Target Price = {unit_cost:.2f} + ({target_roi_amt}/{cap}) = ₹{target_price:.2f}.",
            tolerance=0.1, unit="₹",
        ))

    for margin, ret, disc in [(400, 0.7, 0.1), (600, 0.8, 0.1), (500, 0.75, 0.15), (800, 0.8, 0.12), (1000, 0.6, 0.1)]:
        # Simple CLV = margin * (r / (1 + d - r))
        clv = round(margin * (ret / (1 + disc - ret)), 2)
        pool.append(numeric_q(
            f"NUM-MM-CLV-{margin}-{ret}",
            "marketing_concepts_and_the_4ps",
            f"A customer yields an annual contribution margin of ₹{margin}, retention rate $r = {ret}$, and discount rate $d = {disc}$. Using the standard infinite-horizon formula $CLV = M \\cdot \\frac{{r}}{{1 + d - r}}$, compute **Customer Lifetime Value (₹)**.",
            clv,
            f"$CLV = {margin} \\times \\frac{{{ret}}}{{1 + {disc} - {ret}}} = ₹{clv:,.2f}$.",
            tolerance=1.0, unit="₹",
        ))

    mm_multi = [
        ("channels_and_promotion", "Which promotional strategies characterize a **PULL Strategy** rather than a Push Strategy?", ["Heavy consumer-directed advertising creating end-user brand demand", "Customers asking retailers to stock the product"], ["Trade discounts and slotting allowances paid solely to wholesalers", "Aggressive personal selling to distributors without consumer ads"], "Pull targets end consumers directly so they pull the product through the channel; Push incentivizes intermediaries."),
        ("product_life_cycle_and_pricing", "In the **Maturity Stage** of the Product Life Cycle, which strategic actions are typically pursued?", ["Market modification (new users/usage) and product modification", "Defensive competitive pricing and promotion shifts"], ["Deleting all distribution channels immediately", "Charging ultra-high initial skimming prices to zero competition"], "Maturity sees peaking sales and intense rivalry, requiring market/product/marketing-mix modifications."),
    ]
    for i, (t, s, ok, bad, e) in enumerate(mm_multi):
        pool.append(mcq_multi(f"MUL-MM-{i}", t, s, ok, bad, e))

    mm_scenarios = [
        ("marketing_concepts_and_the_4ps", "Societal Marketing Concept", "Balancing customer satisfaction, company profits, and long-term environmental/societal welfare", "Societal Marketing Concept", "Selling Concept", "Production Concept", "Product Concept"),
        ("segmentation_targeting_and_positioning", "Concentrated (Niche) Targeting", "A boutique firm focusing 100% of resources on capturing a dominant share of one high-value specialty sub-segment", "Concentrated (Niche) Marketing", "Undifferentiated Mass Marketing", "Counter-Segmentation", "Dumping"),
        ("segmentation_targeting_and_positioning", "Point of Difference (POD)", "A distinct functional or emotional attribute consumers strongly associate with a brand and cannot find equally in rivals", "Point of Difference (POD)", "Point of Parity (POP)", "Cannibalisation", "Channel Conflict"),
        ("consumer_behaviour", "Evoked (Consideration) Set", "The small shortlist of 3-4 brands a buyer actively evaluates before final purchase choice", "Evoked (Consideration) Set", "Inert Set", "Inept Set", "Universal Set"),
        ("consumer_behaviour", "Post-Purchase Cognitive Dissonance", "Buyer anxiety after choosing an expensive laptop wondering if the rejected alternative was better", "Post-Purchase Dissonance", "Selective Attention", "Habitual Inertia", "Derived Demand"),
        ("product_life_cycle_and_pricing", "Captive Product Pricing", "Selling printers or razors at near-cost while earning high margins on proprietary ink cartridges or blades", "Captive Product Pricing", "Product-Bundle Pricing", "By-Product Pricing", "FOB Origin Pricing"),
        ("product_life_cycle_and_pricing", "Loss-Leader Pricing", "Supermarkets pricing milk below cost to attract high store traffic that buys high-margin groceries", "Loss-Leader Pricing", "Skimming Pricing", "Prestige Pricing", "Transfer Pricing"),
        ("channels_and_promotion", "Exclusive Distribution", "Granting a single luxury dealership sole territorial rights to preserve brand prestige and service standards", "Exclusive Distribution", "Intensive Distribution", "Disintermediation", "Grey-Market Dumping"),
        ("channels_and_promotion", "Horizontal Channel Conflict", "Two authorized franchise dealers of the same brand in neighbouring zones undercutting each other's prices", "Horizontal Channel Conflict", "Vertical Channel Conflict", "Multichannel Synergy", "Corporate VMS"),
        ("marketing_research", "Causal Research (A/B Experiment)", "Randomly exposing Test City A to a 10% price cut while holding Control City B constant to isolate cause-and-effect", "Causal (Experimental) Research", "Exploratory Qualitative Focus Group", "Cross-Sectional Descriptive Survey", "Secondary Desk Audit"),
        ("marketing_research", "Non-Probability Convenience Sampling", "Surveying shoppers walking past a mall kiosk because they are easiest to reach (high sampling bias risk)", "Convenience Sampling", "Stratified Random Sampling", "Cluster Probability Sampling", "Systematic Probability Sampling"),
    ]
    ctxs = [
        "for a D2C personal-care brand", "at a consumer electronics major", "in an urban QSR food chain",
        "for an EV two-wheeler manufacturer", "inside a SaaS B2B enterprise", "at a premium apparel label",
        "for a pan-India telecom operator", "in an FMCG beverages division", "at an edtech platform",
        "for a luxury hospitality group", "in a retail pharmacy network", "at a home-appliance brand",
        "for a fintech payments app", "in an automotive spare-parts network", "at a specialty coffee chain",
        "for a sports footwear brand", "in a diagnostic healthcare chain", "at a packaged foods giant",
        "for a modular furniture startup", "in a financial mutual-fund AMC",
        "for a B2B industrial packaging firm", "in a regional supermarket chain", "at a consumer-tech accessories brand",
        "for an airline loyalty programme", "in a commercial real-estate developer", "at a dairy & nutrition brand",
        "for a streaming OTT service", "in a pet-care D2C startup", "at a solar rooftop firm",
        "for an agri-input brand", "in a jewellery retail house", "at a fitness-wearables company",
        "for a logistics aggregator", "in a books & stationery brand", "at an insurance broking firm",
    ]
    c_idx = 0
    while len(pool) < 400:
        for topic_code, label, desc, ans, d1, d2, d3 in mm_scenarios:
            if len(pool) >= 400:
                break
            ctx = ctxs[c_idx % len(ctxs)]
            c_idx += 1
            stem = f"Marketing Case #{c_idx:03d} ({label}): Implemented {ctx} — {desc[0].lower() + desc[1:]}. Identify the exact marketing concept."
            pool.append(mcq_single(f"SC-MM-{c_idx}", topic_code, stem, ans, [d1, d2, d3], f"In Marketing Management, this strategy/phenomenon is **{ans}**."))

    return build_20_sets_for_subject("BBA-MM", "marketing_management", specs, pool[:400])


def _financial_management_sets() -> list[dict[str, Any]]:
    specs = [
        ("Time Value of Money & Discounting", "PV, FV, perpetuity, growing perpetuity & EAR", "time_value_of_money"),
        ("Bond Valuation & Yield to Maturity", "Coupon, YTM, interest-rate sensitivity", "time_value_of_money"),
        ("Capital Budgeting: NPV & Profitability Index", "Incremental cash flows, sunk cost & PI", "capital_budgeting"),
        ("IRR, MIRR & Capital Rationing", "Mutually exclusive ranking & Fisher intersection", "capital_budgeting"),
        ("Risk Analysis in Capital Budgeting", "Sensitivity, certainty equivalent & RADR", "capital_budgeting"),
        ("Specific Costs of Capital (Kd, Kp, Ke)", "After-tax debt, CAPM & Gordon dividend growth", "cost_of_capital_and_capital_structure"),
        ("Weighted Average Cost of Capital (WACC)", "Book vs market weights & marginal WACC", "cost_of_capital_and_capital_structure"),
        ("Capital Structure Theories: NI, NOI & MM", "Modigliani-Miller with & without corporate tax", "cost_of_capital_and_capital_structure"),
        ("EBIT-EPS Indifference & Pecking Order", "Financial break-even & asymmetric info", "cost_of_capital_and_capital_structure"),
        ("Working Capital Estimation & Operating Cycle", "RMCP, WIPCP, FGCP, DCP & CCC", "working_capital_management"),
        ("Cash Management: Baumol & Miller-Orr Models", "Optimal cash conversion & return point", "working_capital_management"),
        ("Receivables & Credit Policy Evaluation", "Relaxing credit terms vs bad debt/cost", "working_capital_management"),
        ("Inventory & Working Capital Financing", "Matching, conservative & aggressive policies", "working_capital_management"),
        ("Dividend Relevance: Walter & Gordon Models", "r vs ke decision rule & retention ratio", "dividend_policy"),
        ("Dividend Irrelevance: MM Hypothesis & Signalling", "Arbitrage proof, clientele & share buybacks", "dividend_policy"),
        ("Operating Leverage (DOL) & Business Risk", "Contribution / EBIT & percentage sensitivity", "leverage"),
        ("Financial Leverage (DFL) & Financial Risk", "EBIT / EBT & EPS sensitivity", "leverage"),
        ("Combined Leverage (DCL) & Capital Structuring", "DOL x DFL & fixed-cost risk magnification", "leverage"),
        ("Mergers, Restructuring & Value Creation", "Synergy, exchange ratio & EVA", "cost_of_capital_and_capital_structure"),
        ("Comprehensive Financial Management Mock", "Hard corporate finance numericals", "capital_budgeting"),
    ]

    pool: list[dict[str, Any]] = []

    # 1. CAPM Ke = Rf + beta * (Rm - Rf)
    for rf, rm, beta in [
        (6, 14, 1.25), (5, 13, 1.5), (7, 15, 0.8), (6.5, 14.5, 1.2), (5.5, 11.5, 1.4),
        (6, 16, 1.1), (7, 17, 0.9), (4, 12, 1.75), (8, 16, 1.25), (6, 12, 1.5),
    ]:
        ke = round(rf + beta * (rm - rf), 2)
        pool.append(numeric_q(
            f"NUM-FM-CAPM-{rf}-{rm}-{beta}",
            "cost_of_capital_and_capital_structure",
            f"Using CAPM, Risk-Free Rate $R_f = {rf}\\%$, Expected Market Return $R_m = {rm}\\%$, and Stock Beta $\\beta = {beta}$. Compute the **Cost of Equity ($K_e$)** in %.",
            ke,
            f"$K_e = R_f + \\beta(R_m - R_f) = {rf} + {beta}({rm} - {rf}) = {ke}\\%$.",
            tolerance=0.05, unit="%",
        ))

    # 2. Gordon Growth Ke = (D1 / P0) + g  and Price P0 = D1 / (Ke - g)
    for d1, p0, g in [(4, 50, 5), (6, 80, 6), (5, 100, 7), (8, 100, 4), (3, 40, 6), (10, 125, 5), (7.5, 150, 8), (9, 90, 5)]:
        ke = round((d1 / p0) * 100 + g, 2)
        pool.append(numeric_q(
            f"NUM-FM-GOR-{d1}-{p0}-{g}",
            "cost_of_capital_and_capital_structure",
            f"A share trades at $P_0 = ₹{p0}$, expected next-year dividend $D_1 = ₹{d1}$, and constant growth rate $g = {g}\\%$. Compute **Cost of Equity ($K_e$)** in % under Gordon's growth model.",
            ke,
            f"$K_e = \\frac{{D_1}}{{P_0}} + g = \\frac{{{d1}}}{{{p0}}} \\times 100 + {g}\\% = {ke}\\%$.",
            tolerance=0.05, unit="%",
        ))

    # 3. After-tax Kd & WACC
    for debt, pref, eq, kd_pre, tax, kp, ke in [
        (400, 100, 500, 10, 30, 11, 15),
        (300, 100, 600, 12, 25, 10, 16),
        (500, 0, 500, 8, 25, 0, 14),
        (200, 200, 600, 10, 40, 12, 15),
        (400, 200, 400, 10, 30, 10, 18),
        (600, 0, 400, 10, 20, 0, 16),
    ]:
        tot = debt + pref + eq
        kd_after = kd_pre * (1 - tax / 100.0)
        wacc = round((debt / tot) * kd_after + (pref / tot) * kp + (eq / tot) * ke, 2)
        pool.append(numeric_q(
            f"NUM-FM-WACC-{debt}-{eq}-{kd_pre}",
            "cost_of_capital_and_capital_structure",
            f"Capital structure: Debt = ₹{debt}L (pre-tax $K_d = {kd_pre}\\%$, tax = {tax}%), Preference = ₹{pref}L ($K_p = {kp}\\%$), Equity = ₹{eq}L ($K_e = {ke}\\%$). Compute **WACC** in %.",
            wacc,
            f"After-tax $K_d = {kd_pre}(1-{tax/100}) = {kd_after}\\%$. Weights ({debt/tot:.2f}, {pref/tot:.2f}, {eq/tot:.2f}) yield $WACC = {wacc}\\%$.",
            tolerance=0.05, unit="%",
        ))

    # 4. Working Capital Operating Cycle & CCC
    for rm, wip, fg, dcp, cpp in [
        (45, 15, 20, 30, 40), (30, 12, 18, 35, 25), (50, 20, 25, 45, 50),
        (40, 10, 15, 30, 35), (60, 18, 22, 40, 45), (35, 15, 25, 50, 40),
    ]:
        ccc = rm + wip + fg + dcp - cpp
        pool.append(numeric_q(
            f"NUM-FM-CCC-{rm}-{wip}-{cpp}",
            "working_capital_management",
            f"RMCP = {rm}d, WIPCP = {wip}d, FGCP = {fg}d, Debtors Collection = {dcp}d, Creditors Payment = {cpp}d. Compute the **Net Cash Conversion Cycle (days)**.",
            float(ccc),
            f"Gross Cycle = {rm}+{wip}+{fg}+{dcp} = {rm+wip+fg+dcp}d. Net CCC = {rm+wip+fg+dcp} - {cpp} = {ccc} days.",
            unit="days",
        ))

    # 5. DOL, DFL, DCL exact numericals
    for sales, vc, fc, interest in [
        (100000, 40000, 20000, 10000),
        (200000, 80000, 40000, 20000),
        (150000, 60000, 30000, 15000),
        (300000, 150000, 50000, 25000),
        (240000, 90000, 50000, 20000),
        (500000, 200000, 100000, 50000),
    ]:
        contrib = sales - vc
        ebit = contrib - fc
        ebt = ebit - interest
        dol = round(contrib / ebit, 2)
        dfl = round(ebit / ebt, 2)
        dcl = round(contrib / ebt, 2)
        pool.append(numeric_q(
            f"NUM-FM-DCL-{sales}-{fc}",
            "leverage",
            f"Sales = ₹{sales:,}, Variable Cost = ₹{vc:,}, Fixed Cost = ₹{fc:,}, Interest = ₹{interest:,}. Compute the **Degree of Combined Leverage (DCL)**.",
            dcl,
            f"Contribution = ₹{contrib:,}, EBIT = ₹{ebit:,}, EBT = ₹{ebt:,}. $DOL = {dol}, DFL = {dfl}, DCL = \\frac{{\\text{{Contribution}}}}{{\\text{{EBT}}}} = {dcl}$.",
            tolerance=0.02,
        ))

    # 6. Walter Dividend Model: P = (D + (r/ke)*(E - D)) / ke
    for eps, dps, r_pct, ke_pct in [(10, 4, 15, 10), (20, 8, 12, 10), (15, 15, 8, 12), (10, 0, 20, 10), (12, 6, 10, 10), (25, 10, 16, 10)]:
        r_d, ke_d = r_pct / 100.0, ke_pct / 100.0
        price = round((dps + (r_d / ke_d) * (eps - dps)) / ke_d, 2)
        pool.append(numeric_q(
            f"NUM-FM-WAL-{eps}-{dps}-{r_pct}",
            "dividend_policy",
            f"Under **Walter's Dividend Model**, EPS $E = ₹{eps}$, Dividend $D = ₹{dps}$, ROI $r = {r_pct}\\%$, and Cost of Capital $K_e = {ke_pct}\\%$. Calculate the theoretical **Market Price per Share ($P$)** in ₹.",
            price,
            f"$P = \\frac{{D + \\frac{{r}}{{K_e}}(E - D)}}{{K_e}} = \\frac{{{dps} + ({r_pct}/{ke_pct})({eps} - {dps})}}{{{ke_d}}} = ₹{price}$.",
            tolerance=0.5, unit="₹",
        ))

    # 7. Baumol Cash Model: C* = sqrt(2 * A * F / k)
    for annual_cash, tx_cost, rate_pct in [(1000000, 50, 10), (2000000, 100, 8), (500000, 40, 10), (3600000, 125, 10)]:
        opt_c = round(math.sqrt(2 * annual_cash * tx_cost / (rate_pct / 100.0)), 2)
        pool.append(numeric_q(
            f"NUM-FM-BAU-{annual_cash}-{tx_cost}",
            "working_capital_management",
            f"Under **Baumol's EOQ Cash Model**, annual cash need = ₹{annual_cash:,}, fixed conversion cost per transaction = ₹{tx_cost}, and marketable-securities yield = {rate_pct}% p.a. Compute the **Optimal Cash Lot Size ($C^*$)** in ₹.",
            opt_c,
            f"$C^* = \\sqrt{{\\frac{{2 \\times {annual_cash} \\times {tx_cost}}}{{{rate_pct/100}}}}} = ₹{opt_c:,.2f}$.",
            tolerance=1.0, unit="₹",
        ))

    # 8. NPV numericals (uniform annuity)
    for outlay, cf, pva in [(100000, 45000, 2.4868), (200000, 70000, 3.1699), (150000, 50000, 3.7908), (500000, 160000, 3.6048)]:
        npv = round(cf * pva - outlay, 2)
        pool.append(numeric_q(
            f"NUM-FM-NPV-{outlay}-{cf}",
            "capital_budgeting",
            f"A project costs ₹{outlay:,} upfront and yields uniform annual cash inflows of ₹{cf:,}. If the annuity discount factor ($PVIFA$) is {pva}, compute the **Net Present Value (NPV)** in ₹.",
            npv,
            f"$PV = {cf:,} \\times {pva} = ₹{cf*pva:,.2f}$. $NPV = {cf*pva:,.2f} - {outlay:,} = ₹{npv:,.2f}$.",
            tolerance=1.0, unit="₹",
        ))

    fm_concepts = [
        ("cost_of_capital_and_capital_structure", "Under **Modigliani-Miller (MM) Proposition I WITH Corporate Taxes**, how does firm value $V_L$ relate to unlevered value $V_U$?", "$V_L = V_U + (T_c \\times D)$, implying 100% debt maximizes tax shields in the absence of distress costs", ["$V_L = V_U$ regardless of leverage", "$V_L = V_U - (T_c \\times D)$", "$K_e$ decreases linearly as debt increases"], "MM with taxes shows interest tax shields add $T_c D$ to levered firm value."),
        ("capital_budgeting", "When evaluating **mutually exclusive projects** of unequal scale or cash-flow timing, why can IRR conflict with NPV — and which rule prevails?", "IRR assumes reinvestment at IRR itself; NPV assumes reinvestment at WACC and directly measures shareholder wealth, so NPV prevails", ["IRR always prevails over NPV", "Payback period overrides both NPV and IRR", "Accounting Rate of Return resolves all scale conflicts"], "NPV assumes realistic reinvestment at the firm's opportunity cost (WACC) and maximizes absolute wealth."),
        ("dividend_policy", "According to **Walter's Model**, for a **Growth Firm** ($r > K_e$), what payout ratio maximizes share price?", "0% payout (100% earnings retention)", ["100% payout (0% retention)", "50% payout invariant to ROI", "Borrowing debt solely to pay higher dividends"], "When $r > K_e$, the firm earns more internally than shareholders can outside, so retaining 100% maximizes value."),
        ("cost_of_capital_and_capital_structure", "Myers & Majluf's **Pecking Order Theory** ranks corporate financing sources from most preferred to least preferred as:", "Internal Retained Earnings -> Debt -> External Equity", ["External Equity -> Debt -> Internal Retained Earnings", "Preference Shares -> External Equity -> Retained Earnings", "Venture Equity -> Bank Overdraft -> Retained Earnings"], "Due to asymmetric information and issue costs, firms prefer internal cash first, safe debt second, and external equity last."),
    ]
    for i, (t, s, a, d, e) in enumerate(fm_concepts):
        pool.append(mcq_single(f"TMP-FM-{i}", t, s, a, d, e))

    fm_scenarios = [
        ("capital_budgeting", "Sunk Cost Exclusion", "Excluding ₹50 Lakhs spent last year on a market feasibility study from Project X's incremental NPV cash flows", "Correctly exclude as Sunk Cost", "Include as Year-0 outlay", "Add to Working Capital", "Deduct from Terminal Salvage"),
        ("capital_budgeting", "Erosion / Cannibalisation", "Accounting for lost sales of an existing car model when evaluating a new SUV launch", "Include as negative incremental cash flow (Cannibalisation)", "Ignore as external sunk cost", "Add as positive synergy", "Capitalise as goodwill"),
        ("working_capital_management", "Aggressive Working Capital Policy", "Financing permanent working capital needs using short-term rolling commercial paper to cut interest cost at higher rollover risk", "Aggressive Financing Policy", "Conservative Financing Policy", "Matching / Hedging Policy", "Zero-Leverage Policy"),
        ("working_capital_management", "Miller-Orr Upper/Lower Limits", "Allowing cash balances to fluctuate randomly between lower limit $L$ and upper limit $H$, snapping back to return point $Z$", "Miller-Orr Cash Model", "Baumol Deterministic Model", "Walter Dividend Model", "Gordon Growth Model"),
        ("leverage", "Financial Break-Even Point", "The exact level of EBIT where Earnings Per Share (EPS) equals zero (EBIT = Interest + Pref Dividend / (1-t))", "Financial Break-Even Point", "Operating Break-Even Point", "Margin of Safety", "CAPM Market Line"),
        ("dividend_policy", "Clientele Effect", "Retirees gravitating toward high-dividend utility stocks while growth investors prefer zero-dividend tech stocks", "Clientele Effect", "Bird-in-the-Hand Fallacy", "Residual Dividend Trap", "Arbitrage Proof"),
    ]
    ctxs = [
        "at a NSE-listed manufacturing conglomerate", "for an infrastructure EPC company", "at a capital-intensive telecom firm",
        "in a fast-growing pharmaceutical exporter", "at a commercial real-estate REIT", "for an automotive component OEM",
        "in a consumer durables company", "at a renewable energy IPP", "for a specialty chemicals firm",
        "in an IT services exporter", "at a logistics fleet operator", "for a retail supermarket chain",
        "in a steel & metals producer", "at a hospital network", "for an FMCG leader",
        "in a fintech NBFC", "at an aviation carrier", "for a textile & apparel group",
        "in a cement manufacturing unit", "at a packaging solutions company",
    ]
    c_idx = 0
    while len(pool) < 400:
        for topic_code, label, desc, ans, d1, d2, d3 in fm_scenarios:
            if len(pool) >= 400:
                break
            ctx = ctxs[c_idx % len(ctxs)]
            c_idx += 1
            stem = f"Finance Case #{c_idx:03d} ({label}): Evaluated {ctx} — {desc[0].lower() + desc[1:]}. Which corporate finance rule applies?"
            pool.append(mcq_single(f"SC-FM-{c_idx}", topic_code, stem, ans, [d1, d2, d3], f"In Financial Management, {desc[0].lower() + desc[1:]} reflects **{ans}**."))

    return build_20_sets_for_subject("BBA-FM", "financial_management", specs, pool[:400])


def _human_resource_management_sets() -> list[dict[str, Any]]:
    specs = [
        ("Strategic HRM & HR Planning", "HRP forecasting, Markov analysis & replacement charts", "hr_planning_recruitment_and_selection"),
        ("Job Analysis, Description & Specification", "KSAOs, position analysis & job design", "hr_planning_recruitment_and_selection"),
        ("Recruitment Sources & Selection Validity", "Yield pyramids, predictive validity & interviews", "hr_planning_recruitment_and_selection"),
        ("Training Needs Analysis (TNA)", "Organisational, task & person analysis", "training_and_development"),
        ("Training Methods & Kirkpatrick Evaluation", "Reaction, learning, behaviour & ROI results", "training_and_development"),
        ("Management Development & Career Planning", "Assessment centres, coaching & career anchors", "training_and_development"),
        ("Performance Appraisal Methods & Errors", "BARS, MBO, 360-degree & forced distribution", "performance_appraisal"),
        ("Performance Management & Feedback Loops", "Continuous check-ins, PIP & appraisal bias", "performance_appraisal"),
        ("Job Evaluation & Compensation Architecture", "Point-factor, Hay method & pay grades", "compensation_and_benefits"),
        ("Incentive Plans, ESOPs & Executive Pay", "Halsey, Rowan, Taylor & variable pay", "compensation_and_benefits"),
        ("Benefits, Perquisites & Statutory Welfare", "Cafeteria plans, gratuity & social security", "compensation_and_benefits"),
        ("Industrial Relations & Trade Unionism", "Dunlop system, collective bargaining & strikes", "industrial_relations_basics"),
        ("Worker Participation & Grievance Redressal", "Works committees, joint councils & arbitration", "industrial_relations_basics"),
        ("Employee Engagement & Retention Drivers", "Gallup Q12, burnout & psychological contract", "employee_engagement_and_hr_analytics"),
        ("HR Metrics: Attrition, Cost-per-Hire & ROI", "Turnover rates, absenteeism & yield ratios", "employee_engagement_and_hr_analytics"),
        ("Predictive HR Analytics & Workforce Dashboards", "Flight-risk scoring & quality-of-hire", "employee_engagement_and_hr_analytics"),
        ("Diversity, Equity, Inclusion & Ethics in HR", "Glass ceiling, blind hiring & fair pay", "hr_planning_recruitment_and_selection"),
        ("International HRM & Expatriate Management", "Ethnocentric, polycentric & culture shock", "hr_planning_recruitment_and_selection"),
        ("HR Audit & Balanced Scorecard for HR", "Compliance audit & human capital ROI", "employee_engagement_and_hr_analytics"),
        ("Comprehensive HRM Synthesis Mock", "Hard numerical & strategic HR cases", "hr_planning_recruitment_and_selection"),
    ]

    pool: list[dict[str, Any]] = []

    # 1. Exact HR Metrics Numericals: Attrition Rate, Absenteeism, Training ROI, Halsey/Rowan Wages
    for avg_hc, separations in [(200, 30), (500, 60), (400, 48), (250, 35), (800, 96), (300, 45), (1000, 120), (600, 54)]:
        attr = round((separations / avg_hc) * 100, 2)
        pool.append(numeric_q(
            f"NUM-HR-ATT-{avg_hc}-{separations}",
            "employee_engagement_and_hr_analytics",
            f"A division had an average headcount of {avg_hc} employees during the year and recorded {separations} employee separations. Compute the **Annual Attrition (Turnover) Rate (%)**.",
            attr,
            f"Attrition Rate $= \\frac{{{separations}}}{{{avg_hc}}} \\times 100 = {attr}\\%$.",
            tolerance=0.05, unit="%",
        ))

    # Training ROI = ((Net Benefits - Training Cost) / Training Cost) * 100
    for benefit, cost in [(300000, 100000), (450000, 150000), (260000, 100000), (540000, 180000), (700000, 200000), (420000, 120000)]:
        roi = round(((benefit - cost) / cost) * 100, 2)
        pool.append(numeric_q(
            f"NUM-HR-ROI-{benefit}-{cost}",
            "training_and_development",
            f"A sales training programme cost ₹{cost:,} and generated measurable incremental net margin benefits of ₹{benefit:,}. Compute the **Kirkpatrick Level-4 Training ROI (%)**.",
            roi,
            f"Training ROI $= \\frac{{{benefit:,} - {cost:,}}}{{{cost:,}}} \\times 100 = {roi}\\%$.",
            tolerance=0.1, unit="%",
        ))

    # Rowan Plan vs Halsey 50% Plan numericals: T_std, T_taken, R_hr
    for std_t, taken_t, rate in [(10, 8, 100), (12, 8, 150), (8, 6, 200), (10, 6, 120), (16, 12, 100), (15, 10, 180)]:
        saved = std_t - taken_t
        halsey = round(taken_t * rate + 0.5 * saved * rate, 2)
        rowan = round(taken_t * rate + (saved / std_t) * taken_t * rate, 2)
        pool.append(numeric_q(
            f"NUM-HR-ROW-{std_t}-{taken_t}-{rate}",
            "compensation_and_benefits",
            f"Standard time for a job is {std_t} hours at ₹{rate}/hour. A worker completes it in {taken_t} hours. Under the **Rowan Premium Plan**, what are the worker's total earnings (₹)?",
            rowan,
            f"Time saved = {saved}h. Rowan Wage $= ({taken_t} \\times {rate}) + \\frac{{{saved}}}{{{std_t}}} \\times ({taken_t} \\times {rate}) = ₹{rowan:,.2f}$.",
            tolerance=0.5, unit="₹",
        ))
        pool.append(numeric_q(
            f"NUM-HR-HAL-{std_t}-{taken_t}-{rate}",
            "compensation_and_benefits",
            f"Standard time is {std_t} hours at ₹{rate}/hour; a worker finishes in {taken_t} hours. Under the **Halsey 50-50 Plan**, compute total earnings (₹).",
            halsey,
            f"Halsey Wage $= ({taken_t} \\times {rate}) + 0.50({saved} \\times {rate}) = ₹{halsey:,.2f}$.",
            tolerance=0.5, unit="₹",
        ))

    hr_concepts = [
        ("training_and_development", "In Donald Kirkpatrick's Four-Level Training Evaluation Model, Level 3 (**Behaviour**) specifically measures:", "Whether trainees actually apply newly learned skills back on the job several weeks after training", ["Immediate post-workshop smiley-sheet satisfaction", "Multiple-choice exam score at the end of Day 2", "Financial ROI on quarterly company profit"], "Level 1 = Reaction; Level 2 = Learning; Level 3 = On-the-job Behaviour transfer; Level 4 = Business Results."),
        ("performance_appraisal", "How does **BARS (Behaviorally Anchored Rating Scales)** improve over simple graphic rating scales?", "It anchors each numeric point with concrete, observable critical-incident job behaviours, reducing rater subjectivity", ["It forces exactly 10% of staff to be fired annually", "It evaluates only subjective personality traits", "It omits job analysis completely"], "BARS pairs numeric scales with specific job-behaviour anchors derived from critical incidents."),
        ("compensation_and_benefits", "In **Broadbanding** compensation design, an organisation:", "Collapses dozens of narrow salary grades into a few wide pay bands to encourage lateral skill growth and flexibility", ["Eliminates all performance bonuses permanently", "Freezes salaries at minimum statutory floor", "Pays identical base pay regardless of role"], "Broadbanding widens salary ranges and reduces rigid grade hierarchies, supporting flatter organisations and cross-functional mobility."),
        ("hr_planning_recruitment_and_selection", "When validating a psychometric selection test by administering it to **new applicants**, hiring them without using the test scores, and correlating test scores with job performance 6 months later, the HR team is establishing:", "Predictive Criterion Validity", ["Concurrent Validity", "Content Validity only", "Face Validity"], "Predictive validity collects test scores first and correlates them with future job performance; Concurrent tests existing employees."),
        ("industrial_relations_basics", "In John Dunlop's Industrial Relations System, which three actors interact within a web of rules shaped by technology, markets, and power?", "Managers/Employers, Workers/Unions, and Government/State agencies", ["Customers, Suppliers, and Shareholders", "Auditors, Judges, and Banks", "Marketing, Finance, and Operations"], "Dunlop's classic IR framework models Employers, Workers/Unions, and Government operating under environmental contexts to set workplace rules."),
    ]
    for i, (t, s, a, d, e) in enumerate(hr_concepts):
        pool.append(mcq_single(f"TMP-HR-{i}", t, s, a, d, e))

    hr_multi = [
        ("hr_planning_recruitment_and_selection", "Which forecasting methods are **Quantitative (Statistical)** HRP demand forecasting techniques?", ["Trend Projection and Regression Analysis", "Ratio-Trend Analysis"], ["Managerial Judgment and Delphi Opinion", "Nominal Group Technique alone"], "Trend projection, regression, and ratio analysis are quantitative; Delphi, NGT, and managerial judgment are qualitative."),
        ("compensation_and_benefits", "In **Hay Guide Chart Job Evaluation**, which universal compensable factors determine a job's relative worth?", ["Know-How and Problem-Solving", "Accountability"], ["Seniority Tenure Alone", "Candidate's marital status"], "The Hay Method evaluates Know-How, Problem-Solving, and Accountability."),
    ]
    for i, (t, s, ok, bad, e) in enumerate(hr_multi):
        pool.append(mcq_multi(f"MUL-HR-{i}", t, s, ok, bad, e))

    hr_scenarios = [
        ("hr_planning_recruitment_and_selection", "Markov Transition Matrix", "Tracking historical probabilities of employees staying, getting promoted, transferring, or exiting across grades next year", "Markov Analysis (Internal Supply)", "Trend Ratio Demand", "Delphi Forecasting", "In-Basket Simulation"),
        ("hr_planning_recruitment_and_selection", "Recruiting Yield Pyramid", "Calculating that 1,200 leads -> 200 interviews -> 100 offers -> 50 actual hires are needed to meet campus hiring goals", "Recruiting Yield Pyramid", "Succession Chart", "Job Specification", "Banding Curve"),
        ("training_and_development", "Vestibule Training", "Training machine operators on exact replica equipment in a separate off-line bay away from live production hazards", "Vestibule (Simulation) Training", "Apprenticeship", "Job Rotation", "Sensitivity T-Group"),
        ("performance_appraisal", "Forced Distribution (Bell Curve)", "Requiring managers to place fixed quotas (e.g. 20% top, 70% middle, 10% bottom) to curb leniency bias", "Forced Distribution Method", "Paired Comparison", "Checklist Method", "Narrative Essay"),
        ("performance_appraisal", "Recency Error", "A supervisor rating an employee's entire year based solely on one great presentation given two weeks before appraisal", "Recency Bias", "Central Tendency", "Leniency Bias", "Similar-to-Me Bias"),
        ("compensation_and_benefits", "ESOP (Employee Stock Ownership Plan)", "Granting employees stock options vesting over 4 years to align long-term wealth creation with retention", "Employee Stock Ownership / Equity Incentive", "Piece-Rate Wage", "Statutory Bonus", "Severance Pay"),
        ("industrial_relations_basics", "Wildcat Strike", "An unannounced work stoppage initiated by a shop-floor group without formal union leadership authorization", "Wildcat Strike", "Lockout", "Slow-down Legal", "Picketing"),
        ("employee_engagement_and_hr_analytics", "Quality of Hire", "Composite metric combining 1-year retention, manager performance rating, and ramp-up time of new recruits", "Quality of Hire", "Cost-per-Hire", "Time-to-Fill", "Absenteeism Index"),
    ]
    ctxs = [
        "in a fast-growing IT services MNC", "at an automotive manufacturing plant", "within a pan-India retail bank",
        "at a consumer-tech unicorn", "in an e-commerce fulfilment network", "at a pharmaceutical R&D unit",
        "within a BPO operations hub", "at a multi-specialty hospital", "in a hospitality hotel chain",
        "at a steel & heavy engineering PSU", "within a consulting practice", "at an FMCG sales organisation",
        "in a telecom network company", "at a logistics & supply-chain firm", "within a semiconductor design lab",
        "at an insurance company", "in an aerospace supplier", "at a fintech lending startup",
        "within a media conglomerate", "at an edtech company",
    ]
    c_idx = 0
    while len(pool) < 400:
        for topic_code, label, desc, ans, d1, d2, d3 in hr_scenarios:
            if len(pool) >= 400:
                break
            ctx = ctxs[c_idx % len(ctxs)]
            c_idx += 1
            stem = f"HRM Case #{c_idx:03d} ({label}): Applied {ctx} — {desc[0].lower() + desc[1:]}. Which HR practice or metric is illustrated?"
            pool.append(mcq_single(f"SC-HR-{c_idx}", topic_code, stem, ans, [d1, d2, d3], f"In Human Resource Management, this describes **{ans}**."))

    return build_20_sets_for_subject("BBA-HRM", "human_resource_management", specs, pool[:400])


def _operations_management_sets() -> list[dict[str, Any]]:
    specs = [
        ("Facility Location & Factor Rating Models", "Centre-of-gravity, break-even & Weber weights", "plant_location_and_layout"),
        ("Plant Layout: Process, Product & Cellular", "Line balancing, cycle time & assembly efficiency", "plant_location_and_layout"),
        ("Basic EOQ & Reorder Point (ROP)", "Ordering vs holding cost & lead-time safety stock", "inventory_control_and_eoq"),
        ("Quantity Discounts & EPQ Production Model", "Price breaks & finite replenishment rate", "inventory_control_and_eoq"),
        ("Selective Inventory: ABC, VED & FSN", "Pareto 80/20 value vs criticality matrices", "inventory_control_and_eoq"),
        ("TQM Foundations: Deming, Juran & Crosby", "PDCA, Cost of Quality (PAF) & 14 Points", "quality_tqm_six_sigma_iso"),
        ("Statistical Process Control (Control Charts)", "X-bar, R, p-chart, c-chart & assignable causes", "quality_tqm_six_sigma_iso"),
        ("Six Sigma (DMAIC) & Process Capability", "Cp, Cpk, 3.4 DPMO & 1.5-sigma shift", "quality_tqm_six_sigma_iso"),
        ("ISO 9001, QFD & Taguchi Quality Loss", "House of Quality & quadratic loss function", "quality_tqm_six_sigma_iso"),
        ("CPM: Critical Path, Floats & Crashing", "ES, EF, LS, LF, Total/Free float & crash slope", "scheduling_and_pertcpm"),
        ("PERT: Probabilistic Times & Variance", "Expected time (te), path variance & z-score", "scheduling_and_pertcpm"),
        ("Aggregate Planning & Capacity Management", "Chase vs level strategy & Little's Law", "scheduling_and_pertcpm"),
        ("Job Shop Scheduling & Sequencing Rules", "SPT, EDD, Johnson's 2-machine rule", "scheduling_and_pertcpm"),
        ("Productivity & Work Study", "Multi-factor productivity, standard time & allowance", "productivity_and_lean"),
        ("Lean Manufacturing & Toyota Production System", "7 Wastes (Muda), JIT, Kanban & Heijunka", "productivity_and_lean"),
        ("Kaizen, 5S, SMED & Poka-Yoke", "Setup reduction, mistake-proofing & TPM/OEE", "productivity_and_lean"),
        ("Supply Chain Coordination & Bullwhip Effect", "SCOR model, VMI & lead-time reduction", "supply_chain_basics"),
        ("Make-or-Buy & Outsourcing Decisions", "Core competency & vendor scorecards", "supply_chain_basics"),
        ("Service Operations & Queuing Theory", "M/M/1 arrival vs service rate & utilisation", "productivity_and_lean"),
        ("Comprehensive Operations Management Mock", "Hard quantitative & Lean/Six-Sigma synthesis", "inventory_control_and_eoq"),
    ]

    pool: list[dict[str, Any]] = []

    # 1. EOQ numericals: sqrt(2DS/H)
    for d, s, h in [
        (10000, 50, 4), (20000, 100, 4), (18000, 80, 2), (25000, 50, 2.5),
        (50000, 100, 10), (12000, 75, 2), (32000, 100, 8), (40000, 200, 4),
        (8000, 40, 1.6), (14400, 50, 4),
    ]:
        eoq = round(math.sqrt(2 * d * s / h), 2)
        pool.append(numeric_q(
            f"NUM-OP-EOQ-{d}-{s}",
            "inventory_control_and_eoq",
            f"Annual demand $D = {d:,}$ units, ordering cost $S = ₹{s}$/order, holding cost $H = ₹{h}$/unit/year. Compute the **Economic Order Quantity (EOQ)** in units.",
            eoq,
            f"$EOQ = \\sqrt{{\\frac{{2DS}}{{H}}}} = \\sqrt{{\\frac{{2 \\times {d} \\times {s}}}{{{h}}}}} = {eoq}$ units.",
            tolerance=0.5, unit="units",
        ))

    # 2. PERT Expected Time & Variance
    for to, tm, tp in [
        (2, 5, 14), (4, 6, 14), (3, 6, 9), (5, 8, 17), (1, 4, 7),
        (6, 9, 18), (4, 7, 10), (3, 9, 15), (2, 8, 20), (5, 11, 23),
    ]:
        te = round((to + 4 * tm + tp) / 6.0, 2)
        var = round(((tp - to) / 6.0) ** 2, 2)
        pool.append(numeric_q(
            f"NUM-OP-PERT-TE-{to}-{tm}-{tp}",
            "scheduling_and_pertcpm",
            f"A PERT activity has Optimistic time $t_o = {to}$w, Most Likely $t_m = {tm}$w, and Pessimistic $t_p = {tp}$w. Compute its **Expected Time ($t_e$)** in weeks.",
            te,
            f"$t_e = \\frac{{t_o + 4t_m + t_p}}{{6}} = \\frac{{{to} + 4({tm}) + {tp}}}{{6}} = {te}$ weeks.",
            tolerance=0.05, unit="weeks",
        ))
        pool.append(numeric_q(
            f"NUM-OP-PERT-VAR-{to}-{tp}",
            "scheduling_and_pertcpm",
            f"Given Optimistic time $t_o = {to}$ days and Pessimistic time $t_p = {tp}$ days in a PERT network, compute the activity's **Variance ($\\sigma^2$)**.",
            var,
            f"$\\sigma^2 = \\left(\\frac{{t_p - t_o}}{{6}}\\right)^2 = \\left(\\frac{{{tp} - {to}}}{{6}}\\right)^2 = {var}$.",
            tolerance=0.05,
        ))

    # 3. Process Capability Cpk = min((USL - mu)/(3*sigma), (mu - LSL)/(3*sigma))
    for lsl, usl, mu, sig in [
        (10.0, 10.6, 10.3, 0.05), (10.0, 10.6, 10.45, 0.075), (20.0, 21.2, 20.6, 0.10),
        (50.0, 52.4, 51.6, 0.20), (100.0, 103.0, 101.0, 0.25), (12.0, 13.2, 12.6, 0.10),
    ]:
        cpk = round(min((usl - mu) / (3 * sig), (mu - lsl) / (3 * sig)), 2)
        pool.append(numeric_q(
            f"NUM-OP-CPK-{lsl}-{mu}-{sig}",
            "quality_tqm_six_sigma_iso",
            f"A process has limits $[LSL={lsl}, USL={usl}]$, actual mean $\\mu = {mu}$, and standard deviation $\\sigma = {sig}$. Compute the **Process Capability Index ($C_{{pk}}$)**.",
            cpk,
            f"$C_{{pk}} = \\min\\left(\\frac{{{usl}-{mu}}}{{3({sig})}}, \\frac{{{mu}-{lsl}}}{{3({sig})}}\\right) = {cpk}$.",
            tolerance=0.03,
        ))

    # 4. OEE = Availability * Performance * Quality (%)
    for av, perf, qual in [(90, 95, 98), (85, 90, 96), (92, 88, 95), (80, 90, 90), (95, 90, 98), (88, 92, 95)]:
        oee = round((av / 100.0) * (perf / 100.0) * (qual / 100.0) * 100, 2)
        pool.append(numeric_q(
            f"NUM-OP-OEE-{av}-{perf}-{qual}",
            "productivity_and_lean",
            f"A CNC line runs with Availability = {av}%, Performance Efficiency = {perf}%, and Quality Rate = {qual}%. Compute **Overall Equipment Effectiveness (OEE %)**.",
            oee,
            f"$OEE = {av/100} \\times {perf/100} \\times {qual/100} = {oee}\\%$.",
            tolerance=0.05, unit="%",
        ))

    # 5. Little's Law: L = lambda * W
    for lam, w_hrs in [(20, 3), (45, 2), (12, 4.5), (30, 2.5), (60, 1.5), (15, 6)]:
        wip = round(lam * w_hrs, 2)
        pool.append(numeric_q(
            f"NUM-OP-LIT-{lam}-{w_hrs}",
            "productivity_and_lean",
            f"By **Little's Law**, orders arrive at throughput rate $\\lambda = {lam}$ orders/hour and spend an average flow time $W = {w_hrs}$ hours in the system. How many **Work-in-Process (WIP)** orders sit in the system on average?",
            wip,
            f"$L = \\lambda \\times W = {lam} \\times {w_hrs} = {wip}$ orders.",
            tolerance=0.05, unit="orders",
        ))

    op_concepts = [
        ("quality_tqm_six_sigma_iso", "Under Philip Crosby's **Cost of Quality (PAF)** classification, which pair belongs strictly to **Internal Failure Costs** rather than Appraisal or External Failure?", "Scrap, rework, and re-inspection prior to shipment", ["Warranty claims and product recalls after sale", "Incoming supplier lab audits", "Preventive operator training and quality planning"], "Internal failures (scrap, rework) occur before shipping; External failures (recalls, warranty) happen after delivery; Appraisal = inspection; Prevention = training/design."),
        ("productivity_and_lean", "In Lean Manufacturing (TPS), what is **SMED (Single-Minute Exchange of Die)** designed to achieve?", "Drastically cutting machine changeover/setup times (< 10 minutes) to enable small-lot mixed production", ["Increasing batch sizes to 6 months of stock", "Eliminating preventive maintenance completely", "Replacing Kanban cards with annual forecasts"], "Shigeo Shingo's SMED converts internal setup steps to external steps so changeovers drop below 10 minutes."),
        ("scheduling_and_pertcpm", "In **Johnson's Rule** for sequencing $n$ jobs through 2 machines (M1 -> M2), if the smallest processing time occurs on Machine 2 (M2), you place that job:", "As late as possible (at the back of the sequence)", ["As early as possible (at the front of the sequence)", "Strictly in the exact middle", "Discard it from scheduling"], "Johnson's Rule places shortest-M1 jobs at the front and shortest-M2 jobs at the end of the sequence."),
        ("plant_location_and_layout", "Which layout type is BEST suited for high-variety, low-volume custom job shops (e.g. multi-specialty hospitals or machine tool shops)?", "Process (Functional) Layout", ["Product (Assembly-Line) Layout", "Continuous Flow Refinery Layout", "Fixed-Position Shipyard Layout only"], "Process layouts group similar equipment/skills together to handle diverse routings cleanly."),
    ]
    for i, (t, s, a, d, e) in enumerate(op_concepts):
        pool.append(mcq_single(f"TMP-OP-{i}", t, s, a, d, e))

    op_scenarios = [
        ("productivity_and_lean", "Poka-Yoke (Mistake Proofing)", "Designing a USB-C connector or jig fixture so an operator physically cannot insert a part backwards", "Poka-Yoke", "Heijunka", "Andon", "Gemba"),
        ("productivity_and_lean", "Heijunka (Production Levelling)", "Smoothing daily production volume and model mix rather than running erratic giant monthly batches", "Heijunka", "Muda", "Batch-and-Queue", "EOQ Expansion"),
        ("quality_tqm_six_sigma_iso", "Ishikawa Fishbone Diagram", "Organising root-cause brainstorming across 6Ms (Man, Machine, Material, Method, Measurement, Mother Nature)", "Cause-and-Effect (Ishikawa) Diagram", "Pareto Chart", "Control p-Chart", "Scatter Plot"),
        ("inventory_control_and_eoq", "VED Classification", "Classifying spare parts by operational criticality (Vital, Essential, Desirable) rather than annual rupee spend", "VED Analysis", "ABC Analysis", "FSN Analysis", "HML Analysis"),
        ("scheduling_and_pertcpm", "Crashing Critical Path", "Compressing only critical-path activities with the lowest cost-per-day slope to shorten total project duration", "CPM Time-Cost Crashing", "Resource Levelling Delay", "PERT Optimistic Guess", "Gantt Ignoring Slack"),
        ("supply_chain_basics", "Postponement Strategy", "Shipping standardized unlabelled base laptops to regional hubs and customizing keyboards/power cords after final orders arrive", "Delayed Differentiation (Postponement)", "Forward Buying", "Speculative Batching", "Vertical Integration"),
    ]
    ctxs = [
        "in an automotive EV assembly plant", "at a pharmaceutical sterile packaging line", "inside an e-commerce sortation centre",
        "at a consumer-electronics EMS factory", "in a commercial aircraft maintenance hangar", "at a precision CNC machining shop",
        "inside a food-processing bottling plant", "at a hospital diagnostics lab", "in a steel rolling mill",
        "at a textile dyeing and weaving unit", "inside a semiconductor assembly cleanroom", "at a solar panel module plant",
        "in a fast-fashion apparel hub", "at a home-appliance factory", "inside a medical-device plant",
        "at a specialty chemicals reactor", "in a cold-chain logistics hub", "at a shipbuilding yard",
        "inside a battery-pack gigafactory", "at a furniture manufacturing facility",
    ]
    c_idx = 0
    while len(pool) < 400:
        for topic_code, label, desc, ans, d1, d2, d3 in op_scenarios:
            if len(pool) >= 400:
                break
            ctx = ctxs[c_idx % len(ctxs)]
            c_idx += 1
            stem = f"Operations Case #{c_idx:03d} ({label}): Implemented {ctx} — {desc[0].lower() + desc[1:]}. Which POM concept applies?"
            pool.append(mcq_single(f"SC-OP-{c_idx}", topic_code, stem, ans, [d1, d2, d3], f"In Operations Management, this illustrates **{ans}**."))

    return build_20_sets_for_subject("BBA-POM", "operations_management", specs, pool[:400])


def _business_law_ethics_sets() -> list[dict[str, Any]]:
    specs = [
        ("Indian Contract Act: Offer, Acceptance & Revocation", "Section 2-9, postal rule & invitations to offer", "indian_contract_act_1872"),
        ("Consideration, Capacity & Privity Exceptions", "Sec 2(d), 10, 11, 25 & Mohori Bibee", "indian_contract_act_1872"),
        ("Free Consent: Coercion, Undue Influence & Fraud", "Sec 14-19, misrepresentation & mistake", "indian_contract_act_1872"),
        ("Void Agreements, Contingent & Quasi Contracts", "Sec 23-36, 68-72 & wagering vs insurance", "indian_contract_act_1872"),
        ("Discharge of Contract & Breach Remedies", "Novation, frustration Sec 56 & Hadley v Baxendale", "indian_contract_act_1872"),
        ("Indemnity, Guarantee, Bailment & Agency", "Sec 124-238, surety rights & sub-agent", "indian_contract_act_1872"),
        ("Sale of Goods Act: Sale vs Agreement to Sell", "Sec 4-10, risk & unascertained goods", "sale_of_goods_act_1930"),
        ("Conditions, Warranties & Caveat Emptor", "Sec 12-17, implied conditions & exceptions", "sale_of_goods_act_1930"),
        ("Transfer of Property & Nemo Dat Quod Non Habet", "Sec 18-30 & mercantile agent exceptions", "sale_of_goods_act_1930"),
        ("Unpaid Seller: Lien, Stoppage in Transit & Resale", "Sec 45-54 rights against goods & buyer", "sale_of_goods_act_1930"),
        ("Companies Act 2013: Corporate Personality & Veil", "Salomon, lifting veil & OPC/Section 8", "companies_act_2013_basics"),
        ("MoA, AoA, Ultra Vires & Indoor Management", "Ashbury Railway & Royal British Bank v Turquand", "companies_act_2013_basics"),
        ("Share Capital, Directors, Meetings & Quorum", "AGM, Board duties Sec 166 & resolutions", "companies_act_2013_basics"),
        ("Consumer Protection Act 2019 & CCPA", "Product liability, e-commerce & pecuniary limits", "consumer_protection_act_2019"),
        ("Consumer Disputes Redressal Commissions", "District, State & National appeal timelines", "consumer_protection_act_2019"),
        ("Negotiable Instruments Act: Notes, Bills & Cheques", "Sec 4-6, endorsement & crossing", "negotiable_instruments_act_1881"),
        ("Holder in Due Course & Cheque Dishonour (Sec 138)", "Sec 9, 138-142 statutory notice & penalties", "negotiable_instruments_act_1881"),
        ("Corporate Governance, CSR (Sec 135) & ESG", "2% CSR thresholds & independent directors", "business_ethics_and_csr"),
        ("Ethical Frameworks & Whistle-Blower Protection", "Utilitarianism, deontology & insider trading", "business_ethics_and_csr"),
        ("Comprehensive Business Law & Ethics Mock", "Hard statutory & case-law synthesis", "indian_contract_act_1872"),
    ]

    pool: list[dict[str, Any]] = []

    law_concepts = [
        ("indian_contract_act_1872", "Under Section 11 of the Indian Contract Act, 1872 and *Mohori Bibee v. Dharmodas Ghose*, an agreement entered into by a minor is:", "Void ab initio (completely void from the very beginning and incapable of ratification upon majority)", ["Voidable at the option of the adult counterparty", "Valid once the minor turns 18 and ratifies it", "Enforceable for luxury purchases unconditionally"], "The Privy Council in Mohori Bibee (1903) established that a minor's agreement is void ab initio; only necessaries supplied (Sec 68) are recoverable from the minor's estate."),
        ("indian_contract_act_1872", "Under Section 4 of the Indian Contract Act, 1872, communication of an **Acceptance** is complete as against the **Proposer (Offeror)** when:", "It is put in a course of transmission to him so as to be out of the power of the acceptor", ["It comes to the actual physical knowledge of the proposer", "The acceptor merely thinks about accepting", "The proposer sends a reminder telegram"], "As against the proposer, acceptance binds the moment it is posted/transmitted out of the acceptor's control; as against the acceptor, when it reaches the proposer."),
        ("indian_contract_act_1872", "In *Carlill v. Carbolic Smoke Ball Co.*, a general offer made to the public at large with a deposited reward creates a valid contract when:", "Anyone performs the specified conditions without needing prior formal notification of acceptance", ["Only if the entire world signs a deed", "Never, because general offers are invalid", "Only after obtaining government sanction"], "Under Section 8, performing the conditions of a general offer constitutes valid acceptance."),
        ("indian_contract_act_1872", "Under Section 56 (Doctrine of Frustration / Supervening Impossibility), which event **DOES NOT** discharge a contract?", "Commercial difficulty or sharp rise in raw-material cost making performance less profitable", ["Destruction of the specific subject-matter (e.g. concert hall burnt down)", "Outbreak of war rendering trade with an enemy alien unlawful", "Death or personal incapacity in a contract of personal skill"], "Mere commercial hardship or price rise does not trigger Section 56 frustration; true impossibility or illegality is required."),
        ("indian_contract_act_1872", "Under Section 128 of the Indian Contract Act, 1872, the liability of a Surety in a Contract of Guarantee is:", "Co-extensive with that of the principal debtor, unless otherwise provided by the contract", ["Strictly secondary only after exhausting all debtor appeals in Supreme Court", "Limited to 50% of the principal debt automatically", "Discharged whenever the creditor grants an informal reminder"], "Unless modified by contract, a surety's liability is co-extensive and immediate upon the principal debtor's default."),
        ("sale_of_goods_act_1930", "Under Section 27 of the Sale of Goods Act, 1930 (*Nemo Dat Quod Non Habet*), a buyer CAN acquire a good title from a non-owner in which situation?", "Sale by a mercantile agent in possession of goods with the owner's consent, acting in ordinary course of business to a bona fide buyer", ["Purchase from a direct thief who stole the watch", "Purchase of goods whose prior sale was void ab initio", "Buying without paying any consideration whatsoever"], "Statutory exceptions to *nemo dat* include sale by mercantile agent (Sec 27), one of joint owners (Sec 28), under voidable title before rescission (Sec 29), and unpaid seller resale (Sec 54)."),
        ("sale_of_goods_act_1930", "Under Section 16(1) proviso of the Sale of Goods Act, 1930, if a buyer orders a patent or trade-marked item specifically by its **brand/trade name**, there is:", "No implied condition as to its fitness for any particular purpose", ["An absolute implied warranty of unlimited lifetime fitness", "Automatic conversion into a hire-purchase agreement", "Immediate criminal liability on the retailer"], "When buying under a specific patent or trade name, the buyer relies on the brand, not the seller's skill/judgment, so implied fitness does not apply."),
        ("companies_act_2013_basics", "Under the **Doctrine of Indoor Management** (*Royal British Bank v. Turquand*), outsiders dealing with a company are protected against internal procedural irregularities **EXCEPT** when:", "The outsider had actual knowledge of the irregularity, or forgery is involved, or circumstances demanded inquiry (negligence)", ["The company failed to file quarterly tax returns", "Shareholders live outside India", "The Board has more than 5 directors"], "Turquand's Rule protects bona fide outsiders, but fails in cases of knowledge of irregularity, suspicion demanding inquiry, or forgery."),
        ("companies_act_2013_basics", "Under Section 135 of the Companies Act, 2013, Corporate Social Responsibility (CSR) committee/spending (at least **2%** of average net profits of preceding 3 years) becomes mandatory when a company meets ANY of:", "Net worth >= ₹500 Cr, OR Turnover >= ₹1,000 Cr, OR Net Profit >= ₹5 Cr in the immediately preceding financial year", ["Net worth >= ₹50 Cr only", "Turnover >= ₹100 Cr only", "All private companies regardless of profit"], "Section 135 triggers CSR when Net Worth >= ₹500 Cr, Turnover >= ₹1,000 Cr, or Net Profit >= ₹5 Cr in the preceding FY."),
        ("consumer_protection_act_2019", "Under the **Consumer Protection Act, 2019**, which regulatory body has power to order product recalls, investigate unfair trade practices, and impose penalties for misleading advertisements?", "Central Consumer Protection Authority (CCPA)", ["Reserve Bank of India (RBI)", "Securities and Exchange Board of India (SEBI)", "Registrar of Companies (RoC)"], "The 2019 Act established the CCPA (Sec 10) to protect consumer rights as a class, order recalls, and penalize misleading ads."),
        ("negotiable_instruments_act_1881", "Under Section 138 of the Negotiable Instruments Act, 1881, after receiving cheque-return memo from the bank, within how many days must the payee issue a **written demand notice** to the drawer?", "Within 30 days of receiving information of dishonour from the bank", ["Within 7 days strictly", "Within 90 days of issue", "Within 180 days"], "Sec 138 requires: cheque presented within validity (3 months), written notice within 30 days of dishonour info, and 15 days for drawer to pay before filing complaint within 1 month."),
    ]
    for i, (t, s, a, d, e) in enumerate(law_concepts):
        pool.append(mcq_single(f"TMP-LAW-{i}", t, s, a, d, e))

    # Legal threshold & statutory numericals
    law_nums = [
        ("business_ethics_and_csr", "Under Section 135 of the Companies Act, 2013, what minimum percentage (%) of average net profits of the 3 immediately preceding financial years must an eligible company spend on CSR?", 2.0, "Sec 135(5) mandates at least 2% of average net profits of the 3 preceding financial years."),
        ("negotiable_instruments_act_1881", "Under Section 138 of the Negotiable Instruments Act, 1881, how many days are granted to the drawer to make payment after receipt of the payee's written statutory notice before an offence crystallizes?", 15.0, "The drawer has 15 days from receipt of the 30-day statutory notice to pay the cheque amount."),
        ("negotiable_instruments_act_1881", "Under RBI guidelines, what is the standard validity period (in months) of a cheque or demand draft from its date of issue?", 3.0, "Since 1 April 2012, cheques/DDs are valid for 3 months from the date of issue."),
        ("companies_act_2013_basics", "Under the Companies Act, 2013 (Sec 149), what is the minimum number of Directors required in a **Public Limited Company**?", 3.0, "Minimum directors: 3 for Public company, 2 for Private company, 1 for One Person Company (OPC)."),
        ("companies_act_2013_basics", "Under Section 173 of the Companies Act, 2013, what is the minimum number of **Board Meetings** a company (non-OPC/small) must hold every calendar year?", 4.0, "At least 4 Board Meetings per year with a maximum gap of 120 days between two consecutive meetings."),
        ("companies_act_2013_basics", "Under Section 173 of the Companies Act, 2013, what is the maximum permissible gap (in days) between two consecutive Board Meetings?", 120.0, "The gap between two Board Meetings must not exceed 120 days."),
    ]
    for i, (t, s, val, e) in enumerate(law_nums):
        pool.append(numeric_q(f"NUM-LAW-{i}", t, s, val, e))

    law_multi = [
        ("indian_contract_act_1872", "Under Section 25 of the Indian Contract Act, 1872 ('An agreement without consideration is void'), which agreements are valid **EXCEPTIONS** even without consideration?", ["Written & registered agreement out of natural love and affection between near relations", "Promise to compensate past voluntary service, or written signed promise to pay a time-barred debt"], ["Oral promise to donate ₹1 Lakh to a stranger's party", "Unregistered gift promise over phone"], "Sec 25 recognizes 3 statutory exceptions: love & affection (written/registered), past voluntary service, and written promise to pay a time-barred debt."),
        ("negotiable_instruments_act_1881", "Which characteristics distinguish a **Holder in Due Course (Sec 9)** from an ordinary Holder?", ["Acquired the instrument for lawful consideration before maturity", "Took it in good faith without notice of any defect in the transferor's title"], ["Received it as a pure gift after maturity date", "Obtained it knowing the previous endorsement was forged"], "Sec 9 requires: possession, lawful consideration, before maturity, and good faith without notice of title defect."),
    ]
    for i, (t, s, ok, bad, e) in enumerate(law_multi):
        pool.append(mcq_multi(f"MUL-LAW-{i}", t, s, ok, bad, e))

    law_scenarios = [
        ("indian_contract_act_1872", "Quasi-Contract (Sec 68-72)", "Recovering reasonable value of essential food and medicines supplied to an incapacitated person or minor from their property", "Quasi-Contract (Sec 68)", "Wagering Agreement (Sec 30)", "Cross Offer", "Contingent Void Contract"),
        ("indian_contract_act_1872", "Doctrine of Quantum Meruit", "Claiming proportionate payment for work already completed before the counterparty wrongfully prevented completion", "Quantum Meruit", "Specific Performance Injunction", "Liquidated Penalty Only", "Novation"),
        ("indian_contract_act_1872", "Novation (Sec 62)", "Substituting a brand-new contract or new debtor with mutual consent of all parties, discharging the old contract", "Novation", "Alteration without Consent", "Remission", "Supervening Frustration"),
        ("sale_of_goods_act_1930", "Condition vs Warranty (Sec 12)", "Breach of a stipulation essential to the main purpose of the contract allowing the buyer to repudiate the contract and reject goods", "Breach of Condition", "Breach of Warranty Only", "Auction Reserve Notice", "Stoppage in Transit"),
        ("sale_of_goods_act_1930", "Right of Lien (Sec 47)", "An unpaid seller retaining physical possession of goods until the buyer pays the price on an expired credit term or insolvency", "Unpaid Seller's Lien", "Stoppage in Transit", "Damages for Non-Acceptance", "Doctrine of Estoppel"),
        ("companies_act_2013_basics", "Ultra Vires Act", "Directors signing a contract completely outside the Objects Clause of the company's Memorandum of Association (void even if ratified)", "Doctrine of Ultra Vires", "Doctrine of Indoor Management", "Constructive Notice Protection", "Sweat Equity"),
        ("consumer_protection_act_2019", "Product Liability Action", "Holding a manufacturer, seller, or service provider strictly liable for harm caused by a defective product under Sec 82-87", "Product Liability Action (CPA 2019)", "Caveat Emptor Bar", "Nemo Dat Exception", "Privity Defense"),
        ("negotiable_instruments_act_1881", "Not-Negotiable Crossing (Sec 130)", "Crossing a cheque 'Not Negotiable' so a transferee cannot get a better title than the transferor had (strips negotiability protection)", "Not-Negotiable Crossing (Sec 130)", "Blank Endorsement", "Inchoate Stamped Instrument", "Bearer Conversion"),
        ("business_ethics_and_csr", "Deontological Ethics (Kant)", "Refusing to bribe a customs official even when bribing would yield higher net profit, because bribery violates universal moral duty", "Deontological (Duty-Based) Ethics", "Act Utilitarianism", "Ethical Egoism", "Moral Relativism"),
        ("business_ethics_and_csr", "Utilitarian Ethics", "Evaluating a plant safety upgrade by weighing total net welfare and harm reduction across all affected stakeholders", "Utilitarianism (Consequentialism)", "Virtue Ethics Only", "Kantian Categorical Imperative", "Agency Opportunism"),
    ]
    ctxs = [
        "between a supplier and an OEM manufacturer", "in a commercial banking transaction", "at a listed corporate enterprise",
        "in a B2B SaaS licensing dispute", "between a wholesaler and a retail buyer", "during a corporate board audit",
        "in an e-commerce marketplace transaction", "between a distributor and a transporter", "at a mid-sized pharma exporter",
        "in an engineering construction contract", "between a lender and a corporate guarantor", "at a consumer electronics retailer",
        "in a logistics warehouse agreement", "between a franchisor and franchisee", "at a fintech payments company",
        "in a real-estate vendor contract", "between an importer and a domestic buyer", "at a media agency",
        "in an automotive dealership transaction", "at a textiles export house",
    ]
    c_idx = 0
    while len(pool) < 400:
        for topic_code, label, desc, ans, d1, d2, d3 in law_scenarios:
            if len(pool) >= 400:
                break
            ctx = ctxs[c_idx % len(ctxs)]
            c_idx += 1
            stem = f"Legal Case #{c_idx:03d} ({label}): Arising {ctx} — {desc[0].lower() + desc[1:]}. Which legal doctrine or provision governs this?"
            pool.append(mcq_single(f"SC-LAW-{c_idx}", topic_code, stem, ans, [d1, d2, d3], f"Under Indian Business Law & Corporate Ethics, this is governed by **{ans}**."))

    return build_20_sets_for_subject("BBA-LAW", "business_law_ethics", specs, pool[:400])


def _business_communication_sets() -> list[dict[str, Any]]:
    specs = [
        ("Communication Models & Feedback Loops", "Shannon-Weaver, Berlo SMCR & two-way flow", "communication_process_and_barriers"),
        ("Semantic, Psychological & Physical Barriers", "Jargon, filtering, halo & perceptual distortion", "communication_process_and_barriers"),
        ("Formal Networks: Wheel, Chain, Y & All-Channel", "Centralisation, speed & morale trade-offs", "communication_process_and_barriers"),
        ("Informal Grapevine Networks & Rumour Control", "Single-strand, gossip, probability & cluster", "communication_process_and_barriers"),
        ("7 Cs of Effective Business Communication", "Completeness, conciseness, courtesy & clarity", "business_letters_and_e_mail"),
        ("Business Letters: Inquiry, Quotation & Orders", "Block/semi-block layouts & tone", "business_letters_and_e_mail"),
        ("Bad-News Letters: Direct vs Indirect Buffer", "Refusals, claims, adjustments & 'You-attitude'", "business_letters_and_e_mail"),
        ("Persuasive Sales Letters & AIDA Copywriting", "Attention, Interest, Desire, Action", "business_letters_and_e_mail"),
        ("Professional E-Mail Etiquette & Netiquette", "Subject lines, CC/BCC & escalation tone", "business_letters_and_e_mail"),
        ("Memos, Circulars, Notices & Office Orders", "Internal upward/downward/horizontal formats", "reports_minutes_and_memos"),
        ("Business Reports: Analytical & Informational", "Executive summary, structure & recommendations", "reports_minutes_and_memos"),
        ("Meeting Agendas, Quorum & Minutes Writing", "Notice period, motions, resolutions & minutes", "reports_minutes_and_memos"),
        ("Executive Proposals & Feasibility Briefs", "RFP responses, executive briefs & visuals", "reports_minutes_and_memos"),
        ("High-Impact Business Presentations", "Audience profiling, slide density & storytelling", "presentations_and_meetings"),
        ("Handling Q&A, Objections & Virtual Meetings", "Video-conferencing etiquette & moderation", "presentations_and_meetings"),
        ("Group Discussions & Consensus Building", "Assertive vs aggressive turns & moderation", "presentations_and_meetings"),
        ("Active Listening & Empathic Responding", "Hearing vs listening, paraphrasing & barriers", "listening_and_non_verbal_communication"),
        ("Non-Verbal Kinesics, Proxemics & Paralanguage", "Mehrabian rule, eye contact, posture & space", "listening_and_non_verbal_communication"),
        ("Cross-Cultural Business Communication", "High-context vs low-context (Edward Hall)", "listening_and_non_verbal_communication"),
        ("Comprehensive Business Communication Mock", "Hard scenario & etiquette synthesis", "communication_process_and_barriers"),
    ]

    pool: list[dict[str, Any]] = []

    comm_concepts = [
        ("communication_process_and_barriers", "In Shannon & Weaver's mathematical communication model, 'Semantic Noise' specifically refers to:", "Distortion caused by ambiguous wording, technical jargon, or differing word meanings between sender and receiver", ["Static interference on an audio telephone line", "Power failure shutting down a projector", "Sitting too far from the conference podium"], "Physical noise is external sound/static; Semantic noise arises from language ambiguity, jargon, and differing interpretations."),
        ("communication_process_and_barriers", "Which formal communication network (**Leavitt's Experiments**) solves simple routine problems FASTEST via a central hub, yet produces the LOWEST group satisfaction for complex tasks?", "Wheel Network", ["All-Channel (Star/Open) Network", "Circle Network", "Cluster Grapevine"], "The Wheel channels all messages through one central leader (fast for simple tasks, low morale & poor for complex problem-solving)."),
        ("communication_process_and_barriers", "According to Keith Davis, which informal **Grapevine** pattern is MOST common in real organisations, where individuals selectively pass news to a few trusted contacts who each pass it selectively onward?", "Cluster Chain", ["Single-Strand Chain", "Gossip Chain (one person tells everyone)", "Rigid Scalar Chain"], "Keith Davis found the Cluster Chain (selective sharing among trusted nodes) is the dominant workplace grapevine pattern."),
        ("business_letters_and_e_mail", "When writing a **Bad-News Letter** (e.g., rejecting a customer claim or declining a job applicant), the **Indirect (Inductive) Approach** sequences sections as:", "Neutral Buffer -> Objective Reasons/Explanation -> Clear yet Tactful Refusal -> Goodwill Close/Alternative", ["Blunt Refusal in Line 1 -> Threat -> Signature", "Goodwill Close -> Refusal -> Buffer", "Unexplained Silence without reasons"], "The Indirect Buffer softens emotional shock by presenting neutral context and logical rationale before stating the refusal tactfully."),
        ("business_letters_and_e_mail", "What does the **'You-Attitude'** in business writing fundamentally emphasize?", "Framing messages around the reader's benefits, needs, and perspective rather than self-centred 'I/We' focus", ["Blaming the customer directly ('You failed to read the manual')", "Using exclusively second-person imperatives in negative letters", "Eliminating the salutation and subject line"], "You-Attitude shows empathy and reader-centrism in positive/neutral messages while avoiding accusatory 'you' phrasing in bad news."),
        ("reports_minutes_and_memos", "How does an **Office Memorandum (Memo)** differ functionally from a **Business Letter**?", "A memo circulates internally within an organisation without inside addresses/salutations, whereas a letter goes externally", ["A memo requires notarized legal witnesses", "A business letter never carries a date or subject", "A memo is strictly restricted to shareholders only"], "Memos use To/From/Date/Subject headers for internal communication; letters carry full external addresses, salutations, and complimentary closes."),
        ("reports_minutes_and_memos", "An **Executive Summary** in a formal analytical business report should:", "Condense the problem, methodology, key findings, conclusions, and recommendations into a standalone 1-2 page digest for busy leaders", ["Copy only the bibliography and raw survey tables", "Serve as a suspenseful teaser hiding all conclusions until Page 50", "List only meeting attendance logs"], "Executives often read only the Executive Summary first, so it must stand alone and include key findings and actionable recommendations."),
        ("listening_and_non_verbal_communication", "Edward T. Hall's **Proxemics** classifies interpersonal space into four zones. Which distance range defines the **Social Zone** used in typical business meetings?", "4 to 12 feet (1.2 to 3.6 metres)", ["0 to 1.5 feet (Intimate Zone)", "1.5 to 4 feet (Personal Zone)", "Beyond 25 feet only"], "Intimate = 0-1.5 ft; Personal = 1.5-4 ft; Social = 4-12 ft; Public = 12+ ft."),
        ("listening_and_non_verbal_communication", "In Edward T. Hall's **High-Context vs Low-Context** cultural framework, communication in Low-Context cultures (e.g., Germany, USA) relies primarily on:", "Explicit, precise written/spoken words and literal contractual terms rather than implicit cues", ["Unspoken hierarchy, silence, and shared personal relationships alone", "Ambiguous indirect hints avoiding direct 'no'", "Ceremonial gestures replacing contracts"], "Low-context cultures encode meaning explicitly in words; High-context cultures (Japan, India, Arab states) rely heavily on context, tone, and relationships."),
        ("listening_and_non_verbal_communication", "In **Paralanguage (Vocalics)**, which cues belong strictly to vocal non-verbal communication rather than Kinesics?", "Pitch, pace/rate, volume, tone, pauses, and vocal fillers", ["Posture, facial expressions, and hand gestures", "Office desk layout and seating arrangement", "Written font size and margins"], "Paralanguage covers how something is said vocally (pitch, pace, volume, pauses); Kinesics covers body movement/gestures."),
    ]
    for i, (t, s, a, d, e) in enumerate(comm_concepts):
        pool.append(mcq_single(f"TMP-COM-{i}", t, s, a, d, e))

    comm_multi = [
        ("business_letters_and_e_mail", "Which practices reflect professional **E-mail & Netiquette** standards?", ["Using specific action-oriented Subject lines and BCC for large external mailings", "Keeping paragraphs scannable with clear call-to-action deadlines"], ["Typing entire emails in ALL CAPS to show urgency", "Hitting 'Reply All' on company-wide announcements with 'Thanks'"], "Clear subject lines, BCC privacy, and concise structure are best practices; ALL CAPS reads as shouting and unnecessary Reply-All creates noise."),
        ("presentations_and_meetings", "To run an effective formal **Business Meeting**, which procedures are essential?", ["Circulating the Agenda and pre-reads in advance with time-boxed items", "Verifying Quorum before voting and recording crisp Action-Owner Minutes"], ["Skipping minutes so decisions remain undocumented", "Inviting 30 uninvolved observers without a facilitator"], "Prior agendas, quorum verification, active facilitation, and action-oriented minutes ensure productive meetings."),
    ]
    for i, (t, s, ok, bad, e) in enumerate(comm_multi):
        pool.append(mcq_multi(f"MUL-COM-{i}", t, s, ok, bad, e))

    comm_scenarios = [
        ("communication_process_and_barriers", "Organisational Filtering", "Middle managers softening bad factory defect numbers before reporting upward to the VP to protect their bonus", "Filtering (Upward Distortion)", "Semantic Noise", "Grapevine Cluster", "Empathic Listening"),
        ("communication_process_and_barriers", "Information Overload", "An executive receiving 400 unprioritized Slack alerts and CCs daily, missing a critical client escalation", "Information Overload", "Physical Channel Static", "Status Barrier", "Encoding Clarity"),
        ("business_letters_and_e_mail", "Conciseness (7 Cs)", "Replacing 'At this point in time, we are of the opinion that...' with 'Currently, we believe...'", "Conciseness", "Courtesy", "Concreteness", "Completeness"),
        ("business_letters_and_e_mail", "Blind Carbon Copy (BCC)", "Protecting 200 client email addresses from being exposed to one another during a product update broadcast", "Using BCC appropriately", "Using Reply-All", "Omitting Subject Header", "Using Full-Block CC"),
        ("reports_minutes_and_memos", "Minutes of Resolution", "Recording the exact wording of a Board decision, proposer/seconder, and vote outcome without verbatim dialogue", "Minutes of Resolution", "Verbatim Transcript", "Circular Notice", "Executive Memo"),
        ("presentations_and_meetings", "10-20-30 Rule (Guy Kawasaki)", "Keeping a venture pitch deck to ~10 slides, 20 minutes, and >=30pt font so slides stay visual rather than text walls", "Kawasaki 10-20-30 Presentation Rule", "Shannon-Weaver Noise Rule", "Mehrabian 7-38-55 Rule", "Fayol Scalar Principle"),
        ("listening_and_non_verbal_communication", "Chronemics", "Interpreting punctuality strictly in a monochronic culture vs flexible relationship-first scheduling in polychronic cultures", "Chronemics (Time Communication)", "Proxemics", "Haptics", "Oculesics"),
        ("listening_and_non_verbal_communication", "Evaluative / Judgmental Listening Barrier", "Formulating your counter-argument mentally while the speaker is still mid-sentence instead of understanding their view", "Premature Evaluation / Rehearsing", "Paraphrasing Reflection", "Active Empathic Listening", "Kinesic Mirroring"),
    ]
    ctxs = [
        "in a cross-border client negotiation", "during a quarterly board review", "at a multinational IT consulting firm",
        "in a crisis PR media briefing", "within a distributed remote product team", "at a corporate HR town hall",
        "in a B2B enterprise RFP pitch", "during a vendor SLA escalation", "at a regional banking headquarters",
        "in a pharmaceutical regulatory submission", "within a fast-scaling startup", "at an automotive dealer conference",
        "in an annual shareholder AGM", "during a union-management dialogue", "at a hospitality operations briefing",
        "in a retail merchandising review", "during a campus placement presentation", "at a financial audit debrief",
        "in a healthcare hospital committee", "at a manufacturing quality circle",
        "in a supply-chain crisis call", "during an investor roadshow", "at a marketing agency pitch",
        "in a legal compliance workshop", "during an executive coaching session",
    ]
    c_idx = 0
    while len(pool) < 400:
        for topic_code, label, desc, ans, d1, d2, d3 in comm_scenarios:
            if len(pool) >= 400:
                break
            ctx = ctxs[c_idx % len(ctxs)]
            c_idx += 1
            stem = f"Communication Case #{c_idx:03d} ({label}): Observed {ctx} — {desc[0].lower() + desc[1:]}. Which concept or best practice applies?"
            pool.append(mcq_single(f"SC-COM-{c_idx}", topic_code, stem, ans, [d1, d2, d3], f"In Business Communication, this exemplifies **{ans}**."))

    return build_20_sets_for_subject("BBA-COM", "business_communication", specs, pool[:400])


def _business_environment_sets() -> list[dict[str, Any]]:
    specs = [
        ("Micro vs Macro Environment & Scanning", "SWOT, ETOP, PESTLE & VUCA analysis", "pestle_and_the_indian_business_environment"),
        ("Indian Economic Reforms & LPG Policy", "1991 liberalisation, privatisation & PSU disinvestment", "pestle_and_the_indian_business_environment"),
        ("Fiscal Policy, GST & Regulatory Institutions", "RBI, SEBI, CCI, IRDAI & Insolvency Code (IBC)", "pestle_and_the_indian_business_environment"),
        ("Entrepreneurship Traits & Innovation Types", "Schumpeter creative destruction & intrapreneurship", "entrepreneurship_and_the_start_up_ecosystem"),
        ("Indian Start-Up Ecosystem & DPIIT Recognition", "Incubators, accelerators & Startup India rules", "entrepreneurship_and_the_start_up_ecosystem"),
        ("Business Plans: Market, Operations & Financials", "TAM/SAM/SOM, break-even & risk mitigation", "business_plans"),
        ("Feasibility Analysis: Technical, Market & Legal", "Unit economics, CAC/LTV & sensitivity", "business_plans"),
        ("MSME Classification & Credit Schemes", "Investment + turnover limits, TReDS & CGTMSE", "msmes_and_government_schemes"),
        ("Government Schemes: MUDRA, Make in India & PLI", "Shishu-Kishore-Tarun, Stand-Up India & ODOP", "msmes_and_government_schemes"),
        ("Globalisation Drivers & MNC Entry Modes", "Exporting, licensing, JV & wholly owned sub", "globalisation_wto_and_fdi"),
        ("WTO Agreements: GATT, GATS, TRIPS & TRIMS", "MFN, National Treatment & dispute settlement", "globalisation_wto_and_fdi"),
        ("WTO Agricultural Subsidies & Safeguards", "Amber, Blue, Green boxes & anti-dumping", "globalisation_wto_and_fdi"),
        ("FDI Policy in India: Automatic vs Govt Route", "Sectoral caps, FEMA & greenfield vs brownfield", "globalisation_wto_and_fdi"),
        ("Digital Economy, DPI & Formalisation", "UPI, ONDC, GSTN & Account Aggregator", "pestle_and_the_indian_business_environment"),
        ("Social Entrepreneurship & Sustainable ESG", "Triple Bottom Line, carbon credits & circularity", "entrepreneurship_and_the_start_up_ecosystem"),
        ("Competition Act 2002 & Anti-Trust Governance", "Cartels, abuse of dominance & CCI combinations", "pestle_and_the_indian_business_environment"),
        ("Intellectual Property Rights in Business", "Patents, trademarks, copyrights & GI tags", "entrepreneurship_and_the_start_up_ecosystem"),
        ("Industrial Sickness, IBC 2016 & Turnarounds", "NCLT, CIRP 180/330 days & resolution plans", "pestle_and_the_indian_business_environment"),
        ("Regional Trade Blocs & India FTAs", "ASEAN, RCEP, UAE-CEPA & SAFTA", "globalisation_wto_and_fdi"),
        ("Comprehensive Business Environment Mock", "Hard policy, WTO & MSME synthesis", "pestle_and_the_indian_business_environment"),
    ]

    pool: list[dict[str, Any]] = []

    env_concepts = [
        ("pestle_and_the_indian_business_environment", "In **PESTLE** macro-environmental analysis, sudden changes in GST slab rates, corporate tax incentives, and labour-code enforcement fall under:", "Political & Legal Factors", ["Technological & Ecological Factors", "Internal Core Competencies", "Supplier Bargaining Power only"], "Tax laws, regulations, and statutory compliance belong to the Political and Legal pillars of PESTLE."),
        ("entrepreneurship_and_the_start_up_ecosystem", "Joseph Schumpeter famously defined the entrepreneur's role in economic growth as driving:", "'Creative Destruction' by introducing disruptive innovations that obsolete older products and business models", ["Passive arbitrage without risk", "Maintaining static equilibrium forever", "Purely bureaucratic supervision"], "Schumpeter argued dynamic entrepreneurs disrupt static equilibrium via innovation ('Creative Destruction')."),
        ("msmes_and_government_schemes", "Under India's **Pradhan Mantri MUDRA Yojana (PMMY)**, loans are categorised into three tiers by size. What is the correct ceiling order for **Shishu, Kishore, and Tarun**?", "Shishu: up to ₹50,000; Kishore: ₹50,001 to ₹5 Lakh; Tarun: ₹5 Lakh to ₹10 Lakh (Tarun Plus up to ₹20L for repeat borrowers)", ["Shishu: up to ₹5 Lakh; Kishore: ₹10 Lakh; Tarun: ₹1 Crore", "Shishu: up to ₹10,000; Kishore: ₹50,000; Tarun: ₹2 Lakh", "Shishu: ₹10 Lakh to ₹50 Lakh"], "PMMY tiers: Shishu (<=₹50k), Kishore (>₹50k to ₹5L), Tarun (>₹5L to ₹10L), with Tarun Plus added later up to ₹20L for prior repaid Tarun borrowers."),
        ("msmes_and_government_schemes", "What is **TReDS (Trade Receivables Discounting System)** regulated by RBI designed to solve for Indian MSMEs?", "Delayed payment working-capital crunch by letting MSMEs auction approved corporate/PSU invoices to financiers electronically", ["Long-term equity IPO listing on NSE Mainboard", "Export customs duty rebates on gold jewellery", "Subsidized retail housing loans"], "TReDS solves MSME receivables delays by enabling invoice discounting against large corporate/government buyers without recourse."),
        ("globalisation_wto_and_fdi", "Under **WTO Principles**, what is the difference between **Most-Favoured-Nation (MFN)** and **National Treatment**?", "MFN mandates equal tariff/trade treatment across all WTO member countries, while National Treatment mandates treating imported goods/services no worse than domestic ones once inside the border", ["MFN allows secret bilateral monopolies", "National Treatment bans all foreign imports", "Both apply exclusively to domestic taxes only"], "MFN = equality among trading partners at the border; National Treatment = equality between foreign and domestic goods inside the market."),
        ("globalisation_wto_and_fdi", "In WTO's Agreement on Agriculture (AoA), trade-distorting domestic price-support subsidies (like input/MSP subsidies directly linked to output volume) belong to which box?", "Amber Box (subject to reduction commitments)", ["Green Box (minimally trade-distorting R&D/conservation)", "Blue Box (production-limiting direct payments)", "Black Box"], "Amber Box covers trade-distorting price/output subsidies; Green Box is non-distorting (research, infrastructure, food security); Blue Box ties payments to production limits."),
        ("globalisation_wto_and_fdi", "How does **Greenfield FDI** differ from **Brownfield FDI**?", "Greenfield builds brand-new factories/facilities from scratch in the host country, whereas Brownfield acquires or leases existing local enterprises", ["Greenfield invests only in agricultural land", "Brownfield means portfolio FPI stock trading", "Greenfield prohibits local hiring"], "Greenfield creates new productive capacity from the ground up; Brownfield enters by buying/merging with an existing firm."),
        ("pestle_and_the_indian_business_environment", "Under India's **Insolvency and Bankruptcy Code (IBC), 2016**, which tribunal adjudicates Corporate Insolvency Resolution Process (CIRP) for companies and LLPs?", "National Company Law Tribunal (NCLT)", ["Securities Appellate Tribunal (SAT)", "Debt Recovery Tribunal (DRT) for corporates", "Consumer Disputes Commission"], "NCLT handles corporate/LLP insolvency under IBC, whereas DRT handles individuals and partnership firms."),
    ]
    for i, (t, s, a, d, e) in enumerate(env_concepts):
        pool.append(mcq_single(f"TMP-ENV-{i}", t, s, a, d, e))

    # Numericals: MSME thresholds, Startup DPIIT age/turnover, TAM/SAM/SOM, Patents term
    env_nums = [
        ("entrepreneurship_and_the_start_up_ecosystem", "Under DPIIT's Startup India recognition criteria, an entity (other than biotechnology) is considered a 'Startup' for up to how many years from its date of incorporation?", 10.0, "DPIIT recognizes entities as Startups up to 10 years from incorporation (provided annual turnover never exceeded ₹100 Crore)."),
        ("entrepreneurship_and_the_start_up_ecosystem", "Under DPIIT's Startup India criteria, an entity's annual turnover must NOT have exceeded how many ₹ Crores in any financial year since incorporation?", 100.0, "Turnover must remain within ₹100 Crore in every financial year since incorporation."),
        ("entrepreneurship_and_the_start_up_ecosystem", "In India, under the Patents Act, 1970 (as amended), what is the uniform statutory protection term (in years) of a granted **Patent** from the date of filing?", 20.0, "Every granted patent in India carries a 20-year term from the filing date."),
        ("pestle_and_the_indian_business_environment", "Under the Insolvency and Bankruptcy Code (IBC), 2016, what is the maximum outer statutory timeline (in days, including litigation/extensions under Sec 12) for completing a Corporate Insolvency Resolution Process (CIRP)?", 330.0, "Initial CIRP is 180 days (+90d extension), with an outer statutory cap of 330 days including legal proceedings."),
        ("msmes_and_government_schemes", "Under the composite MSME classification notified in India (revised 2020 framework), a **Micro Enterprise** has investment in plant & machinery/equipment up to ₹1 Crore and annual turnover up to how many ₹ Crores?", 5.0, "2020 MSME limits: Micro (Inv <= ₹1 Cr, Turn <= ₹5 Cr); Small (Inv <= ₹10 Cr, Turn <= ₹50 Cr); Medium (Inv <= ₹50 Cr, Turn <= ₹250 Cr)."),
        ("msmes_and_government_schemes", "Under the 2020 Indian MSME composite criteria, a **Small Enterprise** has investment ceiling ₹10 Crore and annual turnover ceiling of how many ₹ Crores?", 50.0, "Small Enterprise ceiling: Investment <= ₹10 Cr and Turnover <= ₹50 Cr."),
    ]
    for i, (t, s, val, e) in enumerate(env_nums):
        pool.append(numeric_q(f"NUM-ENV-{i}", t, s, val, e))

    # TAM / SAM / SOM & Unit Economics numericals
    for tam_cr, sam_pct, som_pct in [(10000, 30, 10), (20000, 25, 8), (5000, 40, 5), (15000, 20, 15), (8000, 25, 12), (50000, 10, 4)]:
        sam = tam_cr * sam_pct / 100.0
        som = round(sam * som_pct / 100.0, 2)
        pool.append(numeric_q(
            f"NUM-ENV-SOM-{tam_cr}-{sam_pct}",
            "business_plans",
            f"A startup pitch estimates Total Addressable Market (TAM) = ₹{tam_cr:,} Cr, Serviceable Available Market (SAM) = {sam_pct}% of TAM, and target 3-year Serviceable Obtainable Market (SOM) = {som_pct}% of SAM. Compute **SOM (₹ Crore)**.",
            som,
            f"SAM = {sam_pct}% of {tam_cr:,} = ₹{sam:,.1f} Cr. SOM = {som_pct}% of {sam:,.1f} = ₹{som:,.2f} Cr.",
            tolerance=0.5, unit="₹ Cr",
        ))

    env_multi = [
        ("globalisation_wto_and_fdi", "Which WTO agreements govern **Intellectual Property** and **Services Trade** respectively?", ["TRIPS (Trade-Related Aspects of Intellectual Property Rights)", "GATS (General Agreement on Trade in Services)"], ["TRIMS (covers investment measures only)", "GATT Goods Schedule only"], "TRIPS governs IP rights and GATS governs international services; GATT covers goods and TRIMS covers trade-related investment measures."),
        ("business_plans", "Which core sections belong inside a bankable **Business Plan**?", ["Executive Summary and Market/Competitive Analysis (TAM/SAM/SOM)", "Operations/Go-to-Market Plan and 3-5 Year Financial Projections"], ["Confidential personal tax audits of competitors", "Unverified speculative gossip without assumptions"], "A complete business plan covers Executive Summary, Market/Industry Analysis, Product/Ops Plan, Team, Risk Assessment, and Financial Projections."),
    ]
    for i, (t, s, ok, bad, e) in enumerate(env_multi):
        pool.append(mcq_multi(f"MUL-ENV-{i}", t, s, ok, bad, e))

    env_scenarios = [
        ("pestle_and_the_indian_business_environment", "ETOP (Environmental Threat & Opportunity Profile)", "Scoring each macro sector (+ or -) to summarize net strategic impact of economic, regulatory, and tech shifts", "ETOP Analysis", "Boston BCG Matrix", "PERT Network", "ABC Inventory"),
        ("pestle_and_the_indian_business_environment", "Predatory Pricing (CCI)", "A dominant platform pricing below average variable cost solely to drive rivals out before raising monopoly prices", "Predatory Pricing (Abuse of Dominance)", "Skimming Pricing", "Transfer Pricing", "Penetration Legal"),
        ("entrepreneurship_and_the_start_up_ecosystem", "Intrapreneurship", "Empowering internal employees inside a large corporation with seed budgets and autonomy to build new ventures", "Intrapreneurship (Corporate Entrepreneurship)", "Franchising", "Management Buyout", "Outsourcing"),
        ("business_plans", "Sensitivity Analysis in Business Plans", "Testing how projected break-even and cash burn shift if customer acquisition cost rises 25% and conversion drops 15%", "Sensitivity / Scenario Stress-Testing", "Sunk-Cost Accounting", "Window Dressing", "Static Budgeting"),
        ("msmes_and_government_schemes", "CGTMSE Credit Guarantee", "Enabling collateral-free bank loans to Micro & Small Enterprises backed by a government-trust guarantee cover", "CGTMSE Scheme", "SEBI IPO Board", "FEMA Capital Route", "Export Drawback"),
        ("globalisation_wto_and_fdi", "Anti-Dumping Duty (WTO)", "Imposing a targeted tariff on foreign imports sold below their home-market normal value when causing material injury to domestic industry", "Anti-Dumping Duty", "Countervailing Export Bonus", "National Treatment Waiver", "Green Box Subsidy"),
        ("globalisation_wto_and_fdi", "Geographical Indication (GI Tag)", "Protecting region-specific collective heritage goods like Darjeeling Tea or Kanchipuram Silk against unauthorized geographic misuse", "Geographical Indication (GI)", "Utility Patent", "Trade Secret NDA", "Industrial Design"),
    ]
    ctxs = [
        "in India's EV battery manufacturing push", "for a B2B SaaS exporter", "in a tier-2 MSME engineering cluster",
        "for a clean-tech climate startup", "in India's cross-border e-commerce policy", "for a fintech payments aggregator",
        "in a pharmaceutical API manufacturing hub", "for an agritech supply-chain venture", "in a textile & apparel SEZ",
        "for an electronics EMS PLI applicant", "in a regional NBFC MSME desk", "for a D2C food-processing brand",
        "in an aerospace component JV", "for a logistics infrastructure developer", "in a specialty chemicals exporter",
        "for a digital healthcare platform", "in a renewable solar IPP", "for a handicrafts export cooperative",
        "in an edtech startup expansion", "for a capital-goods manufacturer",
    ]
    c_idx = 0
    while len(pool) < 400:
        for topic_code, label, desc, ans, d1, d2, d3 in env_scenarios:
            if len(pool) >= 400:
                break
            ctx = ctxs[c_idx % len(ctxs)]
            c_idx += 1
            stem = f"Environment Case #{c_idx:03d} ({label}): Evaluated {ctx} — {desc[0].lower() + desc[1:]}. Which framework or policy applies?"
            pool.append(mcq_single(f"SC-ENV-{c_idx}", topic_code, stem, ans, [d1, d2, d3], f"In Business Environment & Entrepreneurship, this describes **{ans}**."))

    return build_20_sets_for_subject("BBA-ENV", "business_environment", specs, pool[:400])


def get_core_mgmt_2_sets() -> list[dict[str, Any]]:
    return (
        _marketing_management_sets()
        + _financial_management_sets()
        + _human_resource_management_sets()
        + _operations_management_sets()
        + _business_law_ethics_sets()
        + _business_communication_sets()
        + _business_environment_sets()
    )
