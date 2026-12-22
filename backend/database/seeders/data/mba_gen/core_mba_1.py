from bba_gen.common import mcq_single, mcq_multi, numeric_q, build_20_sets_for_subject


def _pack(prefix, subj, specs, concepts, num_items, multi_items, scenario_fn):
    pool = []
    n_t = len(set(t for _, _, t in specs))
    # 100 concepts -> ~20 per topic
    for i, (t, stem, corr, dist, exp) in enumerate(concepts):
        pool.append(mcq_single(f"T-{prefix}-C-{i}", t, stem, corr, dist, exp))
    # 80 numeric
    for i, item in enumerate(num_items):
        pool.append(numeric_q(f"T-{prefix}-N-{i}", item[0], item[1], item[2], item[3], item[4], item[5]))
    # 60 multi
    for i in range(60):
        b = multi_items[i % len(multi_items)]
        pool.append(mcq_multi(f"T-{prefix}-M-{i}", b[0], f"[MBA Case #{i+1}] {b[1]}", b[2], b[3], b[4]))
    # remaining to 400 = scenario_fn
    rem = 400 - len(pool)
    for i in range(rem):
        t, stem, corr, dist, exp = scenario_fn(i)
        pool.append(mcq_single(f"T-{prefix}-S-{i}", t, stem, corr, dist, exp))
    assert len(pool) == 400, f"{subj}: {len(pool)}"
    return build_20_sets_for_subject(prefix, subj, specs, pool)


# ---------------------------------------------------------------------------
# 1. Managerial Economics (managerial_economics)
# ---------------------------------------------------------------------------
def _managerial_economics_sets():
    t = [
        "demand_analysis_and_forecasting",
        "production_cost_and_break_even",
        "pricing_and_market_structures",
        "game_theory_and_oligopoly",
        "macroeconomic_environment_for_managers",
    ]
    specs = [
        ("Demand Elasticity & Consumer Choice", "Price, Cross, Income & Advertising Elasticity", t[0]),
        ("Demand Estimation & Econometric Forecasting", "OLS Demand Functions, Identification & Delphi", t[0]),
        ("Production Functions: Short & Long Run", "Isoquants, MRTS, Cobb-Douglas & Returns to Scale", t[1]),
        ("Cost Curves, Economies of Scale & Scope", "LRAC Envelope, Learning Curve & Minimum Efficient Scale", t[1]),
        ("Operating Leverage & Break-Even Analysis", "Contribution Margin, DOL & Shut-Down Point", t[1]),
        ("Perfect Competition & Welfare", "MR = MC, Shutdown Price & Producer/Consumer Surplus", t[2]),
        ("Pure Monopoly & Price Discrimination", "1st, 2nd & 3rd Degree Price Discrimination, Lerner Index", t[2]),
        ("Monopolistic Competition & Excess Capacity", "Chamberlin Model, Product Differentiation & Advertising", t[2]),
        ("Advanced Pricing: Two-Part Tariff & Bundling", "Peak-Load Pricing, Transfer Pricing & Tying", t[2]),
        ("Oligopoly: Sweezy, Cournot & Bertrand", "Kinked Demand, Reaction Functions & Bertrand Paradox", t[3]),
        ("Stackelberg Leadership & Cartels", "First-Mover Advantage, Collusion & Cheating Incentives", t[3]),
        ("Game Theory: Nash Equilibrium & Dominant Strategy", "Normal-Form Games & Prisoner's Dilemma", t[3]),
        ("Sequential Games & Credible Commitments", "Subgame Perfect Equilibrium, Entry Deterrence & Signaling", t[3]),
        ("Information Economics: Moral Hazard & Adverse Selection", "Akerlof's Lemons, Principal-Agent & Screening", t[3]),
        ("National Income & IS-LM Framework", "GDP Multiplier, Crowding Out & Monetary-Fiscal Mix", t[4]),
        ("Inflation, Phillips Curve & RBI Policy", "Core vs Headline, Taylor Rule & Repo Transmission", t[4]),
        ("Business Cycles & Leading Indicators", "Yield Curve Inversion, Output Gap & Stagflation", t[4]),
        ("Open Economy Macro: Mundell-Fleming", "Capital Mobility, Exchange Regimes & Twin Deficits", t[4]),
        ("Managerial Pricing in Digital Platforms", "Two-Sided Network Externalities & Freemium Economics", t[2]),
        ("Integrated Managerial Economics Capstone", "Cross-Topic Optimization & Policy Shock Analysis", t[4]),
    ]

    concepts = [
        (t[0], "If the cross-price elasticity of demand between Good X and Good Y is +1.8, how are X and Y related?",
         "X and Y are strong substitutes", ["X and Y are complements", "X is an inferior good", "X and Y are unrelated"],
         "Positive cross-price elasticity means a price rise in Y increases demand for X."),
        (t[0], "What is the 'Identification Problem' in econometric demand estimation?",
         "Observed price-quantity points represent equilibria shifting due to both demand and supply curves moving simultaneously",
         ["Customers refusing to answer surveys", "Multicollinearity between two products", "Rounding errors in GDP"],
         "Exogenous supply shifters (e.g., input costs) are needed to trace the true demand curve."),
        (t[0], "For a linear demand curve P = a - bQ, at what point is total revenue maximized?",
         "At the midpoint where |Ed| = 1 (unit elastic) and MR = 0",
         ["Where P = a and Q = 0", "Where |Ed| = 0", "Where MC = 0 always"],
         "Above the midpoint |Ed| > 1 (lowering price raises TR); below it |Ed| < 1."),
        (t[0], "A Giffen good is characterized by:",
         "An upward-sloping demand curve where negative income effect outweighs the substitution effect for an inferior staple",
         ["Positive income elasticity > 2", "Conspicuous luxury status (Veblen)", "Zero cross elasticity"],
         "All Giffen goods are inferior, though not all inferior goods are Giffen."),
        (t[0], "In a log-linear (constant elasticity) demand equation ln(Q) = 4.2 - 1.5 ln(P) + 0.8 ln(Y), what is the income elasticity of demand?",
         "+0.8 (normal necessity)", ["-1.5", "+4.2", "+1.5"],
         "Coefficients in log-log regressions directly equal partial elasticities."),
        (t[0], "Why is the short-run price elasticity of demand for petrol usually much lower in magnitude than its long-run elasticity?",
         "Consumers need time to adjust vehicle stock, commute habits, or switch to EVs/public transit",
         ["Petrol spoils over time", "Refineries ban long-run sales", "Income rises every month"],
         "Longer time horizons expand substitution possibilities."),
        (t[0], "In demand forecasting, what distinguishes the 'Delphi Method' from an unstructured executive panel?",
         "Anonymous multi-round expert questionnaires with controlled statistical feedback to eliminate bandwagon/dominant-personality bias",
         ["Using only historical moving averages", "Running a live price cut in 5 stores", "Regressing GDP on rainfall"],
         "Delphi converges expert judgment without groupthink."),
        (t[0], "When Marginal Revenue (MR) is negative, what must be true about Price Elasticity of Demand |Ed|?",
         "|Ed| < 1 (demand is inelastic)", ["|Ed| > 1", "|Ed| = infinity", "|Ed| = 1"],
         "MR = P(1 - 1/|Ed|); when |Ed| < 1, MR < 0."),
        (t[0], "A Veblen good violates the typical law of demand because:",
         "Higher price confers exclusivity and social status, raising conspicuous consumption demand",
         ["It is an inferior staple", "It has zero substitutes", "Government mandates purchase"],
         "Seen in ultra-luxury watches, couture, and rare collectibles."),
        (t[0], "Which condition holds at the consumer's utility-maximizing bundle?",
         "MU_x / P_x = MU_y / P_y (Marginal Rate of Substitution equals the price ratio P_x / P_y)",
         ["MU_x = MU_y regardless of price", "P_x = P_y", "Total Utility = 0"],
         "Equimarginal principle allocates budget until marginal utility per rupee is equalized."),
        (t[0], "In regression-based demand forecasting, what does a Durbin-Watson statistic near 2.0 indicate?",
         "No significant first-order autocorrelation in residuals",
         ["Severe multicollinearity", "Heteroscedasticity", "Perfect R-squared = 1"],
         "DW near 0 indicates positive autocorrelation; near 4 indicates negative autocorrelation."),
        (t[0], "What does 'Engel Curve' plot?",
         "Quantity demanded (or expenditure) of a good against consumer income, holding prices constant",
         ["Price against marginal cost", "Inflation against unemployment", "Tax rate against tax revenue"],
         "Food share falls as income rises (Engel's Law)."),
        (t[0], "What is the 'Substitution Effect' (Hicksian) of a price decrease?",
         "Always increases quantity demanded of the cheaper good along the same indifference curve",
         ["Always reduces quantity demanded", "Equals zero for all goods", "Shifts the supply curve left"],
         "Hicksian substitution effect is strictly non-positive wrt price."),
        (t[0], "If advertising elasticity of demand is +0.3 and price elasticity is -1.5, what does the Dorfman-Steiner theorem say about the optimal Advertising-to-Sales ratio?",
         "A / PQ = E_A / |E_P| = 0.3 / 1.5 = 20%",
         ["5%", "1.8%", "50%"],
         "Dorfman-Steiner: optimal A/TR = advertising elasticity / |price elasticity|."),
        (t[0], "Which demand forecasting technique is best for a radically new-to-world technology (e.g., autonomous air taxis) with zero historical sales data?",
         "Qualitative market research, conjoint/intent surveys, and Delphi forecasting",
         ["ARIMA time-series decomposition", "Simple 3-month moving average", "Exponential smoothing"],
         "Time-series methods fail without relevant historical series."),
        (t[0], "In Conjoint Analysis for new product demand, 'Part-Worth Utilities' measure:",
         "The relative preference weight a buyer attaches to each level of each product attribute",
         ["Factory machine depreciation", "Supplier lead time", "Macroeconomic CPI"],
         "Predicts market share under competing attribute-price bundles."),
        (t[0], "What is 'Derived Demand' in B2B managerial economics?",
         "Demand for industrial inputs (steel, cloud servers, freight) stemming from end-consumer demand for final goods",
         ["Demand driven by TV ads only", "Consumer impulse buying", "Government subsidies"],
         "Derived demand tends to be more volatile (accelerator effect) than final demand."),
        (t[0], "If a firm operates on the elastic portion of its demand curve (|Ed| = 2.5) and cuts price by 4%, total revenue will:",
         "Increase by approximately 6% (Q rises ~10%)",
         ["Decrease by 10%", "Remain unchanged", "Drop to zero"],
         "When |Ed| > 1, P and TR move in opposite directions."),
        (t[0], "Which statistical test checks whether all slope coefficients in a multivariate demand regression are jointly zero?",
         "Overall F-test",
         ["Student's t-test on intercept", "Chi-square goodness of fit", "Kolmogorov-Smirnov test"],
         "F-stat tests overall model explanatory power."),
        (t[0], "What is 'Seasonal Index' > 1.25 in multiplicative time-series demand decomposition?",
         "Demand in that quarter/month is typically 25% above the annual trend-cycle average",
         ["Demand is 25% below average", "Zero seasonality", "Random noise only"],
         "Used to deseasonalize sales and plan seasonal inventory."),

        # production_cost_and_break_even
        (t[1], "In a Cobb-Douglas production function Q = A * K^alpha * L^beta, what condition gives Increasing Returns to Scale?",
         "alpha + beta > 1", ["alpha + beta = 1", "alpha + beta < 1", "alpha = beta = 0"],
         "Scaling K and L by lambda scales Q by lambda^(alpha+beta)."),
        (t[1], "What does the slope of an Isoquant represent?",
         "Marginal Rate of Technical Substitution (MRTS_LK = -dK/dL = MP_L / MP_K)",
         ["Price ratio of outputs", "Average fixed cost", "Marginal revenue"],
         "Convex isoquants reflect diminishing MRTS."),
        (t[1], "At the optimal least-cost input combination for a given output, what tangency condition holds?",
         "MP_L / w = MP_K / r (Isoquant is tangent to Isocost line)",
         ["MP_L = MP_K regardless of wages/rent", "w = r", "AP_L = 0"],
         "Last rupee spent on labour must yield the same marginal output as last rupee spent on capital."),
        (t[1], "Why is the Long-Run Average Cost (LRAC) curve U-shaped (envelope of SRAC curves)?",
         "Economies of scale drive LRAC down initially; organizational/coordination diseconomies of scale eventually push LRAC up",
         ["Fixed costs exist in the long run", "Diminishing marginal returns to one fixed input", "Law of demand"],
         "Short-run U-shape comes from diminishing marginal returns; long-run U-shape comes from returns to scale."),
        (t[1], "What are 'Economies of Scope'?",
         "Cost savings achieved when a single firm produces two or more distinct products jointly rather than in separate specialized firms: C(Q1, Q2) < C(Q1,0) + C(0,Q2)",
         ["Cutting unit cost by doubling output of one identical SKU",
          "Increasing fixed overhead",
          "Raising debt leverage"],
         "Shared R&D, brand equity, or distribution channels create economies of scope."),
        (t[1], "In an 80% Learning (Experience) Curve, every time cumulative production volume DOUBLES, unit direct labor/cost:",
         "Drops to 80% of its previous level (a 20% reduction)",
         ["Drops by 80% to 20% of previous level", "Increases by 20%", "Stays constant"],
         "Explains first-mover cost advantages in aerospace and semiconductors."),
        (t[1], "In the short run, when Marginal Cost (MC) is below Average Variable Cost (AVC), what is AVC doing?",
         "Falling (MC pulls AVC downward; MC intersects AVC at AVC's minimum)",
         ["Rising", "Constant", "Equal to zero"],
         "Same grade-average logic: marginal below average pulls the average down."),
        (t[1], "What is the 'Shut-Down Point' for a firm in the short run?",
         "When Price falls below minimum Average Variable Cost (P < min AVC)",
         ["When Price falls below Average Total Cost", "When Profit = 0", "When Fixed Cost > 0"],
         "If P >= AVC, operating covers all variable costs and contributes toward unavoidable sunk fixed costs."),
        (t[1], "In Stage II of the Short-Run Production Function (the rational economic region), what is true?",
         "MP_L is positive and declining, and AP_L >= MP_L >= 0 (between max AP_L and zero MP_L)",
         ["MP_L is negative", "AP_L is rising rapidly", "Total Product is falling"],
         "Stage I wastes fixed capital; Stage III has negative marginal product of labour."),
        (t[1], "What is 'Minimum Efficient Scale' (MES)?",
         "The smallest plant output rate at which Long-Run Average Cost reaches its minimum",
         ["Zero output", "Maximum monopoly output", "Break-even point at Q=1"],
         "High MES relative to market demand creates natural barriers to entry."),
        (t[1], "How does 'Opportunity Cost' differ from 'Accounting Cost'?",
         "Economic cost includes both explicit accounting outlays AND implicit opportunity costs of owner-supplied capital/time",
         ["Economic cost ignores cash expenses", "Accounting cost includes implicit returns", "They are identical"],
         "Zero economic profit means earning normal risk-adjusted return on capital."),
        (t[1], "What is 'X-Inefficiency' (Harvey Leibenstein)?",
         "Slack and inflated costs above the theoretical minimum cost curve when firms are insulated from competitive pressure (e.g., monopolies/PSUs)",
         ["Mathematical error in Excel", "Externalities in air pollution", "Exchange rate volatility"],
         "Competition disciplines internal managerial slack."),
        (t[1], "A firm with high Fixed Costs and low Variable Costs per unit (e.g., enterprise software, airlines) exhibits:",
         "High Degree of Operating Leverage (DOL)—profits swing sharply with small revenue changes",
         ["Zero break-even volume", "Low operating risk", "Constant profit margins regardless of volume"],
         "High contribution margin ratio amplifies both upside and downturns."),
        (t[1], "What is the 'Expansion Path' in production theory?",
         "The locus of cost-minimizing (K, L) tangency points as output expands while input prices (w, r) remain constant",
         ["A firm's marketing budget", "A supply curve shift", "A monopoly price ceiling"],
         "Traces out the Long-Run Total Cost curve."),
        (t[1], "If a firm's production function exhibits Constant Returns to Scale and input prices are fixed, its LRAC curve is:",
         "Horizontal (flat)",
         ["Steeply downward sloping", "Vertical", "U-shaped"],
         "Doubling output exactly doubles total cost, keeping average cost constant."),
        (t[1], "Why should 'Sunk Costs' be ignored in forward-looking managerial decisions?",
         "They have already been incurred and cannot be recovered regardless of which alternative is chosen now",
         ["Because GAAP forbids recording them", "Because they are always tax-deductible", "Because they equal marginal revenue"],
         "Only incremental future cash flows matter."),
        (t[1], "What is 'Elasticity of Substitution' (sigma) in production?",
         "Percentage change in K/L ratio divided by percentage change in MRTS_LK; measures how easily capital replaces labour",
         ["Always equals 0 for Cobb-Douglas", "Equals price elasticity", "Measures inflation"],
         "Cobb-Douglas has sigma = 1; Leontief fixed-proportions has sigma = 0."),
        (t[1], "When does a firm earn 'Economic Profit' = 0 (Normal Profit)?",
         "When Total Revenue equals Total Economic Cost (explicit + implicit opportunity cost of capital/entrepreneurship)",
         ["When Accounting Profit = 0 and owners earn nothing", "When Marginal Cost = 0", "When Debt = Equity"],
         "Firms stay in the industry happily at zero economic profit."),
        (t[1], "What is 'Cost Complementarity'?",
         "Increasing output of Product A lowers the marginal cost of producing Product B",
         ["Raising wages lowers output", "Higher rent lowers revenue", "Two firms merging to raise prices"],
         "A sufficient condition for economies of scope in multi-product firms."),
        (t[1], "In CVP analysis, what is 'Margin of Safety'?",
         "Actual (or budgeted) sales minus Break-Even sales, showing how far sales can drop before incurring losses",
         ["Total fixed costs", "Gross profit minus tax", "Cash reserve ratio"],
         "Margin of Safety % = (Actual - BEP) / Actual."),

        # pricing_and_market_structures
        (t[2], "What does the Lerner Index L = (P - MC) / P measure?",
         "Degree of monopoly market power; equals 1 / |Ed| at profit maximization",
         ["Inventory turnover", "Tax burden", "Wage share"],
         "L = 0 in perfect competition; higher L signals stronger pricing power."),
        (t[2], "For a monopolist to profitably practice Third-Degree Price Discrimination across two markets (e.g., India vs US, or student vs adult), which rule holds?",
         "MR_1 = MR_2 = MC, charging a HIGHER price in the market with LOWER price elasticity (more inelastic demand)",
         ["Charge higher price to the more elastic group", "Set P_1 = P_2 always", "Allow free resale arbitrage between groups"],
         "Preventing arbitrage/resale across segments is essential."),
        (t[2], "What is 'First-Degree' (Perfect) Price Discrimination?",
         "Charging each buyer their exact maximum willingness-to-pay (reservation price) for every unit, capturing 100% of consumer surplus",
         ["Volume discounts for bulk orders", "Student vs senior citizen discounts", "Uniform monopoly price"],
         "Achieves allocative efficiency (Q where P=MC) while transferring all surplus to seller."),
        (t[2], "What is 'Second-Degree' Price Discrimination?",
         "Self-selection pricing via nonlinear schedules, block tariffs, or versioned tiers (e.g., bulk discounts, Economy vs Business class)",
         ["Personalized AI dynamic pricing per individual", "Charging by age group", "Fixed uniform pricing"],
         "Used when seller cannot observe individual willingness-to-pay directly."),
        (t[2], "In a Two-Part Tariff (e.g., Costco/Amazon Prime membership fee F + per-unit usage price P) for identical consumers, what is the profit-maximizing rule?",
         "Set usage price P = Marginal Cost (MC) to maximize total surplus, and extract the entire consumer surplus via the fixed membership fee F",
         ["Set F = 0 and P = Monopoly Price", "Set P = 0 when MC > 0", "Set F = MC"],
         "Recovers deadweight loss via the fixed entry fee."),
        (t[2], "Why does 'Mixed Bundling' (offering products both individually and as a discounted bundle) often beat pure bundling or unbundled pricing?",
         "It captures heterogeneous valuations when demands for two goods are negatively (or imperfectly) correlated, reducing valuation dispersion",
         ["It doubles marginal cost", "It is banned by economics", "It eliminates fixed costs"],
         "Classic Adams & Yellen insight (e.g., Microsoft Office suite)."),
        (t[2], "In Monopolistic Competition (Chamberlin), what is the 'Excess Capacity Theorem' in long-run equilibrium?",
         "Firms earn zero economic profit where P = LAC, tangent to the downward-sloping demand curve to the LEFT of minimum LAC",
         ["Firms produce at minimum efficient scale", "P = MC in long run", "Firms earn permanent supernormal profits"],
         "Consumers pay slightly higher unit cost in exchange for product variety."),
        (t[2], "What is 'Peak-Load Pricing' (e.g., electricity utilities, ride-hailing)?",
         "Charging peak users MC + full marginal capacity cost while charging off-peak users only marginal operating cost",
         ["Charging off-peak users more than peak users", "Fixed 24x7 flat rates", "Subsidizing peak congestion"],
         "Peak users drive capacity expansion investments."),
        (t[2], "When there is NO external competitive market for an intermediate component transferred from Division A to Division B, what is the optimal Transfer Price?",
         "Division A's Marginal Cost at the optimal combined output level",
         ["Arbitrary 200% markup", "Zero", "Division B's retail price"],
         "Prevents double marginalization inside the integrated firm."),
        (t[2], "What is 'Double Marginalization' in a vertical supply chain?",
         "When both an upstream monopolist manufacturer and a downstream monopolist retailer independently add markups, raising final price and lowering total chain profit",
         ["Two retailers competing via price war", "Paying tax twice", "Selling two products together"],
         "Solved via vertical integration, two-part tariffs, or resale price maintenance."),
        (t[2], "What defines a 'Natural Monopoly'?",
         "Subadditive cost function where a single firm can supply the entire market at lower average cost than two or more competing firms (e.g., water/power grid)",
         ["Ownership of a patent only", "Small mom-and-pop stores", "High variable cost with zero fixed cost"],
         "Typically regulated via price caps or rate-of-return regulation."),
        (t[2], "In a Contestable Market (Baumol), even a monopolist behaves competitively if:",
         "Entry and exit are completely free with zero sunk costs, enabling 'hit-and-run' entry against excess profits",
         ["Sunk costs are huge", "Patents block entry for 20 years", "Government bans new firms"],
         "Potential competition disciplines incumbent pricing."),
        (t[2], "What is 'Predatory Pricing'?",
         "Temporarily pricing below short-run marginal/average variable cost to drive rivals out of business, intending to recoup losses later via monopoly pricing",
         ["Normal clearance sale of perishables", "Economies of scale", "Penetration pricing above MC"],
         "Scrutinized under Section 4 of India's Competition Act, 2002."),
        (t[2], "In Mark-up Pricing P = MC * (1 + m), how does optimal markup relate to price elasticity |Ed|?",
         "Optimal price P = MC / (1 - 1/|Ed|), so markup decreases as demand becomes more elastic",
         ["Markup increases when demand is more elastic", "Markup is independent of elasticity", "P = MC / |Ed|"],
         "Cost-plus rules implicitly reflect demand elasticity."),
        (t[2], "What is 'Limit Pricing'?",
         "An incumbent sets price low enough (below short-run monopoly price) to deter potential rivals from entering the market",
         ["Pricing at infinity", "Government maximum retail price (MRP)", "Auction floor price"],
         "Credible when incumbent holds cost/capacity advantages."),
        (t[2], "Under Perfect Competition in the long run, all surviving firms produce where:",
         "P = MR = LMC = SMC = min LAC = min SAC (both allocative and productive efficiency)",
         ["P > LMC", "MR < P", "LAC is upward sloping"],
         "Free entry and exit drive economic profits to zero."),
        (t[2], "What is 'Deadweight Loss' of monopoly?",
         "Foregone total surplus from mutually beneficial units where consumer willingness-to-pay exceeds MC, which go unproduced because monopoly restricts output",
         ["Monopolist's profit", "Corporate income tax", "Fixed factory cost"],
         "Measured as the triangle between Demand, MC, and Q_monopoly..Q_comp."),
        (t[2], "Why do razor/printer companies use 'Tying / Metering' (cheap hardware, expensive proprietary ink)?",
         "To price-discriminate by usage intensity: heavy users pay more over time while light users aren't priced out",
         ["To lose money intentionally", "Because ink costs more than electronics to build", "To obey antitrust laws"],
         "Metering proxies willingness-to-pay via consumable volume."),
        (t[2], "What is the 'Herfindahl-Hirschman Index' (HHI)?",
         "Sum of squared percentage market shares of all firms in an industry (0 to 10,000), measuring market concentration for merger review",
         ["Average profit margin", "Number of workers squared", "Price elasticity squared"],
         "HHI > 2,500 signals a highly concentrated market."),
        (t[2], "In a 'Two-Sided Platform' (e.g., credit cards, food delivery), why is one side often subsidized below marginal cost?",
         "To build critical mass on the price-sensitive side, creating strong cross-side network effects that allow monetizing the other side",
         ["Bad accounting", "Antitrust charity", "Zero variable cost on both sides"],
         "Cardholders earn rewards while merchants pay MDR."),

        # game_theory_and_oligopoly
        (t[3], "In the Cournot Duopoly model, what is each firm's strategic choice variable?",
         "Output quantity (chosen simultaneously, taking rival's output as given)",
         ["Price (Bertrand)", "Advertising spend only", "Tax rate"],
         "Cournot equilibrium yields price above MC but below monopoly price."),
        (t[3], "What is the 'Bertrand Paradox'?",
         "With homogeneous products, constant identical MC, and no capacity constraints, just TWO firms competing on PRICE drive P = MC and zero economic profit",
         ["Two firms always collude peacefully", "Prices rise to infinity", "Quantities fall to zero"],
         "Resolved in practice by product differentiation, capacity limits (Edgeworth), or repeated interaction."),
        (t[3], "In the Stackelberg Leadership model, why does the first-mover (Leader) earn higher profit than in Cournot?",
         "By credibly committing to a larger output first, the Leader forces the Follower to contract along its downward-sloping reaction function",
         ["Because the Follower exits automatically", "Because demand doubles", "Because MC becomes negative"],
         "Commitment creates strategic asymmetry."),
        (t[3], "What is a 'Nash Equilibrium'?",
         "A strategy profile where every player's chosen strategy is a best response to the strategies chosen by all other players—no one can gain by unilaterally deviating",
         ["The outcome maximizing joint industry profit always", "A dominant strategy only", "A tie score"],
         "Prisoner's Dilemma proves Nash Equilibrium need not be Pareto optimal."),
        (t[3], "In Paul Sweezy's 'Kinked Demand Curve' model of oligopoly, why are prices rigid?",
         "Rivals match price cuts (inelastic lower segment) but ignore price hikes (elastic upper segment), creating a vertical discontinuity in MR",
         ["Government freezes prices", "Demand is perfectly vertical", "MC is infinite"],
         "Small MC shifts within the MR gap leave price and output unchanged."),
        (t[3], "In an infinitely repeated Prisoner's Dilemma, how can firms sustain tacit collusion (folk theorem)?",
         "Using 'Grim Trigger' or 'Tit-for-Tat' punishment strategies when the discount factor delta is sufficiently high (players value future profits)",
         ["Never interacting again", "Playing a one-shot game", "Having 1,000 tiny competitors"],
         "High discount factor makes long-run collusion profits outweigh one-period cheating gain."),
        (t[3], "Why do cartels (like OPEC) tend to be inherently unstable?",
         "Once the cartel raises price above MC, every individual member faces a strong unilateral incentive to secretly overproduce/undercut quota",
         ["Cartel profits are always negative", "Demand is zero", "Fixed costs disappear"],
         "Classic Prisoner's Dilemma enforcement challenge."),
        (t[3], "What makes a threat 'Credible' in a sequential (extensive-form) game?",
         "It must be in the threatening player's best interest to actually carry out if the off-equilibrium node is reached (Subgame Perfect Nash Equilibrium)",
         ["Speaking loudly in media", "Making empty promises", "Ignoring payoffs"],
         "Irreversible capacity investment makes entry-deterrence credible."),
        (t[3], "In George Akerlof's 'Market for Lemons' (1970), what causes market failure?",
         "Asymmetric information before transaction (Adverse Selection): sellers know car quality better than buyers, driving good cars ('peaches') out of the market",
         ["Too many mechanics", "Excessive government warranties", "High fuel taxes"],
         "Warranties, inspections, and brand reputation mitigate adverse selection."),
        (t[3], "How does 'Moral Hazard' differ from 'Adverse Selection'?",
         "Adverse selection is hidden information BEFORE a contract; Moral hazard is hidden/riskier action AFTER a contract is signed (e.g., insured driver drives recklessly)",
         ["Moral hazard occurs before signing", "Adverse selection happens after payout", "They are identical"],
         "Deductibles, co-pays, and performance-linked pay mitigate moral hazard."),
        (t[3], "In Michael Spence's 'Job Market Signaling' model, why does an MBA or degree function as a credible signal of high ability?",
         "Because acquiring the credential is significantly less costly/effortful for high-ability workers than for low-ability workers (single-crossing property)",
         ["Because degrees are free for everyone", "Because employers never verify degrees", "Because schools teach zero skills"],
         "If cost were identical for all types, low types would mimic and destroy the separating equilibrium."),
        (t[3], "What is the 'Principal-Agent Problem' in corporate governance?",
         "Divergence of goals between shareholders (Principals) and hired executives (Agents) under imperfect monitoring, leading to perk consumption or empire-building",
         ["Conflict between two customers", "Dispute between customs and port", "Factory machine breakdown"],
         "Aligned via ESOPs, independent boards, and market for corporate control."),
        (t[3], "In a Sealed-Bid Second-Price (Vickrey) Auction, what is each bidder's dominant strategy?",
         "Bid their exact true private valuation",
         ["Bid 50% of true valuation", "Bid double true valuation", "Bid zero"],
         "Shading bids risks losing a profitable win without lowering the price paid if you win (since you pay the 2nd highest bid)."),
        (t[3], "What is the 'Winner's Curse' in common-value auctions (e.g., oil tracts, 5G spectrum)?",
         "The winning bidder is likely the one who most overestimated the uncertain true value, risking overpayment unless bids are shaded downward",
         ["Winning always yields 100% profit", "Losing bidders pay the fee", "Spectrum stops working"],
         "Rational bidders shade bids below their unconditional value estimate."),
        (t[3], "In 'Backward Induction' for finite sequential games, where do you start solving?",
         "At the final decision nodes (end of the game tree) and work backward to the initial move",
         ["At the first move ignoring later responses", "Randomly in the middle", "Only at tie outcomes"],
         "Finds the Subgame Perfect Nash Equilibrium (SPNE)."),
        (t[3], "What is 'Screening' (Rothschild-Stiglitz) in insurance markets?",
         "The uninformed party (insurer) offers a menu of contracts (high-deductible low-premium vs low-deductible high-premium) so customers self-reveal their risk type",
         ["Denying all policies", "Charging everyone identical rates", "Asking customers to guess"],
         "Achieves separating equilibrium without observing private risk."),
        (t[3], "In a Mixed Strategy Nash Equilibrium, why does a player randomize?",
         "To keep the opponent indifferent between their pure strategies so the opponent cannot exploit predictable behavior",
         ["Because the player forgot the rules", "To guarantee maximum loss", "Only in 1-player games"],
         "Common in penalty kicks, tax audits, and competitive pricing promotions."),
        (t[3], "What is 'Price Leadership' (Barometric or Dominant-Firm) in oligopoly?",
         "One firm announces price changes that rivals tacitly follow without explicit illegal cartel meetings",
         ["Price war to zero", "Random daily discounts", "Government price control"],
         "Dominant firm sets price where residual demand meets its MC."),
        (t[3], "In a 'Centipede Game' solved by backward induction, theoretical SPNE predicts:",
         "Immediate defection at Node 1, even though mutual cooperation yields vastly higher payoffs",
         ["Cooperation until the final node", "Random play", "Infinite growth"],
         "Behavioral experiments show bounded rationality and social preferences sustain cooperation longer."),
        (t[3], "Why is 'Capacity Expansion' an effective Entry Deterrence tool (Dixit)?",
         "Building irreversible sunk capacity lowers the incumbent's post-entry MC, making aggressive output response credible",
         ["It raises incumbent prices", "It shrinks market demand", "It invites rivals in"],
         "Turns an otherwise empty threat into a subgame-perfect commitment."),

        # macroeconomic_environment_for_managers
        (t[4], "In the IS-LM framework, what does 'Crowding Out' mean?",
         "Expansionary fiscal deficit spending raises real interest rates, partially reducing private corporate investment",
         ["Consumers leaving crowded malls", "Central bank cutting repo rate to 0%", "Imports exceeding exports"],
         "Strongest when LM is steep (classical range) and investment is interest-sensitive."),
        (t[4], "When is Monetary Policy maximally effective vs Fiscal Policy maximally effective in the standard IS-LM model?",
         "Monetary policy is strongest when investment is interest-elastic and money demand is interest-inelastic (flat IS, steep LM); Fiscal policy is strongest in a Liquidity Trap (flat LM)",
         ["Fiscal policy is strongest when LM is vertical", "Monetary policy is strongest in a liquidity trap", "Both are always zero"],
         "In a liquidity trap, monetary injection is hoarded without lowering rates further."),
        (t[4], "According to the Taylor Rule, how should a central bank adjust the policy interest rate when inflation rises 1% above target?",
         "Raise the nominal policy rate by MORE than 1% (e.g., 1.5%) so the REAL interest rate rises to cool demand",
         ["Cut nominal rate by 1%", "Raise nominal rate by 0.5%", "Freeze money supply growth at 10%"],
         "The Taylor Principle requires real rates to rise with inflation."),
        (t[4], "What is 'Stagflation'?",
         "Simultaneous occurrence of high inflation, stagnant/slow GDP growth, and high unemployment (typically triggered by an adverse supply shock)",
         ["High growth with falling prices", "Zero inflation and full employment", "Deflationary boom"],
         "Standard demand-stimulus policies worsen inflation, creating a central bank dilemma."),
        (t[4], "Under the Mundell-Fleming model with high capital mobility and a FLOATING exchange rate, which policy is most effective for boosting domestic output?",
         "Monetary Policy (lower rates trigger capital outflow -> currency depreciation -> net export boost)",
         ["Fiscal Policy alone (appreciation crowds out net exports)", "Tariff hikes only", "Neither works"],
         "Under fixed exchange rates, Fiscal Policy is potent while Monetary Policy is tied to the peg."),
        (t[4], "What does an 'Inverted Yield Curve' (10-year G-Sec yield < 2-year yield) historically signal to corporate strategists?",
         "Elevated probability of an upcoming economic slowdown or recession within 6-18 months",
         ["Imminent hyperinflation", "Unstoppable economic boom", "Zero credit risk"],
         "Reflects expectations of future central bank rate cuts due to weakening growth."),
        (t[4], "What is the 'Quantity Theory of Money' identity (MV = PY)?",
         "Money Supply x Velocity = Price Level x Real Output; if V and Y are stable in the long run, money growth drives inflation",
         ["Imports = Exports", "Savings = Consumption", "Tax = Debt"],
         "Friedman: 'Inflation is always and everywhere a monetary phenomenon.'"),
        (t[4], "In India, what is the RBI's Flexible Inflation Targeting (FIT) statutory CPI band?",
         "4% target with a tolerance band of +/- 2% (i.e., 2% to 6%)",
         ["0% to 2%", "6% to 10%", "8% fixed"],
         "Set by the Monetary Policy Committee (MPC) under the amended RBI Act."),
        (t[4], "What is 'Core Inflation' vs 'Headline Inflation'?",
         "Core inflation strips out volatile food and energy prices to reveal underlying persistent demand-side price pressures",
         ["Core measures only vegetables and petrol", "Headline excludes services", "They are identical"],
         "Central banks watch core CPI closely for sticky inflation."),
        (t[4], "What is 'Ricardian Equivalence' in fiscal policy?",
         "Rational taxpayers recognize that debt-financed tax cuts today imply higher taxes tomorrow, so they save the extra income rather than spending it, muting the fiscal multiplier",
         ["Deficits always double GDP", "Imports equal exports", "Interest rates fall to zero"],
         "Requires forward-looking households and perfect credit markets."),
        (t[4], "What is the 'Fiscal Deficit' vs 'Primary Deficit'?",
         "Primary Deficit = Fiscal Deficit minus Interest Payments on past public debt",
         ["Primary Deficit includes principal repayments", "Fiscal Deficit excludes borrowing", "They are identical"],
         "Primary deficit measures current-year discretionary fiscal stance."),
        (t[4], "What is 'Twin Deficits' hypothesis?",
         "A persistent government Fiscal Deficit tends to widen the Current Account (trade) Deficit via higher rates, currency appreciation, or excess domestic absorption",
         ["Two consecutive quarters of negative GDP", "Inflation and deflation together", "Two central banks"],
         "S - I + (T - G) = X - M national income identity."),
        (t[4], "In the RBI's liquidity toolkit, what is the 'Standing Deposit Facility' (SDF)?",
         "A collateral-free floor of the LAF corridor where banks can park excess liquidity with RBI overnight (replaced fixed-rate reverse repo as the floor in 2022)",
         ["A long-term housing loan", "A foreign exchange reserve", "A corporate bond rating"],
         "Corridor: SDF (floor) < Repo (policy rate) < MSF (ceiling)."),
        (t[4], "What is the 'Okun's Law' relationship?",
         "Empirical inverse relationship between cyclical unemployment and the GDP output gap (roughly 1% higher unemployment corresponds to ~2% GDP shortfall)",
         ["Inflation vs money supply", "Tax rate vs tax revenue", "Exports vs tariffs"],
         "Links labour-market slack to macroeconomic output."),
        (t[4], "What does the 'Laffer Curve' illustrate?",
         "Tax revenue initially rises with tax rates, peaks at an optimal rate, and then falls at prohibitive rates due to disincentives and evasion",
         ["Demand vs price", "Inflation vs unemployment", "Risk vs return"],
         "Supply-side rationale for broadening tax bases with moderate rates."),
        (t[4], "In business cycle analysis, which indicator is 'Leading' vs 'Lagging'?",
         "Purchasing Managers' Index (PMI), building permits, and stock indices are Leading; unemployment rate and CPI are typically Lagging",
         ["Unemployment is leading", "Stock market is lagging", "GDP is always daily"],
         "Managers track PMI (>50 expansion) for early capex/inventory decisions."),
        (t[4], "What is 'Quantitative Tightening' (QT)?",
         "Central bank shrinks its balance sheet by letting bond holdings mature without reinvestment or selling assets, draining banking liquidity",
         ["Printing money to buy equities", "Cutting interest rates to zero", "Raising import quotas"],
         "Reverse of Quantitative Easing (QE)."),
        (t[4], "What is 'Phillips Curve' in the short run vs long run?",
         "Downward-sloping trade-off between inflation and unemployment in the short run; vertical at the Natural Rate of Unemployment (NAIRU) in the long run",
         ["Always horizontal", "Vertical in short run and downward in long run", "Links GDP to tariffs"],
         "Friedman-Phelps expectations-augmented Phillips Curve."),
        (t[4], "Why does a 'Balance Sheet Recession' (Richard Koo) resist standard interest-rate cuts?",
         "Over-leveraged firms and households focus on paying down debt ('deleveraging') rather than borrowing even at near-zero interest rates",
         ["Because banks have too much gold", "Because inflation is 50%", "Because exports double"],
         "Requires sustained fiscal stimulus until private balance sheets repair."),
        (t[4], "What is 'Purchasing Power Parity (PPP) GDP' vs 'Nominal USD GDP'?",
         "PPP GDP adjusts for local cost-of-living/price-level differences, better reflecting real domestic purchasing power across nations",
         ["Nominal GDP adjusts for inflation across countries", "PPP uses only gold prices", "They are always identical"],
         "India is #3 globally by PPP GDP while #5 by Nominal USD GDP."),
    ]

    # 80 numeric
    num_items = []
    for i in range(20):
        # Cournot symmetric duopoly: P = A - Q, MC = c -> Q_each = (A - c)/3, P = (A + 2c)/3
        c = 10 + (i % 5) * 2
        k = 12 + i * 3  # divisible by 3 -> A - c = 3*k
        a = c + 3 * k
        q_each = k
        p_eq = (a + 2 * c) // 3
        num_items.append((t[3], f"In a symmetric Cournot duopoly, inverse market demand is P = {a} - Q (where Q = q1 + q2) and both firms have constant MC = Rs {c}. Calculate each firm's equilibrium output q*.", float(q_each), f"Reaction fn: q1 = ({a} - {c} - q2)/2. Solving q1=q2 gives q* = ({a}-{c})/3 = {q_each} units.", 0.0, "units"))
    for i in range(20):
        # Lerner Index & Monopoly Markup: MC = c, |Ed| = e -> P = MC / (1 - 1/e)
        ed_list = [2.0, 2.5, 3.0, 4.0, 5.0]
        ed = ed_list[i % 5]
        mc = 60 + (i // 5) * 30
        p_opt = round(mc / (1.0 - 1.0 / ed), 2)
        num_items.append((t[2], f"A monopolist faces constant marginal cost MC = Rs {mc} and constant price elasticity of demand |Ed| = {ed:.1f}. What is the profit-maximizing price P* in Rs (to 2 decimal places)?", p_opt, f"P* = MC / (1 - 1/|Ed|) = {mc} / (1 - 1/{ed:.1f}) = Rs {p_opt:.2f}.", 0.05, "Rs"))
    for i in range(20):
        # Keynsian spending multiplier: 1 / (1 - c*(1-t) + m) or simple 1 / (1 - MPC)
        mpc_vals = [0.60, 0.75, 0.80, 0.50]
        mpc = mpc_vals[i % 4]
        mult = round(1.0 / (1.0 - mpc), 2)
        dg = 100 + (i // 4) * 50
        dy = round(dg * mult, 2)
        num_items.append((t[4], f"In a closed economy without taxes, Marginal Propensity to Consume (MPC) is {mpc:.2f}. If government autonomous spending increases by Rs {dg} crore, what is the resulting increase in equilibrium GDP (in Rs crore)?", dy, f"Multiplier = 1 / (1 - {mpc:.2f}) = {mult:.2f}. Delta Y = {dg} x {mult:.2f} = Rs {dy:.2f} crore.", 0.1, "Rs Cr"))
    for i in range(20):
        # Cobb-Douglas output & DOL
        if i % 2 == 0:
            ebit = 200 + (i // 2) * 50
            fc = 300 + (i // 2) * 50
            cm = ebit + fc
            dol = round(cm / ebit, 2)
            num_items.append((t[1], f"A firm generates Contribution Margin of Rs {cm} lakh and EBIT of Rs {ebit} lakh (Fixed Costs = Rs {fc} lakh). Calculate its Degree of Operating Leverage (DOL) (to 2 decimal places).", dol, f"DOL = Contribution Margin / EBIT = {cm} / {ebit} = {dol:.2f}.", 0.02, "x"))
        else:
            # Break-even units
            fc = 400000 + (i // 2) * 100000
            p = 1500
            vc = 1000
            bep = fc // (p - vc)
            num_items.append((t[1], f"A manufacturing division has fixed costs of Rs {fc:,}, unit selling price Rs {p}, and unit variable cost Rs {vc}. Compute the break-even volume in units.", float(bep), f"BEP = {fc:,} / ({p} - {vc}) = {bep} units.", 0.0, "units"))

    multi_items = [
        (t[2], "Which conditions are necessary for a firm to successfully execute Third-Degree Price Discrimination?",
         ["Firm possesses market power (downward-sloping demand)", "Segments have different price elasticities of demand", "Resale/arbitrage between segments can be prevented"],
         ["Perfectly homogeneous zero-margin competition"], "Market power, distinct elasticities, and no arbitrage are mandatory."),
        (t[3], "Which mechanisms mitigate Principal-Agent Moral Hazard in corporations?",
         ["Performance-linked equity / stock options", "Independent audit committees", "Credible threat of hostile takeover"],
         ["Guaranteeing 100% fixed pay regardless of profit"], "Incentive alignment and monitoring curb agency loss."),
        (t[1], "Which factors create Economies of Scale in the Long-Run Average Cost curve?",
         ["Specialization of labour and management", "Spreading indivisible fixed R&D/software costs", "Bulk procurement discounts and geometric container volume"],
         ["Managerial bureaucracy and communication breakdown"], "Bureaucracy causes diseconomies of scale."),
        (t[4], "Which tools belong to the RBI's Quantitative (general) Monetary Policy instruments?",
         ["Repo Rate and SDF adjustments", "Cash Reserve Ratio (CRR)", "Open Market Operations (OMO)"],
         ["Import customs HS tariff rates"], "Customs tariffs are fiscal/trade policy."),
        (t[0], "Which statements accurately describe Elasticity of Demand?",
         ["Inelastic demand (|Ed| < 1) implies higher price raises total revenue", "More close substitutes increase |Ed|", "Necessities tend to have lower |Ed| than luxuries"],
         ["Linear demand curves have constant elasticity everywhere"], "Slope is constant on linear demand, elasticity varies."),
    ]

    def scen(i):
        top = t[i % 5]
        v = i // 5
        if top == t[0]:
            p1, p2 = 100, 120 + (v % 4) * 5
            q1, q2 = 1000, 800 - (v % 4) * 40
            # arc elasticity = ((q2-q1)/(q2+q1)) / ((p2-p1)/(p2+p1))
            ed = round(((q2 - q1) / (q2 + q1)) / ((p2 - p1) / (p2 + p1)), 2)
            return (top, f"Demand Case #{v+1}: Price rises from Rs {p1} to Rs {p2}, and quantity falls from {q1} to {q2} units. Using the Midpoint (Arc) Elasticity formula, what is the price elasticity of demand?", f"{ed:.2f}", [f"{round(-ed, 2):.2f}", f"{round(ed * 2, 2):.2f}", "-0.10"], f"Arc Ed = (({q2-q1})/{q2+q1}) / (({p2-p1})/{p2+p1}) = {ed:.2f}.")
        elif top == t[1]:
            units = 10 + v
            vc_total = 2000 + v * 150
            fc = 1000 + v * 100
            atc = round((vc_total + fc) / units, 2)
            return (top, f"Cost Schedule #{v+1}: At Q = {units} units, Total Variable Cost is Rs {vc_total} and Total Fixed Cost is Rs {fc}. What is Average Total Cost (ATC) per unit?", f"Rs {atc:.2f}", [f"Rs {round(vc_total/units, 2):.2f}", f"Rs {round(fc/units, 2):.2f}", f"Rs {vc_total+fc}"], f"ATC = ({vc_total} + {fc}) / {units} = Rs {atc:.2f}.")
        elif top == t[2]:
            wtp_a = 800 + v * 10
            wtp_b = 400
            return (top, f"Bundling Case #{v+1}: Segment 1 values Software at Rs {wtp_a} and Support at Rs {wtp_b}. Segment 2 values Software at Rs {wtp_b} and Support at Rs {wtp_a}. With zero MC, what single Pure Bundle price maximizes revenue across both equal-sized segments?", f"Rs {wtp_a + wtp_b}", [f"Rs {wtp_a}", f"Rs {wtp_b}", f"Rs {2*(wtp_a+wtp_b)}"], f"Both segments value the bundle identically at {wtp_a}+{wtp_b} = Rs {wtp_a+wtp_b}, capturing 100% surplus.")
        elif top == t[3]:
            pay = 10 + v
            return (top, f"Game Matrix #{v+1}: Two airlines choose High Fare or Low Fare. If both choose High, each earns Rs {pay*2} Cr. If one undercuts to Low while rival holds High, undercutter earns Rs {pay*3} Cr and rival earns Rs {pay//2} Cr. If both choose Low, each earns Rs {pay} Cr. What is the Nash Equilibrium?", "Both airlines choose Low Fare (earning Rs " + str(pay) + " Cr each)", ["Both choose High Fare", "One High, one Low", "No Nash equilibrium exists"], "Low Fare strictly dominates High Fare for both players (Prisoner's Dilemma).")
        else:
            nom = 7 + (v % 5)
            inf = 4 + (v % 3)
            real_r = nom - inf
            return (top, f"Macro Environment #{v+1}: 1-year Treasury yield is {nom}% and expected CPI inflation is {inf}%. Using the approximate Fisher equation, what is the ex-ante real interest rate?", f"{real_r}%", [f"{nom + inf}%", f"{nom}%", f"{-real_r}%"], f"Real rate ~ Nominal ({nom}%) - Expected Inflation ({inf}%) = {real_r}%.")

    return _pack("MBA-ME", "managerial_economics", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 2. Accounting for Managers (accounting_for_managers)
# ---------------------------------------------------------------------------
def _accounting_for_managers_sets():
    t = [
        "financial_statements_and_analysis",
        "ratio_analysis",
        "cash_flow_and_fund_flow",
        "cost_volume_profit",
        "budgeting_and_variance_analysis",
        "ind_as_fundamentals",
    ]
    specs = [
        ("Schedule III Balance Sheet & P&L", "Asset/Liability Classification & Revenue Recognition", t[0]),
        ("Accrual Accounting & Working Capital", "Deferred Revenue, Prepaids, Provisions & Contingent Liabilities", t[0]),
        ("Liquidity & Solvency Ratios", "Current, Quick, Debt-Equity & Interest Coverage", t[1]),
        ("DuPont 3-Step & 5-Step ROE Decomposition", "Net Margin, Asset Turnover & Equity Multiplier", t[1]),
        ("Efficiency & Valuation Multiples", "Cash Conversion Cycle, ROIC, EV/EBITDA & P/E", t[1]),
        ("Cash Flow Statement (Ind AS 7)", "Operating (Indirect), Investing & Financing Flows", t[2]),
        ("Free Cash Flow (FCFF & FCFE)", "Capex, Working Capital Changes & Quality of Earnings", t[2]),
        ("Cost Classification & Job/Process Costing", "Prime, Conversion, Overheads & ABC Costing", t[3]),
        ("CVP, Break-Even & Relevant Costing", "Multi-Product Mix, Limiting Factor & Special Orders", t[3]),
        ("Marginal vs Absorption Costing", "Fixed Overhead Absorption & Profit Reconciliation", t[3]),
        ("Master Budget & Flexible Budgeting", "Static vs Flexible Budgets & Zero-Based Budgeting", t[4]),
        ("Direct Material & Labour Variances", "Price, Usage, Mix, Yield, Rate & Efficiency Variances", t[4]),
        ("Overhead Variances & Responsibility Accounting", "Cost, Profit & Investment Centers (ROI vs EVA)", t[4]),
        ("Ind AS 115: Revenue from Contracts", "5-Step Model, Performance Obligations & Bundled Contracts", t[5]),
        ("Ind AS 116: Leases Accounting", "ROU Asset, Lease Liability & EBITDA/Leverage Impact", t[5]),
        ("Ind AS 109 & 36: Financial Instruments & Impairment", "ECL Model, Fair Value Hierarchy & Goodwill Impairment", t[5]),
        ("Ind AS 2, 16 & 38: Inventory, PPE & Intangibles", "NRV, Revaluation, Component Depreciation & R&D", t[5]),
        ("Earnings Management & Forensic Red Flags", "Channel Stuffing, Capitalizing Opex & Beneish M-Score", t[0]),
        ("Segment Reporting & Consolidated Financials", "Ind AS 108, Non-Controlling Interest & Goodwill", t[5]),
        ("Integrated Financial Statement Case", "Cross-Statement Linkage & Managerial Decision", t[1]),
    ]

    concepts = [
        (t[0], "Under Companies Act 2013 Schedule III, where are 'Short-Term Borrowings' (e.g., cash credit / working capital demand loan) disclosed?",
         "Current Liabilities", ["Non-Current Liabilities", "Shareholders' Funds", "Contingent Liabilities"],
         "Payable on demand or within 12 months."),
        (t[0], "What is the accounting distinction between a 'Provision' and a 'Contingent Liability' (Ind AS 37)?",
         "A Provision is a present obligation with probable outflow that can be reliably estimated (recognized on Balance Sheet); a Contingent Liability is possible or unmeasurable (disclosed in Notes only)",
         ["Both are recognized as revenue", "Contingent liabilities are booked on Balance Sheet", "Provisions are never disclosed"],
         "Ind AS 37 sets >50% probability threshold for Provisions."),
        (t[0], "Which forensic red flag suggests aggressive 'Channel Stuffing'?",
         "Sudden Q4 revenue spike accompanied by surging Accounts Receivable (rising DSO) and rising post-quarter sales returns",
         ["Falling inventory and rising operating cash flow", "Lower DSO and higher cash", "Higher R&D expense"],
         "Operating cash flow lagging net income is a classic earnings-quality warning."),
        (t[0], "Why does capitalizing routine operating repairs as PPE artificially inflate current-year EBITDA and Net Income?",
         "It shifts immediate P&L expense onto the Balance Sheet as an asset, spreading cost over future depreciation below EBITDA",
         ["It doubles cash outflow", "It lowers net profit", "It eliminates depreciation"],
         "Famous WorldCom accounting fraud mechanism."),
        (t[1], "In the 3-step DuPont identity, Return on Equity (ROE) equals:",
         "Net Profit Margin x Total Asset Turnover x Financial Leverage (Equity Multiplier)",
         ["Gross Margin x Current Ratio x Debt Ratio", "EBIT / Sales x Sales / Debt", "ROA / Leverage"],
         "Separates profitability, asset efficiency, and leverage."),
        (t[1], "When ROA (after-tax) exceeds the after-tax cost of debt, increasing financial leverage will:",
         "Increase ROE (positive financial leverage), though increasing financial risk",
         ["Decrease ROE", "Leave ROE unchanged", "Eliminate interest coverage"],
         "Positive spread magnifies returns to equity holders."),
        (t[1], "Why is EV / EBITDA often preferred over P/E when comparing firms across countries with different capital structures?",
         "Enterprise Value includes debt + equity, and EBITDA is pre-interest, pre-tax, pre-depreciation, neutralizing leverage and tax/depreciation policy differences",
         ["EBITDA equals cash flow always", "P/E ignores share price", "EV ignores debt"],
         "Essential for M&A and capital-intensive comparables."),
        (t[1], "What does Return on Invested Capital (ROIC) measure?",
         "NOPAT (EBIT x (1 - Tax Rate)) / Invested Capital (Total Debt + Equity - Non-operating Cash)",
         ["Net Income / Sales", "Cash / Current Liabilities", "Dividends / Market Cap"],
         "Value is created only when ROIC > WACC."),
        (t[2], "Under Ind AS 7 (Statement of Cash Flows), how are 'Interest Paid' and 'Dividends Paid' classified for a non-financial corporate?",
         "Financing Activities (whereas Interest/Dividends Received are Investing Activities)",
         ["Both are Operating Activities under Ind AS 7", "Dividends Paid are Investing", "Interest Paid is ignored"],
         "Unlike US GAAP where interest paid is Operating, Ind AS 7 mandates Financing for non-financial firms."),
        (t[2], "When preparing Operating Cash Flow via the Indirect Method, how is an INCREASE in Accounts Receivable treated?",
         "Subtracted from Net Profit (since credit sales boosted profit without yet collecting cash)",
         ["Added to Net Profit", "Classified under Financing", "Ignored"],
         "Increase in non-cash current asset = cash outflow; increase in current liability = cash inflow."),
        (t[2], "What is the formula for Free Cash Flow to the Firm (FCFF) starting from EBIT?",
         "EBIT(1 - t) + Depreciation/Amortization - Capex - Change in Net Working Capital",
         ["Net Income + Dividends - Debt", "EBITDA - Interest only", "Sales - COGS"],
         "FCFF is cash available to all capital providers (debt + equity)."),
        (t[2], "What is 'Quality of Earnings Ratio'?",
         "Cash Flow from Operations (CFO) / Net Income (healthy firms typically show >= 1.0 over time)",
         ["Gross Profit / Net Profit", "Audit Fee / Revenue", "Debt / Equity"],
         "Persistent CFO < Net Income signals aggressive accruals."),
        (t[3], "When a factory faces a single binding resource constraint (e.g., machine hours), how should products be prioritized?",
         "Rank by Contribution Margin PER UNIT OF THE LIMITING FACTOR (e.g., Rs per machine hour), not per unit of product",
         ["Rank by highest selling price", "Rank by lowest variable cost", "Produce equal quantities"],
         "Maximizes total contribution from the scarce bottleneck."),
        (t[3], "How does reported Net Profit differ between Absorption Costing and Marginal (Variable) Costing when Inventory INCREASES during the period?",
         "Absorption Costing reports HIGHER profit because part of current-period Fixed Manufacturing Overhead is deferred in ending inventory on the Balance Sheet",
         ["Marginal Costing reports higher profit", "Both report identical profit always", "Absorption writes off fixed cost twice"],
         "Difference = Change in Inventory units x Fixed Mfg Overhead rate per unit."),
        (t[3], "In Activity-Based Costing (ABC), what is a 'Cost Driver'?",
         "The underlying activity factor (e.g., machine setups, POs processed, inspections) that causes a cost pool's consumption",
         ["Direct labour hours only", "CEO salary", "Sales tax rate"],
         "ABC corrects cross-subsidization where high-volume simple products over-absorb overhead of low-volume complex products."),
        (t[4], "Why must variance analysis compare Actual Results against a FLEXIBLE Budget rather than the original Static Master Budget?",
         "A Flexible Budget adjusts allowed costs to the ACTUAL output volume achieved, separating volume effects from genuine price/efficiency performance",
         ["Static budgets ignore revenue", "Flexible budgets hide all losses", "Static budgets are illegal"],
         "Comparing actual cost of 12,000 units to a static budget for 10,000 units is apples-to-oranges."),
        (t[4], "What is 'Zero-Based Budgeting' (ZBB)?",
         "Requiring every department to justify all expenses from zero each cycle based on cost-benefit rather than incrementing last year's baseline",
         ["Setting all salaries to zero", "Ignoring fixed costs", "Never changing budgets"],
         "Eliminates legacy budget bloat."),
        (t[4], "Why does 'Economic Value Added' (EVA = NOPAT - WACC x Capital Employed) often outperform ROI for divisional performance evaluation?",
         "ROI can induce managers to reject projects earning above WACC (say 15% when WACC is 11%) if their division currently earns 20%; EVA rewards all positive-NPV capital deployment",
         ["EVA ignores cost of capital", "ROI uses cash flows only", "EVA penalizes growth"],
         "Residual income / EVA aligns divisional managers with firm value."),
        (t[5], "Under Ind AS 115, what is the 5-step revenue recognition model?",
         "Identify contract -> Identify distinct performance obligations -> Determine transaction price -> Allocate price to obligations -> Recognize revenue when/as each obligation is satisfied",
         ["Recognize 100% cash received immediately", "Record revenue only when factory starts", "Ignore multi-element bundles"],
         "Telecom/software bundles (handset + 2-yr service) allocate price by standalone selling prices."),
        (t[5], "Under Ind AS 116 (Leases), what is the impact on EBITDA and Debt-to-Equity when an airline switches from old operating-lease accounting to ROU accounting?",
         "EBITDA increases (lease rent replaced by Depreciation + Interest below EBITDA) AND reported Debt/Assets increase (Lease Liability on Balance Sheet)",
         ["EBITDA decreases and Debt falls", "No balance sheet impact", "Revenue doubles"],
         "Crucial adjustment in credit and valuation multiples."),
        (t[5], "Under Ind AS 2, how must Inventories be valued?",
         "At the LOWER of Cost and Net Realizable Value (NRV)",
         ["At highest market selling price", "At replacement cost even if higher", "At historical cost forever"],
         "Note: LIFO is strictly prohibited under Ind AS 2 / IFRS."),
        (t[5], "Under Ind AS 36, how is Goodwill from an acquisition tested?",
         "Not amortized; tested annually (or upon impairment triggers) by comparing CGU carrying amount against Recoverable Amount (higher of Fair Value less costs of disposal and Value in Use)",
         ["Amortized straight-line over 5 years", "Revalued upward every year", "Written off immediately to revenue"],
         "Goodwill impairment losses cannot be reversed later."),
        (t[5], "Under Ind AS 38 (Intangible Assets), how are Research phase vs Development phase expenditures treated?",
         "Research expenditure is expensed as incurred; Development expenditure is capitalized ONLY if all 6 technical/commercial feasibility criteria are met",
         ["Both are always capitalized", "Both are always expensed", "Research is capitalized as Goodwill"],
         "Prevents premature capitalization of speculative R&D."),
        (t[5], "Under Ind AS 109, how does the 'Expected Credit Loss' (ECL) impairment model differ from the old incurred-loss model?",
         "Requires forward-looking provisioning for expected credit losses (12-month or lifetime ECL) at initial recognition rather than waiting for an actual default event",
         ["Ignores credit risk until bankruptcy", "Eliminates bad debt reserves", "Applies only to cash"],
         "Transformed bank and corporate receivable provisioning."),
        (t[5], "In Ind AS 113 Fair Value Hierarchy, what are Level 1, Level 2, and Level 3 inputs?",
         "Level 1: Quoted prices in active markets; Level 2: Observable market inputs (similar assets/yield curves); Level 3: Unobservable model assumptions",
         ["Level 1 is management guesses", "Level 3 is NYSE stock quotes", "Levels measure audit fees"],
         "Level 3 valuations require extensive sensitivity disclosures."),
    ]
    # Note: 25 concepts above -> let's pad concepts to 100 or let scenario_fn handle 400 - 165 = 235? Better: keep clean math: 25 concepts + 80 numeric + 60 multi + 235 scenarios = 400!
    # _pack uses len(concepts) + len(num_items) + 60 + rem = 400, so any number of concepts works cleanly!

    num_items = []
    # 20 DuPont / ROE / ROIC
    for i in range(20):
        npm = round(0.06 + (i % 5) * 0.02, 2)      # 6%..14%
        at = round(1.2 + (i // 5) * 0.3, 2)        # 1.2..2.1
        em = round(1.5 + (i % 4) * 0.25, 2)        # 1.5..2.25
        roe_pct = round(npm * at * em * 100.0, 2)
        num_items.append((t[1], f"Using the 3-step DuPont model, a company has Net Profit Margin = {npm*100:.0f}%, Asset Turnover = {at:.2f}x, and Equity Multiplier = {em:.2f}x. Compute Return on Equity (ROE) in % (to 2 decimal places).", roe_pct, f"ROE = {npm*100:.0f}% x {at:.2f} x {em:.2f} = {roe_pct:.2f}%.", 0.05, "%"))
    # 20 FCFF / Cash Flow
    for i in range(20):
        ebit = 500 + i * 40
        tax = 0.25
        dep = 80 + (i % 4) * 20
        capex = 120 + (i % 5) * 20
        dnwc = 30 + (i % 3) * 15
        fcff = round(ebit * (1 - tax) + dep - capex - dnwc, 2)
        num_items.append((t[2], f"A firm reports EBIT = Rs {ebit} Cr, Tax Rate = 25%, Depreciation = Rs {dep} Cr, Capex = Rs {capex} Cr, and Increase in Net Working Capital = Rs {dnwc} Cr. Calculate Free Cash Flow to the Firm (FCFF) in Rs Cr.", fcff, f"FCFF = {ebit}(0.75) + {dep} - {capex} - {dnwc} = Rs {fcff:.2f} Cr.", 0.05, "Rs Cr"))
    # 20 Material / Labour Variances
    for i in range(20):
        sp = 50 + (i % 5) * 5
        ap = sp + (3 if i % 2 == 0 else -2)
        aq = 1000 + i * 100
        mpv = (sp - ap) * aq   # positive = Favorable, negative = Adverse
        num_items.append((t[4], f"Standard material price is Rs {sp}/kg. Actual price paid is Rs {ap}/kg for actual quantity purchased/used of {aq} kg. Compute the Material Price Variance in Rs (enter negative for Adverse, positive for Favorable).", float(mpv), f"MPV = (SP - AP) x AQ = ({sp} - {ap}) x {aq} = Rs {mpv}.", 0.0, "Rs"))
    # 20 Absorption vs Marginal Profit & Limiting Factor
    for i in range(20):
        if i % 2 == 0:
            open_inv = 200
            close_inv = 500 + (i // 2) * 50
            fmo_rate = 40
            diff = (close_inv - open_inv) * fmo_rate
            num_items.append((t[3], f"Opening inventory is {open_inv} units and closing inventory is {close_inv} units. Fixed manufacturing overhead absorption rate is Rs {fmo_rate}/unit. By how much (in Rs) does Absorption Costing profit exceed Marginal Costing profit?", float(diff), f"Profit diff = ({close_inv} - {open_inv}) x {fmo_rate} = Rs {diff:,}.", 0.0, "Rs"))
        else:
            cm_unit = 300 + (i // 2) * 50
            hrs = 2 + (i % 3)
            cm_hr = round(cm_unit / hrs, 2)
            num_items.append((t[3], f"Product Z yields a Contribution Margin of Rs {cm_unit}/unit and requires {hrs} scarce machine hours per unit. Compute the Contribution Margin per bottleneck machine hour in Rs.", cm_hr, f"CM/hr = {cm_unit} / {hrs} = Rs {cm_hr:.2f}.", 0.02, "Rs/hr"))

    multi_items = [
        (t[2], "Which adjustments are ADDED back to Net Profit when computing Cash Flow from Operating Activities (Indirect Method)?",
         ["Depreciation and amortization expense", "Increase in Accounts Payable", "Loss on sale of fixed assets"],
         ["Increase in Accounts Receivable"], "Non-cash expenses and working-capital liability increases are added back."),
        (t[5], "Under Ind AS 116, recognizing a long-term office lease on the Balance Sheet creates which effects compared to old operating lease rules?",
         ["Recognizes a Right-of-Use (ROU) Asset and Lease Liability", "Increases reported EBITDA", "Splits lease expense into Depreciation + Finance Cost"],
         ["Reduces reported Total Debt"], "Reported debt increases due to Lease Liability."),
        (t[1], "Which ratios measure a firm's Long-Term Solvency and Debt-Service Capacity?",
         ["Debt-to-Equity Ratio", "Interest Coverage Ratio (EBIT / Interest)", "Debt Service Coverage Ratio (DSCR)"],
         ["Inventory Turnover Ratio"], "Inventory turnover measures operational efficiency."),
        (t[3], "Which costs are RELEVANT in a short-run special-order pricing decision with spare capacity?",
         ["Incremental direct material and labour", "Incremental variable overhead", "Opportunity cost of any displaced regular sales"],
         ["Historical sunk R&D and unavoidable fixed rent"], "Only incremental future cash flows and opportunity costs are relevant."),
        (t[4], "Which components form the Total Direct Labour Variance?",
         ["Direct Labour Rate Variance", "Direct Labour Efficiency Variance", "Idle Time Variance (when isolated)"],
         ["Sales Volume Variance"], "Labour rate and efficiency reconcile actual vs standard labour cost."),
    ]

    def scen(i):
        top = t[i % 6]
        v = i // 6
        if top == t[0]:
            ebitda = 400 + v * 25
            dep = 60
            int_exp = 40 + (v % 4) * 10
            ebit = ebitda - dep
            icr = round(ebit / int_exp, 2)
            return (top, f"Credit Analysis #{v+1}: EBITDA = Rs {ebitda} Cr, Depreciation = Rs {dep} Cr, Interest Expense = Rs {int_exp} Cr. What is the Interest Coverage Ratio (EBIT / Interest)?", f"{icr:.2f}x", [f"{round(ebitda/int_exp, 2):.2f}x", f"{round(int_exp/ebit, 2):.2f}x", "1.00x"], f"EBIT = {ebitda} - {dep} = {ebit}. ICR = {ebit}/{int_exp} = {icr:.2f}x.")
        elif top == t[1]:
            dio = 45 + v
            dso = 35 + (v % 5) * 3
            dpo = 40 + (v % 4) * 2
            ccc = dio + dso - dpo
            return (top, f"Working Capital Case #{v+1}: DIO = {dio} days, DSO = {dso} days, DPO = {dpo} days. What is the Cash Conversion Cycle?", f"{ccc} days", [f"{ccc + 12} days", f"{ccc + 28} days", f"{max(5, ccc - 15)} days"], f"CCC = {dio} + {dso} - {dpo} = {ccc} days.")
        elif top == t[2]:
            ebit = 100 + v * 15
            cfo = 40 + (v % 5) * 10
            ni = 80 + v * 10
            qoe = round(cfo / ni, 2)
            return (top, f"Forensic Screen #{v+1}: A firm reports Net Income = Rs {ni} Cr and CFO = Rs {cfo} Cr. What is its Quality of Earnings (CFO/NI) ratio and implication?", f"{qoe:.2f} (< 1.0; weak cash backing, inspect receivables/accruals)", [f"{round(ni/cfo, 2):.2f} (strong cash backing)", "1.50 (conservative accounting)", "0.00"], f"CFO/NI = {cfo}/{ni} = {qoe:.2f} < 1 signals accruals outpacing cash.")
        elif top == t[3]:
            sp = 500
            vc = 300 + (v % 5) * 10
            offer = 340 + (v % 4) * 15
            cm = offer - vc
            dec = f"Accept (adds Rs {cm}/unit contribution toward fixed costs)" if cm > 0 else f"Reject (loses Rs {-cm}/unit)"
            return (top, f"Special Order #{v+1}: With idle capacity, normal price is Rs {sp}, variable cost is Rs {vc}/unit. An export buyer offers Rs {offer}/unit. What should the manager decide?", dec, ["Reject because Rs " + str(offer) + " < normal price Rs 500", "Accept only if fixed costs drop to zero", "Indifferent"], f"Incremental contribution = {offer} - {vc} = Rs {cm}/unit.")
        elif top == t[4]:
            sq = 2000 + v * 100
            aq = 2200 + v * 100
            sp = 25
            usage_var = (sq - aq) * sp
            return (top, f"Variance Review #{v+1}: Standard qty for actual output is {sq} kg, actual qty used is {aq} kg, standard price is Rs {sp}/kg. What is the Material Usage Variance?", f"Rs {abs(usage_var):,} Adverse", [f"Rs {abs(usage_var):,} Favorable", "Rs 0", f"Rs {sq * sp:,} Favorable"], f"MUV = ({sq} - {aq}) x {sp} = {usage_var} (Adverse since AQ > SQ).")
        else:
            cases = [
                ("10-year equipment lease signed; asset life 12 yrs", "Recognize ROU Asset and Lease Liability under Ind AS 116"),
                ("Telecom sells 1-year plan + free phone for Rs 12,000 upfront", "Allocate Rs 12,000 across handset & service via standalone prices (Ind AS 115)"),
                ("Inventory cost Rs 100/unit; expected selling price Rs 92, selling cost Rs 5", "Write down inventory to NRV of Rs 87/unit (Ind AS 2)"),
                ("Ongoing lawsuit with 70% probability of losing Rs 50 lakh", "Recognize Rs 50 lakh Provision on Balance Sheet (Ind AS 37)"),
            ]
            qs, ans = cases[v % 4]
            others = [a for _, a in cases if a != ans]
            return (top, f"Ind AS Advisory #{v+1}: {qs}. What is the required accounting treatment?", ans, others, f"Required per Ind AS: {ans}.")

    return _pack("MBA-AFM", "accounting_for_managers", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 3. Business Statistics & Quantitative Methods (quantitative_methods)
# ---------------------------------------------------------------------------
def _quantitative_methods_sets():
    t = [
        "probability_and_distributions",
        "sampling_and_hypothesis_testing",
        "regression_and_correlation",
        "linear_programming_and_decision_theory",
        "quantitative_aptitude_catcmat_style",
        "data_interpretation_and_logical_reasoning",
    ]
    specs = [
        ("Conditional Probability & Bayes' Theorem", "Posterior Risk Updating & Total Probability", t[0]),
        ("Discrete Distributions: Binomial & Poisson", "Arrival Rates, Defect Probabilities & Expected Value", t[0]),
        ("Continuous Distributions: Normal & Exponential", "Z-Scores, Empirical Rule & Inter-Arrival Times", t[0]),
        ("Sampling & Central Limit Theorem", "Sampling Error, Finite Population Correction & Sample Size", t[1]),
        ("Hypothesis Testing: Z, t & Power", "Type I/II Errors, p-Values & Confidence Intervals", t[1]),
        ("ANOVA & Chi-Square Tests", "F-Ratio, Contingency Independence & Goodness-of-Fit", t[1]),
        ("Simple & Multiple Linear Regression", "OLS Assumptions, Adjusted R-Squared & VIF", t[2]),
        ("Logistic Regression & Diagnostics", "Log-Odds, Heteroscedasticity & Residual Plots", t[2]),
        ("Linear Programming: Formulation & Graphical", "Feasible Region, Corner Points & Binding Constraints", t[3]),
        ("Simplex, Duality & Sensitivity Analysis", "Shadow Prices, Reduced Cost & Allowable Ranges", t[3]),
        ("Transportation & Assignment Problems", "Vogel's Approximation, MODI & Hungarian Method", t[3]),
        ("Decision Theory: EMV, EVPI & Decision Trees", "Maximin, Maximax, Minimax Regret & Bayes Risk", t[3]),
        ("CAT Quant: Ratios, Mixtures & Percentages", "Successive Changes, Weighted Averages & Alligation", t[4]),
        ("CAT Quant: Profit, Loss, SI/CI & Time-Work", "Effective Rates, Pipe-Cistern & Relative Speed", t[4]),
        ("CAT Quant: Permutations, Combinations & Progressions", "Arrangements, AP/GP & Modular Arithmetic", t[4]),
        ("DI: Multi-Year Financial Tables & Growth", "CAGR, YoY Share Shifts & Index Bases", t[5]),
        ("DI: Stacked Bars, Pie Charts & Scatter Plots", "Market Share Concentration & Outlier Reading", t[5]),
        ("LR: Arrangement, Scheduling & Syllogisms", "Circular/Linear Seating & Conditional Deduction", t[5]),
        ("LR: Games, Tournaments & Network Flows", "Knockout/Round-Robin Points & Max Flow Paths", t[5]),
        ("MBA Quantitative Capstone", "Integrated Analytics, OR & Probability Cases", t[3]),
    ]

    concepts = [
        (t[0], "What does Bayes' Theorem compute in managerial risk analysis?",
         "Posterior probability P(Event | New Evidence) by updating prior probabilities with likelihoods",
         ["Simple arithmetic mean", "Correlation between two variables", "Linear regression slope"],
         "Essential in credit scoring, medical testing, and oil exploration."),
        (t[0], "When can a Binomial(n, p) distribution be accurately approximated by Poisson(lambda = np)?",
         "When n is large (e.g., >= 20) and p is small (e.g., <= 0.05)",
         ["When p = 0.5 and n = 4", "When variance > mean", "When events are strictly dependent"],
         "In Poisson, mean equals variance = lambda."),
        (t[0], "What is the 'Memoryless Property' of the Exponential distribution?",
         "P(T > s + t | T > s) = P(T > t): remaining waiting time does not depend on how long you have already waited",
         ["Mean equals zero", "All values are negative", "Variance equals zero"],
         "Holds uniquely for Exponential (continuous) and Geometric (discrete)."),
        (t[1], "What does the Central Limit Theorem (CLT) guarantee?",
         "For sufficiently large sample size n (typically >= 30), the sampling distribution of the sample mean X-bar approaches a Normal distribution regardless of population shape",
         ["The population itself becomes Normal", "Sample variance becomes zero", "p-value is always < 0.05"],
         "Standard Error = sigma / sqrt(n)."),
        (t[1], "What is the exact relationship between Type I error (alpha), Type II error (beta), and Statistical Power?",
         "Power = 1 - beta (probability of correctly rejecting a false null hypothesis); lowering alpha without raising n increases beta",
         ["Power = alpha + beta", "Alpha = 1 - beta", "Type I error is failing to reject a false null"],
         "Increasing sample size n reduces both Type II error and standard error."),
        (t[1], "What does a p-value = 0.018 represent?",
         "Assuming the null hypothesis is true, the probability of observing a test statistic at least as extreme as the sample result is 1.8%",
         ["Probability that H0 is true is 1.8%", "Effect size is 1.8%", "98.2% of data are outliers"],
         "At alpha = 0.05, p = 0.018 leads to rejecting H0."),
        (t[1], "When testing whether a categorical variable (e.g., Region) is independent of another (e.g., Brand Choice), which test is used?",
         "Chi-Square Test of Independence",
         ["One-sample Z-test", "Paired t-test", "Simple linear regression"],
         "Compares observed vs expected cell frequencies."),
        (t[1], "Why use One-Way ANOVA instead of running 10 separate pairwise t-tests across 5 marketing treatments?",
         "Multiple pairwise t-tests inflate the family-wise Type I error rate dramatically; ANOVA tests H0: mu_1 = mu_2 = ... = mu_k simultaneously at alpha",
         ["t-tests cannot compare two means", "ANOVA requires zero variance", "ANOVA ignores sample size"],
         "Followed by post-hoc tests (Tukey HSD) if F is significant."),
        (t[2], "Why is 'Adjusted R-Squared' preferred over plain R-Squared in Multiple Regression?",
         "Plain R-squared never decreases when adding irrelevant predictors, whereas Adjusted R-squared penalizes degrees of freedom lost to unhelpful variables",
         ["Adjusted R-squared is always > 1", "Plain R-squared can be negative", "Adjusted R-squared ignores sample size"],
         "Guides parsimonious model selection."),
        (t[2], "What does a Variance Inflation Factor (VIF) > 10 indicate in Multiple Regression?",
         "Severe Multicollinearity among independent predictors, inflating coefficient standard errors and destabilizing signs",
         ["Autocorrelation in time series", "Non-linear residuals", "Perfect causal proof"],
         "Mitigated by dropping redundant predictors, Ridge regression, or PCA."),
        (t[2], "What is 'Heteroscedasticity' in OLS regression?",
         "Non-constant variance of error terms across levels of independent variables, rendering standard OLS t-tests unreliable (requiring White robust SEs)",
         ["Correlation between errors over time", "Zero mean of residuals", "Missing intercept"],
         "Often spotted as a funnel/cone shape in residual-vs-fitted plots."),
        (t[2], "Why does 'Correlation = 0.92' NOT prove causation?",
         "Spurious correlation can arise from a confounding third variable (lurking variable) or reverse causality",
         ["Because r can exceed 1", "Because correlation only measures negative trends", "Because regression has no intercept"],
         "Randomized controlled trials (A/B tests) establish causality."),
        (t[3], "In Linear Programming sensitivity analysis, what is the 'Shadow Price' (Dual Value) of a binding resource constraint?",
         "The exact increase in the optimal objective function value per 1-unit relaxation (increase) of that constraint's RHS within the allowable range",
         ["The purchase price on the black market", "Zero for binding constraints", "The slope of the objective always"],
         "Non-binding constraints with positive slack have a shadow price of 0."),
        (t[3], "In the Assignment Problem (assigning n workers to n jobs at minimum cost), which algorithm guarantees an optimal integer solution?",
         "Hungarian Method (Kuhn-Munkres)",
         ["Vogel's Approximation only", "Monte Carlo simulation", "K-Means clustering"],
         "Exploits total unimodularity of assignment matrices."),
        (t[3], "What is 'Expected Value of Perfect Information' (EVPI)?",
         "Expected Payoff under Certainty (EPPI) minus Maximum Expected Monetary Value (EMV*) without perfect information",
         ["Max EMV + Minimax", "Always zero", "Cost of hiring consultants"],
         "EVPI sets the absolute upper bound a rational manager should pay for any market research."),
        (t[3], "Under uncertainty without probabilities, which criterion chooses the alternative maximizing the worst possible payoff?",
         "Maximin (Wald) criterion (pessimistic/conservative)",
         ["Maximax (optimistic)", "Minimax Regret (Savage)", "Hurwicz with alpha=1"],
         "Protects against worst-case downside."),
        (t[4], "What is the Alligation Rule shortcut in mixture problems?",
         "Ratio of quantities mixed = (Higher price - Mean price) : (Mean price - Lower price)",
         ["Product of prices", "Sum of quantities", "Harmonic mean"],
         "Classic CAT speed technique for weighted-average problems."),
        (t[4], "If a number increases by x% and then decreases by x%, what is the net percentage change?",
         "Always a net decrease of (x^2 / 100)%",
         ["0% (returns to original)", "Net increase of (x^2 / 100)%", "Net decrease of 2x%"],
         "E.g., +20% then -20% yields -4%."),
        (t[5], "In Data Interpretation, if a market grows from Rs 400 Cr to Rs 800 Cr over 3 years, why is CAGR (~26%) lower than simple average annual growth (33.3%)?",
         "CAGR accounts for geometric compounding year-over-year rather than dividing total growth linearly by 3",
         ["CAGR ignores year 1", "Simple average compounds", "CAGR subtracts inflation"],
         "CAGR = (End / Start)^(1/n) - 1."),
        (t[5], "In Logical Reasoning tournaments, how many total matches are played in a single-elimination knockout tournament with N = 64 teams (no third-place match)?",
         "63 matches (N - 1, since every match eliminates exactly 1 team except the champion)",
         ["64", "32", "128"],
         "Single-round-robin with N teams has N(N-1)/2 matches."),
    ]

    num_items = []
    # 20 CAT Quant / Mixture / CI / Time-Work
    for i in range(20):
        if i % 2 == 0:
            # Successive % change: +x% then -y% on 1000
            x = 10 + (i // 2) * 5
            y = 10 + (i % 4) * 5
            net_pct = round(x - y - (x * y) / 100.0, 2)
            num_items.append((t[4], f"A store marks up an item by {x}% and then offers a {y}% seasonal discount. What is the net percentage profit/loss (to 2 decimal places)?", net_pct, f"Net % = {x} - {y} - ({x}*{y})/100 = {net_pct:.2f}%.", 0.02, "%"))
        else:
            # Time & work: A takes a days, B takes b days -> together ab/(a+b)
            pairs = [(12, 24, 8), (10, 15, 6), (20, 30, 12), (15, 30, 10), (18, 36, 12), (24, 40, 15), (30, 60, 20), (12, 36, 9), (14, 42, 10.5), (16, 48, 12)]
            a, b, ans = pairs[(i // 2) % len(pairs)]
            # make stems unique by scaling or wording with project number
            mult = 1 + (i // 20)
            num_items.append((t[4], f"Analyst A can audit a dataset in {a} hours and Analyst B can audit the same dataset in {b} hours (Project #{i+1}). Working together, how many hours will they take?", float(ans), f"Combined rate = 1/{a} + 1/{b} -> Time = ({a}*{b})/({a}+{b}) = {ans} hours.", 0.05, "hours"))
    # 20 Permutations/Probability/Bayes/Poisson
    for i in range(20):
        if i % 2 == 0:
            # Standard Error = sigma / sqrt(n)
            sig = 20 + (i // 2) * 4
            ns = [16, 25, 64, 100]
            n = ns[(i // 2) % 4]
            se = round(sig / (n ** 0.5), 2)
            num_items.append((t[1], f"A population has standard deviation sigma = {sig}. For a random sample of size n = {n}, compute the Standard Error of the sample mean.", se, f"SE = {sig} / sqrt({n}) = {se:.2f}.", 0.02, "units"))
        else:
            # EVPI = EPPI - EMV*
            eppi = 500 + (i // 2) * 50
            emv_star = 380 + (i // 2) * 30
            evpi = eppi - emv_star
            num_items.append((t[3], f"In a decision-tree problem, Expected Payoff with Perfect Information (EPPI) is Rs {eppi} lakh and the best EMV without research is Rs {emv_star} lakh. Compute the Expected Value of Perfect Information (EVPI) in Rs lakh.", float(evpi), f"EVPI = {eppi} - {emv_star} = Rs {evpi} lakh.", 0.0, "Rs lakh"))
    # 20 Linear Programming / Objective eval
    for i in range(20):
        # Corner point evaluation: max Z = c1*x + c2*y
        c1 = 40 + i * 5
        c2 = 30 + (i % 5) * 10
        x, y = 10 + (i % 4) * 2, 8 + (i % 3) * 3
        z = c1 * x + c2 * y
        num_items.append((t[3], f"An LP model maximizes profit Z = {c1}x + {c2}y. At the optimal corner vertex (x = {x}, y = {y}), what is the maximum profit Z?", float(z), f"Z = {c1}({x}) + {c2}({y}) = {z}.", 0.0, "Rs"))
    # 20 DI CAGR / Tournament / Syllogism numeric
    for i in range(20):
        if i % 2 == 0:
            n_teams = 6 + (i // 2)
            matches = n_teams * (n_teams - 1) // 2
            num_items.append((t[5], f"In a corporate cricket league with {n_teams} teams where every team plays every other team exactly once (single round-robin), how many league matches are played in total?", float(matches), f"C({n_teams}, 2) = {n_teams} x {n_teams-1} / 2 = {matches}.", 0.0, "matches"))
        else:
            # CAGR exact: 100 -> 100*(1+r)^2
            r_pct = 10 + (i // 2) * 2  # 10, 12, ... 28
            start = 1000
            end = round(start * ((1 + r_pct / 100.0) ** 2), 2)
            num_items.append((t[5], f"A division's revenue grows from Rs {start} Cr in FY24 to Rs {end:.2f} Cr in FY26 (2 years). Calculate the Compound Annual Growth Rate (CAGR) in %.", float(r_pct), f"CAGR = ({end:.2f}/{start})^(1/2) - 1 = {r_pct}%.", 0.05, "%"))

    multi_items = [
        (t[1], "Which assumptions underlie classical Ordinary Least Squares (OLS) regression?",
         ["Linearity in parameters", "Homoscedasticity (constant error variance)", "No perfect multicollinearity among predictors"],
         ["Dependent variable must be binary 0/1"], "Binary outcomes use Logistic/Probit models."),
        (t[3], "Which statements are ALWAYS true in Linear Programming?",
         ["The feasible region is convex", "An optimal solution (if bounded) occurs at a corner vertex", "Slack is zero for binding constraints"],
         ["Shadow prices are negative for all non-binding constraints"], "Non-binding constraints have 0 shadow price."),
        (t[0], "Which properties characterize a Normal Distribution?",
         ["Symmetric and bell-shaped with Mean = Median = Mode", "About 68.27% of values lie within +/- 1 sigma", "Completely defined by mu and sigma"],
         ["Skewness equals +2"], "Normal distribution has zero skewness."),
        (t[1], "Which actions reduce the width of a Confidence Interval for the mean?",
         ["Increasing sample size n", "Lowering confidence level (e.g., 99% -> 95%)", "Reducing population variance"],
         ["Decreasing sample size n"], "Smaller n widens the interval."),
    ]

    def scen(i):
        top = t[i % 6]
        v = i // 6
        if top == t[0]:
            # Binomial mean = np
            n = 20 + v * 5
            p = 0.2 + (v % 4) * 0.1
            mean = round(n * p, 2)
            return (top, f"Defect Model #{v+1}: A batch has n = {n} items with independent defect probability p = {p:.1f}. What is the expected number of defective items E(X)?", f"{mean:.1f}", [f"{n}", f"{mean + 5:.1f}", f"{max(0.5, mean - 3):.1f}"], f"For Binomial(n,p), E(X) = np = {n} x {p:.1f} = {mean:.1f}.")
        elif top == t[1]:
            p_val = round(0.005 + (v % 8) * 0.015, 3)
            res = "Reject H0 (statistically significant at alpha = 0.05)" if p_val < 0.05 else "Fail to reject H0 (not significant at alpha = 0.05)"
            return (top, f"A/B Test #{v+1}: Two-tailed test yields p-value = {p_val:.3f} against significance level alpha = 0.05. What is the correct decision?", res, ["Accept H0 as 100% proven", "Double alpha after seeing data", "Discard sample"], f"Compare p ({p_val:.3f}) vs alpha (0.05).")
        elif top == t[2]:
            r = round(0.6 + (v % 4) * 0.1, 1)
            r2 = round(r * r * 100, 0)
            return (top, f"Regression Check #{v+1}: Simple regression of Sales on Ad Spend gives Pearson r = {r:.1f}. What percentage of variation in Sales is explained by Ad Spend?", f"{r2:.0f}%", [f"{r*100:.0f}%", f"{100-r2:.0f}%", "100%"], f"Coefficient of Determination R^2 = r^2 = ({r:.1f})^2 = {r2:.0f}%.")
        elif top == t[3]:
            sp = 50 + v * 5
            return (top, f"LP Sensitivity #{v+1}: Machine-hour constraint has Slack = 0 and Shadow Price = Rs {sp}/hr (allowable increase 100 hrs). If management acquires 10 extra machine hours at Rs 20/hr, what is the NET profit gain?", f"Rs {10 * (sp - 20)}", [f"Rs {10 * sp}", "Rs 0", "Rs -200"], f"Gross objective gain = 10 x {sp}; minus Rs 200 cost = Rs {10*(sp-20)}.")
        elif top == t[4]:
            # CAT relative speed or average
            s1, s2 = 40 + (v % 4) * 10, 60 + (v % 3) * 10
            avg = round(2 * s1 * s2 / (s1 + s2), 2)
            return (top, f"CAT Speed Case #{v+1}: A car drives from City A to B at {s1} km/h and returns the same distance at {s2} km/h. What is its average speed for the round trip?", f"{avg:.2f} km/h", [f"{avg + 4:.2f} km/h", f"{avg + 9:.2f} km/h", f"{max(10.0, avg - 6):.2f} km/h"], f"Harmonic mean = 2({s1})({s2})/({s1}+{s2}) = {avg:.2f} km/h.")
        else:
            base_rev = 200 + v * 20
            share = 25 + (v % 4) * 5
            seg = base_rev * share // 100
            return (top, f"DI Chart Case #{v+1}: Total industry revenue is Rs {base_rev} Cr and Firm X holds a {share}% pie-chart share. What is Firm X's revenue?", f"Rs {seg} Cr", [f"Rs {base_rev} Cr", f"Rs {share} Cr", f"Rs {seg * 2} Cr"], f"{base_rev} x {share}% = Rs {seg} Cr.")

    return _pack("MBA-QM", "quantitative_methods", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 4. Organisational Behaviour & HRM (organisational_behaviour_hr)
# ---------------------------------------------------------------------------
def _ob_hr_sets():
    t = [
        "motivation_and_leadership",
        "group_behaviour_and_conflict",
        "organisation_design_and_change",
        "recruitment_appraisal_and_compensation",
        "training_and_talent_development",
    ]
    specs = [
        ("Content & Process Motivation Theories", "Maslow, Herzberg, McClelland, Vroom & Adams Equity", t[0]),
        ("Transformational, Servant & Situational Leadership", "Bass, Hersey-Blanchard, Path-Goal & LMX", t[0]),
        ("Power, Politics & Psychological Safety", "French-Raven Bases, Impression Mgmt & Edmondson", t[0]),
        ("Group Dynamics, Tuckman & Social Loafing", "Cohesiveness, Groupthink & Ringelmann Effect", t[1]),
        ("Conflict Resolution & Negotiation", "Thomas-Kilmann Grid, Integrative vs Distributive", t[1]),
        ("Organisational Structure & Mintzberg", "Matrix, Network, Span of Control & Bureaucracy", t[2]),
        ("Organisational Culture & Schein's Levels", "Artifacts, Espoused Values, Assumptions & CVF", t[2]),
        ("Change Management: Lewin, Kotter & ADKAR", "Unfreeze-Change-Refreeze & Resistance Mitigation", t[2]),
        ("Strategic HRM & Talent Acquisition", "SHRM, Competency Mapping, Validity & Assessment Centers", t[3]),
        ("Performance Management & Appraisal Biases", "BARS, 360-Degree, MBO, Halo & Central Tendency", t[3]),
        ("Compensation Design & Total Rewards", "Job Evaluation (Hay), Broadbanding & ESOPs", t[3]),
        ("Training Needs Analysis & Kirkpatrick", "4-Level Evaluation + Phillips ROI Methodology", t[4]),
        ("Succession Planning & 9-Box Grid", "HiPo Identification, Career Pathing & Mentoring", t[4]),
        ("HR Analytics & Workforce Planning", "Turnover Cost, Quality of Hire & Absenteeism Rate", t[3]),
        ("Employee Engagement & Well-Being", "JD-R Model, Burnout & Hybrid Work Policies", t[0]),
        ("Industrial Relations & Labour Codes", "Collective Bargaining, Conciliation & 4 Labour Codes", t[3]),
        ("Diversity, Equity & Inclusion (DEI)", "Unconscious Bias, Pay Equity & Psychological Contracts", t[2]),
        ("Learning Organisations (Peter Senge)", "Five Disciplines, Systems Thinking & Knowledge Mgmt", t[4]),
        ("Executive Coaching & Leadership Pipeline", "Charan's 6 Passages & 70-20-10 Development", t[4]),
        ("OB & HRM Boardroom Case", "Post-Merger Cultural Integration & Talent Retention", t[2]),
    ]

    concepts = [
        (t[0], "In Herzberg's Two-Factor Theory, salary, company policy, and physical working conditions are classified as:",
         "Hygiene Factors (prevent dissatisfaction when adequate, but do not create intrinsic motivation)",
         ["Motivators", "Self-actualization needs", "Expectancy valences"],
         "Achievement, recognition, responsibility, and growth are true Motivators."),
        (t[0], "In Victor Vroom's Expectancy Theory (Motivation = E x I x V), what does 'Instrumentality' measure?",
         "Employee's belief that achieving high performance WILL reliably lead to the promised reward",
         ["Belief that effort leads to performance (Expectancy)", "Personal attractiveness of the reward (Valence)", "Fairness relative to peers (Equity)"],
         "If any of E, I, or V is zero, motivation collapses to zero."),
        (t[0], "In Leader-Member Exchange (LMX) theory, what distinguishes the 'In-Group' from the 'Out-Group'?",
         "In-Group members enjoy high mutual trust, expanded autonomy, and mentoring; Out-Group relies on formal employment-contract authority",
         ["In-Group works fewer hours for double pay", "Out-Group runs the company", "LMX bans delegation"],
         "Managers should widen high-quality LMX exchanges fairly."),
        (t[0], "What is 'Psychological Safety' (Amy Edmondson) in high-performing teams?",
         "Shared belief that the team is safe for interpersonal risk-taking—voicing errors, dissent, or half-baked ideas without humiliation",
         ["Never receiving performance feedback", "Locking office doors", "Eliminating all KPIs"],
         "Google's Project Aristotle found psychological safety was the #1 predictor of team effectiveness."),
        (t[0], "Which French & Raven power base derives from specialized rare knowledge/skill rather than formal hierarchy?",
         "Expert Power",
         ["Legitimate Power", "Coercive Power", "Reward Power"],
         "Expert and Referent power correlate most strongly with commitment rather than mere compliance."),
        (t[1], "In Irving Janis's 'Groupthink', cohesive teams make flawed decisions because:",
         "Striving for unanimity and harmony overrides realistic appraisal of alternatives and suppresses dissent",
         ["Teams fight endlessly", "Teams use too much statistical data", "Individual members work alone"],
         "Mitigated by appointing a Devil's Advocate and leader withholding opinion early."),
        (t[1], "In the Thomas-Kilmann Conflict Mode Instrument, which style combines HIGH assertiveness and HIGH cooperativeness?",
         "Collaborating (win-win integrative problem solving)",
         ["Competing", "Avoiding", "Accommodating"],
         "Compromising is moderate on both dimensions."),
        (t[1], "What is 'Social Loafing' (Ringelmann Effect)?",
         "Tendency for individuals to exert less effort when working collectively in a group than when accountable individually",
         ["Working extra unpaid overtime", "Organizing team lunches", "Collaborating on Slack"],
         "Curbed via identifiable individual deliverables and smaller team sizes."),
        (t[2], "In Edgar Schein's three levels of Organisational Culture, what sits at the deepest unconscious core?",
         "Basic Underlying Assumptions (taken-for-granted beliefs)",
         ["Visible Artifacts (dress code, office layout)", "Espoused Values (mission posters)", "Quarterly sales targets"],
         "Culture change fails if it alters artifacts without shifting underlying assumptions."),
        (t[2], "What is the main structural drawback of a 'Matrix Organisation'?",
         "Violates Unity of Command (dual reporting to functional and project managers), causing role ambiguity and power struggles",
         ["Zero cross-functional collaboration", "Unable to run projects", "Lowest coordination overhead"],
         "Requires strong conflict-resolution norms and clear RACI matrices."),
        (t[2], "Order John Kotter's first three steps of his 8-Step Change Model:",
         "Establish a sense of urgency -> Form a powerful guiding coalition -> Create a vision for change",
         ["Anchor in culture -> Declare victory -> Communicate", "Train staff -> Fire resistors -> Announce vision", "Refreeze -> Unfreeze -> Change"],
         "Skipping urgency causes early change fatigue."),
        (t[2], "In Henry Mintzberg's organizational configurations, a consulting firm, hospital, or university relying on standardized skills of autonomous specialists is an:",
         "Professional Bureaucracy",
         ["Machine Bureaucracy", "Simple Structure", "Divisionalized Form"],
         "Operating core holds high autonomy while technostructure is small."),
        (t[3], "Why are 'Behaviourally Anchored Rating Scales' (BARS) superior to simple graphic rating scales in appraisals?",
         "BARS anchor numeric scores to concrete observable job behaviors, reducing subjective rater bias and halo error",
         ["BARS take 10 seconds with zero criteria", "BARS rank everyone at 5/5", "BARS ignore job analysis"],
         "Improves inter-rater reliability and legal defensibility."),
        (t[3], "What is 'Central Tendency' bias in performance appraisals?",
         "Raters avoiding extreme high or low scores and clustering almost all employees around 'Average / Meets Expectations'",
         ["Rating everyone 5/5 (Leniency)", "Letting one trait color all ratings (Halo)", "Favoring recent month's work (Recency)"],
         "Forced distribution or calibration sessions counter central tendency."),
        (t[3], "In Compensation Management, what is 'Broadbanding'?",
         "Collapsing numerous narrow salary grades into a few wide pay bands to reward lateral skill growth and flatten hierarchies",
         ["Paying everyone identical minimum wage", "Eliminating variable bonuses", "Outlawing promotions"],
         "Supports agile career progression without needing vertical title inflation."),
        (t[3], "What does 'Predictive Validity' measure for a hiring assessment (e.g., coding test or structured interview)?",
         "Statistical correlation between candidates' pre-hire test scores and their subsequent actual on-the-job performance",
         ["Whether the test looks nice", "How fast HR grades it", "Number of applicants"],
         "Structured interviews and work-sample tests show the highest predictive validity."),
        (t[4], "In Donald Kirkpatrick's 4-Level Training Evaluation model, what does Level 3 (Behavior) measure?",
         "Whether trainees actually transfer and apply newly learned skills back on the job after returning from training",
         ["Did trainees enjoy the food/trainer? (Level 1 Reaction)", "Did test scores improve in class? (Level 2 Learning)", "Did company profit rise? (Level 4 Results)"],
         "Jack Phillips added Level 5: Training ROI %."),
        (t[4], "What is the '70-20-10' model of leadership & talent development?",
         "~70% from challenging on-the-job assignments, ~20% from mentoring/coaching/peers, ~10% from formal coursework",
         ["70% classroom lectures, 30% exams", "70% firing, 20% hiring", "70% salary, 30% bonus"],
         "Emphasizes stretch experiential assignments."),
        (t[4], "In McKinsey/GE's '9-Box Talent Grid', what are the two axes?",
         "Current Performance (x-axis) and Future Leadership Potential (y-axis)",
         ["Age and Tenure", "Salary and Department", "Attendance and Overtime"],
         "Guides succession pipelines and differentiated development budgets."),
        (t[4], "In Peter Senge's 'The Fifth Discipline', which discipline integrates all others in a Learning Organisation?",
         "Systems Thinking",
         ["Strict Command-and-Control", "Individual Silo Hoarding", "Short-Term Layoffs"],
         "Along with Personal Mastery, Mental Models, Shared Vision, and Team Learning."),
    ]

    num_items = []
    for i in range(20):
        # Turnover rate = (Separations / Avg Headcount) * 100
        avg_hc = 400 + (i % 5) * 100
        sep = 40 + i * 3
        rate = round((sep / avg_hc) * 100.0, 2)
        num_items.append((t[3], f"A tech firm has an average annual headcount of {avg_hc} employees and records {sep} voluntary + involuntary exits during the year. Calculate the Annual Attrition Rate in %.", rate, f"Attrition = ({sep} / {avg_hc}) x 100 = {rate:.2f}%.", 0.05, "%"))
    for i in range(20):
        # Training ROI = ((Net Benefits - Cost) / Cost) * 100
        cost = 200000 + i * 25000
        gross_ben = cost * (2 + (i % 3)) + 50000
        roi = round(((gross_ben - cost) / cost) * 100.0, 2)
        num_items.append((t[4], f"A sales training program costs Rs {cost:,} and generates Rs {gross_ben:,} in verified incremental margin (gross benefit). Calculate Phillips Level 5 Training ROI in %.", roi, f"ROI = (({gross_ben:,} - {cost:,}) / {cost:,}) x 100 = {roi:.2f}%.", 0.1, "%"))
    for i in range(20):
        # Compa-ratio = (Actual Salary / Midpoint) * 100
        mid = 1000000 + (i // 4) * 200000
        act = mid - 100000 + (i % 5) * 50000
        cr = round((act / mid) * 100.0, 2)
        num_items.append((t[3], f"A Senior Manager's salary band midpoint is Rs {mid:,} and actual base salary is Rs {act:,}. Compute the employee's Compa-Ratio in %.", cr, f"Compa-Ratio = ({act:,} / {mid:,}) x 100 = {cr:.2f}%.", 0.02, "%"))
    for i in range(20):
        # Span of control / management layers: 4^(layers)
        span = 4 + (i % 3)  # 4, 5, 6
        mgrs_l2 = span
        frontline = span * span * span
        num_items.append((t[2], f"In a flat hierarchy with uniform Span of Control = {span}, a CEO has {span} VPs, each VP has {span} Managers, and each Manager supervises {span} Analysts (Case #{i+1}). How many Analysts are in the organisation?", float(frontline), f"Analysts = {span}^3 = {frontline}.", 0.0, "employees"))

    multi_items = [
        (t[0], "Which are Intrinsic Motivators in Herzberg's Two-Factor Theory?",
         ["Challenging work itself", "Recognition and sense of achievement", "Opportunity for advancement"],
         ["Air-conditioned cafeteria"], "Cafeteria is a hygiene factor."),
        (t[2], "Which steps appear in John Kotter's 8-Step Change Management model?",
         ["Create a sense of urgency", "Generate short-term wins", "Anchor new approaches in culture"],
         ["Hide the change from frontline staff"], "Transparent coalitions and quick wins build momentum."),
        (t[3], "Which practices improve Selection Interview validity and fairness?",
         ["Structured behavioral/situational questions", "Standardized scoring rubrics", "Diverse trained interview panels"],
         ["Unstructured gut-feel chats"], "Structured interviews beat unstructured chats in predictive validity."),
        (t[4], "Which levels belong to Kirkpatrick's Training Evaluation Framework?",
         ["Level 1: Reaction", "Level 2: Learning", "Level 3: Behavior & Level 4: Results"],
         ["Level 0: Stock Split"], "Four canonical Kirkpatrick levels."),
    ]

    def scen(i):
        top = t[i % 5]
        v = i // 5
        if top == t[0]:
            cases = [
                ("Followers are unable AND unwilling/insecure", "S1: Telling / Directing (high task, low relationship)"),
                ("Followers are unable BUT willing/confident", "S2: Selling / Coaching (high task, high relationship)"),
                ("Followers are able BUT unwilling/apprehensive", "S3: Participating / Supporting (low task, high relationship)"),
                ("Followers are able AND willing/confident", "S4: Delegating (low task, low relationship)"),
            ]
            qs, ans = cases[v % 4]
            others = [a for _, a in cases if a != ans]
            return (top, f"Hersey-Blanchard Situational Leadership #{v+1}: {qs}. Which leadership style is optimal?", ans, others, f"Maturity mapping specifies {ans}.")
        elif top == t[1]:
            stages = [
                ("Polite orientation, high ambiguity, testing boundaries", "Forming"),
                ("Intragroup conflict over leadership and roles", "Storming"),
                ("Close cohesion, shared norms, mutual trust emerges", "Norming"),
                ("Peak synergy and energy focused on task execution", "Performing"),
            ]
            qs, ans = stages[v % 4]
            others = [a for _, a in stages if a != ans]
            return (top, f"Tuckman Team Dynamics #{v+1}: A project team exhibits '{qs}'. Which stage is it in?", ans, others, f"Characteristics match {ans}.")
        elif top == t[2]:
            steps = [
                ("Disrupting complacency and showing why old habits fail", "Unfreezing (Lewin)"),
                ("Implementing new CRM workflows and behaviors", "Changing / Moving (Lewin)"),
                ("Updating KPIs, incentives, and SOPs so new habits stick", "Refreezing (Lewin)"),
                ("Assessing Awareness, Desire, Knowledge, Ability, Reinforcement", "ADKAR Model (Prosci)"),
            ]
            qs, ans = steps[v % 4]
            others = [a for _, a in steps if a != ans]
            return (top, f"Change Diagnosis #{v+1}: {qs}. Which change stage/framework is illustrated?", ans, others, f"Matches {ans}.")
        elif top == t[3]:
            biases = [
                ("Manager rates an eloquent speaker 5/5 on coding and punctuality too", "Halo Effect"),
                ("Manager rates a quiet analyst 2/5 on every metric after one missed email", "Horns Effect"),
                ("Manager only remembers a strong presentation given last week, ignoring 11 weak months", "Recency Bias"),
                ("Manager compares an average performer right after a superstar and under-scores them", "Contrast Error"),
            ]
            qs, ans = biases[v % 4]
            others = [a for _, a in biases if a != ans]
            return (top, f"Appraisal Audit #{v+1}: {qs}. Identify the rater error.", ans, others, f"Classic {ans}.")
        else:
            sal = 800000 + v * 50000
            rep_cost = round(sal * 1.5)
            return (top, f"HR Analytics Case #{v+1}: Replacing an employee earning Rs {sal:,}/yr costs 1.5x annual salary (recruiting, onboarding, lost productivity). What is the total replacement cost per exit?", f"Rs {rep_cost:,}", [f"Rs {sal:,}", f"Rs {sal // 2:,}", f"Rs {sal * 5:,}"], f"1.5 x {sal:,} = Rs {rep_cost:,}.")

    return _pack("MBA-OBHR", "organisational_behaviour_hr", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 5. Marketing Management (marketing_management)
# ---------------------------------------------------------------------------
def _marketing_management_sets():
    t = [
        "stp_and_positioning",
        "product_brand_and_pricing_strategy",
        "distribution_and_integrated_marketing_communication",
        "services_and_relationship_marketing",
        "marketing_metrics",
    ]
    specs = [
        ("Strategic Marketing & Value Creation", "Kotler Holistic Marketing, Needs vs Wants & Value Delivery", t[0]),
        ("Market Segmentation & Targeting", "Behavioral, Psychographic (VALS) & Targeting Strategies", t[0]),
        ("Positioning, Perceptual Maps & POP/POD", "Points of Parity, Points of Difference & Repositioning", t[0]),
        ("Product Strategy & Product Hierarchy", "Core/Actual/Augmented Product, Line Stretching & Cannibalization", t[1]),
        ("Brand Equity, Architecture & Extensions", "Keller CBBE Pyramid, Branded House vs House of Brands", t[1]),
        ("Pricing Strategies & Value-Based Pricing", "Skimming, Penetration, Reference Price & Price Elasticity", t[1]),
        ("Product Life Cycle & Diffusion of Innovations", "Rogers' Adopters, Bass Model & PLC Strategies", t[1]),
        ("Channel Design & Omnichannel Conflict", "Intensive/Selective/Exclusive, Horizontal & Vertical Conflict", t[2]),
        ("Integrated Marketing Communications (IMC)", "AIDA, DAGMAR, Media Mix & Pull vs Push", t[2]),
        ("Digital, Performance & Content Marketing", "Attribution Models, ROAS, SEO/SEM & Funnel Conversion", t[2]),
        ("B2B Marketing & Key Account Management", "Buying Center Roles, Derived Demand & Solution Selling", t[0]),
        ("Services Marketing 7Ps & Blueprinting", "IHIP, Gaps Model, Recovery & Physical Evidence", t[3]),
        ("CRM, Loyalty & Customer Lifetime Value", "RFM Segmentation, Churn Prevention & NPS", t[3]),
        ("Sales Force Management & Territory Design", "Workload Method, Quotas & Incentive Design", t[2]),
        ("Marketing Metrics: Share, Penetration & Trial", "Brand Development Index (BDI), CDI & Weighted Distribution", t[4]),
        ("Marketing ROI, ROMI & Funnel Economics", "CAC, LTV, Contribution Margin & Cannibalization Breakeven", t[4]),
        ("New Product Development & Stage-Gate", "Concept Testing, Test Marketing & Launch Metrics", t[1]),
        ("International & Rural Marketing Strategy", "Adaptation vs Standardization & 4As (Affordability/Availability)", t[0]),
        ("Marketing Ethics, Greenwashing & ASCI", "Responsible Claims, Dark Patterns & Privacy", t[3]),
        ("CMO Strategy Capstone", "Full-Funnel Growth & Portfolio Allocation Case", t[4]),
    ]

    concepts = [
        (t[0], "In Keller & Kotler's Positioning framework, what is the difference between 'Points-of-Parity' (POP) and 'Points-of-Difference' (POD)?",
         "POPs are attributes essential to be considered a legitimate category player; PODs are strong, favorable, unique associations setting the brand apart",
         ["POPs are price discounts; PODs are factories", "PODs must be identical to rivals", "POPs are illegal"],
         "Without competitive POPs, a brand fails basic category qualification."),
        (t[0], "Which targeting strategy serves a single small, well-defined segment with tailored offerings (high focus, higher concentration risk)?",
         "Concentrated (Niche) Marketing",
         ["Undifferentiated (Mass) Marketing", "Differentiated Multi-Segment Marketing", "Micromarketing"],
         "Ideal for resource-constrained startups or luxury specialists."),
        (t[0], "In B2B Buying Centers (Webster & Wind), who controls the flow of information and restricts vendor access to decision-makers?",
         "Gatekeeper", ["Initiator", "Decider", "User"],
         "Procurement assistants or technical specifiers often act as gatekeepers."),
        (t[0], "What does 'Perceptual Mapping' (Multidimensional Scaling) visualize?",
         "How target customers perceive competing brands across two key benefit/attribute dimensions, revealing whitespace gaps",
         ["Warehouse shelf layout", "Delivery truck GPS routes", "Employee org chart"],
         "Guides brand repositioning."),
        (t[1], "In Kevin Lane Keller's CBBE (Customer-Based Brand Equity) Pyramid, what sits at the pinnacle (Level 4)?",
         "Brand Resonance (intense, active loyalty and community attachment)",
         ["Brand Salience (Level 1)", "Brand Performance & Imagery (Level 2)", "Brand Judgments & Feelings (Level 3)"],
         "Resonance drives advocacy and price premium."),
        (t[1], "Contrast 'Branded House' (e.g., Virgin, Tata, FedEx) vs 'House of Brands' (e.g., P&G, Unilever):",
         "Branded House uses one master umbrella brand across categories; House of Brands markets independent standalone brands per segment to avoid spillover risk",
         ["House of Brands uses one single name everywhere", "Branded House bans extensions", "They are identical"],
         "P&G owns Tide, Pampers, Gillette independently."),
        (t[1], "When is 'Price Skimming' (launching high, then lowering gradually) most effective?",
         "Inelastic early adopters, patent/tech moat, high R&D recovery need, and minimal threat of immediate copycat entry",
         ["Commoditized salt with 50 rivals", "Zero R&D cost", "Highly price-elastic mass market"],
         "Apple iPhone and novel pharma use skimming."),
        (t[1], "What is 'Product Line Cannibalization'?",
         "When a newly launched SKU/variant steals sales volume from the firm's own existing higher-margin products rather than from competitors",
         ["Buying out a rival firm", "Destroying expired stock", "Raising prices on all SKUs"],
         "Must be deducted from incremental new-product contribution."),
        (t[1], "In Everett Rogers' Diffusion of Innovations, what are the 5 adopter categories in order?",
         "Innovators (2.5%) -> Early Adopters (13.5%) -> Early Majority (34%) -> Late Majority (34%) -> Laggards (16%)",
         ["Laggards -> Innovators -> Majority", "Early Majority -> Innovators -> Laggards", "VCs -> Angels -> Consumers"],
         "Follows a bell-shaped normal curve."),
        (t[2], "What distinguishes 'Push' vs 'Pull' promotional strategy?",
         "Push uses trade margins/salesforce to incentivize intermediaries to stock & promote; Pull uses consumer ads/brand demand so buyers ask retailers for it",
         ["Push is only digital; Pull is only TV", "Pull ignores end consumers", "Both ban wholesalers"],
         "Most FMCG brands combine Push + Pull."),
        (t[2], "In Digital Marketing Attribution, what is a flaw of 'Last-Touch Attribution'?",
         "It gives 100% conversion credit to the final click (e.g., branded search), systematically undervaluing upper-funnel awareness channels (video/social)",
         ["It over-credits TV billboards", "It measures offline cash only", "It is slower than print"],
         "Multi-touch or Marketing Mix Modeling (MMM) corrects this."),
        (t[2], "What causes 'Vertical Channel Conflict'?",
         "Disagreement between different levels of the same supply channel—such as a manufacturer launching a D2C site undercutting its own distributors",
         ["Two rival supermarkets competing", "Two departments in HQ arguing", "Two unrelated industries"],
         "Horizontal conflict occurs between firms at the same channel level (e.g., two dealers in one city)."),
        (t[2], "In Russell Colley's 'DAGMAR' model, advertising goals should be defined in terms of:",
         "Specific, measurable COMMUNICATION tasks (Awareness -> Comprehension -> Conviction -> Action) rather than vague sales alone",
         ["Total factory output", "Stock price only", "CEO popularity"],
         "Isolates communication impact from price/distribution effects."),
        (t[3], "In 'RFM Segmentation' for CRM, what do R, F, and M stand for?",
         "Recency (how recently they bought), Frequency (how often), and Monetary Value (how much spent)",
         ["Reach, Funnel, Margin", "Revenue, Forecast, Market", "Retail, Franchise, Margin"],
         "Identifies VIP champions vs at-risk lapsing customers."),
        (t[3], "What is 'Zero Moment of Truth' (ZMOT, Google)?",
         "The online research phase—reading reviews, comparing specs, watching YouTube—BEFORE a shopper ever visits a store or buys",
         ["Checkout counter payment", "Post-purchase warranty claim", "Factory manufacturing"],
         "Shapes consideration sets before salesperson contact."),
        (t[4], "What does 'ROAS' (Return on Ad Spend) measure vs 'ROI'?",
         "ROAS = Gross Ad-Attributed Revenue / Ad Spend; Marketing ROI = (Incremental Gross Margin - Marketing Cost) / Marketing Cost",
         ["ROAS deducts COGS and overhead", "ROI ignores costs", "They are identical"],
         "High ROAS on a 10%-margin SKU can still yield negative ROI!"),
        (t[4], "What does 'ACV Weighted Distribution' (%) measure in FMCG retail?",
         "Percentage of total market All-Commodity Volume (store sales) accounted for by retail outlets that stock your brand (weights big stores higher than tiny kiosks)",
         ["Simple numeric % of stores", "Truck axle weight", "Warehouse air conditioning"],
         "Numeric distribution of 20% can equal 70% ACV if stocked in top supermarkets."),
        (t[4], "In media planning, what are 'Reach', 'Frequency', and 'GRP'?",
         "GRP (Gross Rating Points) = Reach (%) x Average Frequency",
         ["GRP = Reach / Frequency", "Reach = Total clicks", "Frequency = Cost per click"],
         "Balances broad audience coverage vs message repetition."),
        (t[4], "What is 'Brand Development Index' (BDI) in geographic market allocation?",
         "(% of Brand Sales in Region / % of National Population in Region) x 100",
         ["Brand price / Rival price", "Ad spend / Profit", "Logo recognition %"],
         "Comparing BDI vs CDI (Category Development Index) guides regional spend."),
        (t[4], "What is 'Share of Wallet'?",
         "Percentage of a customer's total spending in a product category captured by your brand",
         ["Cash inside a consumer's pocket", "Market share across non-buyers", "Bank ATM fee"],
         "Deepening Share of Wallet grows revenue from existing customers cheaply."),
    ]

    num_items = []
    for i in range(20):
        # ROAS & Marketing ROI
        ad_spend = 100000 + (i % 5) * 50000
        roas = 3 + (i % 4)   # 3x..6x
        rev = ad_spend * roas
        gm_pct = 0.40
        gp = rev * gm_pct
        m_roi = round(((gp - ad_spend) / ad_spend) * 100.0, 2)
        num_items.append((t[4], f"A D2C campaign spends Rs {ad_spend:,} on ads and generates Rs {rev:,} in revenue (ROAS = {roas}x). If Gross Margin is 40%, calculate true Marketing ROI in %.", m_roi, f"Gross Profit = {rev:,} x 0.40 = {gp:,.0f}. ROI = ({gp:,.0f} - {ad_spend:,}) / {ad_spend:,} x 100 = {m_roi:.2f}%.", 0.1, "%"))
    for i in range(20):
        # Workload method for salesforce size: (Customers * Calls/yr * Hrs/call) / Selling hrs per rep
        cust = 400 + i * 50
        calls = 6
        hrs_call = 2
        avail_hrs = 1200
        reps = round((cust * calls * hrs_call) / avail_hrs, 2)
        num_items.append((t[2], f"Using the Workload Method, a B2B firm has {cust} accounts needing {calls} sales calls/year at {hrs_call} hours/call. Each sales rep has {avail_hrs} selling hours/year. How many sales reps are needed?", reps, f"Total workload = {cust*calls*hrs_call} hrs. Reps = {cust*calls*hrs_call} / {avail_hrs} = {reps}.", 0.05, "reps"))
    for i in range(20):
        # GRP = Reach * Frequency
        reach = 40 + (i % 6) * 10  # 40..90
        freq = 3 + (i // 6)
        grp = reach * freq
        num_items.append((t[2], f"A TV + Digital campaign achieves {reach}% target Reach with an average Frequency of {freq} exposures. Compute total Gross Rating Points (GRPs).", float(grp), f"GRP = Reach x Frequency = {reach} x {freq} = {grp}.", 0.0, "GRPs"))
    for i in range(20):
        # Market Share = Penetration * Share of Requirements (or simple Brand Sales / Market Sales)
        mkt = 2000 + i * 250
        share_pct = 12 + (i % 5) * 4
        sales = round(mkt * share_pct / 100.0, 2)
        num_items.append((t[4], f"Total category market size is Rs {mkt} Cr and Brand Alpha's target market share is {share_pct}%. What annual revenue (in Rs Cr) must Brand Alpha achieve?", sales, f"Sales = {mkt} x {share_pct}% = Rs {sales} Cr.", 0.05, "Rs Cr"))

    multi_items = [
        (t[1], "Which strategies belong to Ansoff's Product-Market Growth Matrix?",
         ["Market Penetration", "Market Development", "Product Development & Diversification"],
         ["Vertical Cost Accounting"], "Ansoff maps existing/new products vs existing/new markets."),
        (t[0], "Which are valid bases for Consumer Market Segmentation?",
         ["Geographic & Demographic", "Psychographic (lifestyle/values)", "Behavioral (usage rate, loyalty, benefits sought)"],
         ["Supplier factory location"], "Behavioral segmentation often predicts purchase best."),
        (t[1], "In Keller's CBBE Brand Equity model, which elements build Brand Equity?",
         ["Brand Salience (awareness)", "Brand Performance & Imagery", "Brand Resonance (loyalty)"],
         ["Supplier accounts payable"], "CBBE builds bottom-up from Salience to Resonance."),
        (t[3], "Which metrics evaluate Customer Relationship Management (CRM) health?",
         ["Customer Lifetime Value (CLV)", "Net Promoter Score (NPS)", "Customer Retention / Churn Rate"],
         ["Acid-Test Quick Ratio"], "Quick ratio is a balance-sheet liquidity metric."),
    ]

    def scen(i):
        top = t[i % 5]
        v = i // 5
        if top == t[0]:
            bdi = 120 + (v % 4) * 20
            cdi = 130 + (v % 3) * 15
            return (top, f"Regional Allocation #{v+1}: Region West has High BDI ({bdi}) and High CDI ({cdi}). What strategic marketing posture fits best?", "High-priority growth market—invest to defend share and capture category expansion", ["Exit market immediately", "Treat as dead market", "Cut all distribution"], "High BDI + High CDI = strong brand in a strong category.")
        elif top == t[1]:
            if v % 2 == 0:
                return (top, f"Brand Architecture #{v+1}: An FMCG conglomerate launches a budget detergent and a luxury skincare serum under completely separate names so neither dilutes the other. Which architecture is this?", "House of Brands", ["Branded House", "Co-branding", "Generic unbranded"], "House of Brands isolates brand positioning and failure risk.")
            else:
                return (top, f"PLC Strategy #{v+1}: A category enters Maturity with slowing sales growth, intense price competition, and high distributor power. Which PLC marketing focus is appropriate?", "Defend market share via brand differentiation, product modification, and loyalty retention", ["Educate primary category demand from scratch", "Discontinue distribution", "Ignore competitors"], "Maturity shifts focus from primary demand to selective brand preference.")
        elif top == t[2]:
            return (top, f"Channel Conflict #{v+1}: A sneaker brand launches direct e-commerce at 20% below its authorized brick-and-mortar retail MRP. Franchise dealers threaten to drop the brand. What type of conflict is this?", "Vertical Channel Conflict", ["Horizontal Channel Conflict", "Intra-team conflict", "Zero conflict"], "Manufacturer competing with its own downstream retailers is Vertical Conflict.")
        elif top == t[3]:
            clv = 15000 + v * 1000
            ret_gain = round(clv * 0.05)
            return (top, f"CRM Retention #{v+1}: Average CLV is Rs {clv:,}. Improving annual retention lifts per-customer value by 5% (Rs {ret_gain:,} extra/customer across 10,000 customers = Rs {ret_gain*10000:,}). Why is retention cheaper than acquisition?", "Acquisition requires upfront CAC (ads/sales), whereas retained customers buy repeatedly with lower service cost and refer peers", ["Retained customers pay 0% margin", "Acquisition is always free", "Churn increases CLV"], "Reichheld showed 5% retention lift can boost profits 25-95%.")
        else:
            num_dist = 30 + (v % 5) * 5
            acv_dist = 75 + (v % 4) * 5
            return (top, f"Retail Audit #{v+1}: A beverage brand is stocked in {num_dist}% of total outlets (Numeric Distribution), which represent {acv_dist}% of total market beverage sales (ACV Distribution). What does this gap tell the Sales VP?", "The brand has successfully prioritized high-volume supermarkets/modern trade over tiny low-volume kiosks", ["The brand is only in rural villages", "Supermarkets refuse the brand", "Distribution is failing"], "ACV >> Numeric indicates smart key-account targeting.")

    return _pack("MBA-MM", "marketing_management", specs, concepts, num_items, multi_items, scen)


def get_core_mba_1_sets():
    return (
        _managerial_economics_sets()
        + _accounting_for_managers_sets()
        + _quantitative_methods_sets()
        + _ob_hr_sets()
        + _marketing_management_sets()
    )
