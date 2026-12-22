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
# 6. Financial Management (financial_management)
# ---------------------------------------------------------------------------
def _financial_management_sets():
    t = [
        "capital_budgeting_under_risk",
        "cost_of_capital_and_valuation",
        "capital_structure_theories_mm_trade_off",
        "working_capital_and_dividend_policy",
        "mergers_acquisitions_and_restructuring",
    ]
    specs = [
        ("NPV, IRR, MIRR & Capital Rationing", "Multiple IRRs, Scale Conflicts & Profitability Index", t[0]),
        ("Capital Budgeting Under Risk & Real Options", "Certainty Equivalent, Sensitivity, Monte Carlo & Abandonment", t[0]),
        ("Cost of Equity, Debt & WACC", "CAPM, Gordon Growth, Tax Shield & Marginal WACC", t[1]),
        ("Corporate Valuation: DCF & Multiples", "Terminal Value, FCFF/WACC & Relative Multiples", t[1]),
        ("Modigliani-Miller (MM) Propositions I & II", "Irrelevance, Tax Shield & Homemade Leverage", t[2]),
        ("Trade-Off, Pecking Order & Agency Costs", "Financial Distress, Asymmetric Info & Optimal Leverage", t[2]),
        ("Operating, Financial & Combined Leverage", "EBIT-EPS Indifference & Degree of Financial Leverage", t[2]),
        ("Working Capital Policy & Cash Management", "Baumol, Miller-Orr, Factoring & Credit Scoring", t[3]),
        ("Dividend Policy: Walter, Gordon & MM", "Clientele Effect, Signaling & Share Buybacks", t[3]),
        ("M&A: Synergy, Exchange Ratio & Accretion", "EPS Dilution, LBOs & Hostile Takeover Defenses", t[4]),
        ("Corporate Restructuring & Spin-Offs", "Demergers, Carve-Outs, Slump Sale & Distressed M&A", t[4]),
        ("Project Finance & Infrastructure Debt", "Non-Recourse SPVs, DSCR & Waterfall Covenants", t[0]),
        ("Lease vs Buy Financial Evaluation", "NAL (Net Advantage of Leasing) & After-Tax Borrowing", t[1]),
        ("Treasury & Interest Rate Risk", "Duration, Convexity & Interest Rate Swaps", t[1]),
        ("Buybacks vs Dividends in India", "Tax Efficiency, Capital Allocation & Cash Hoarding", t[3]),
        ("Behavioral Corporate Finance", "Managerial Overconfidence & Market Timing", t[2]),
        ("Cross-Border Valuation & Country Risk", "Sovereign Spread, WACC Adjustment & Remittance Risk", t[1]),
        ("Private Equity & LBO Modeling", "Debt Paydown, IRR Drivers & Management Rollover", t[4]),
        ("Credit Rating & Default Risk", "Altman Z-Score & Merton Structural Model", t[2]),
        ("CFO Corporate Finance Capstone", "Integrated Capital Allocation & M&A Case", t[4]),
    ]

    concepts = [
        (t[0], "When evaluating two mutually exclusive projects of different scales or cash-flow timings, why should NPV take precedence over IRR?",
         "NPV assumes intermediate cash flows reinvest at the realistic Cost of Capital (WACC) and measures absolute rupee wealth added, avoiding scale bias and multiple-IRR traps",
         ["IRR always maximizes rupee wealth", "NPV ignores time value of money", "IRR never produces multiple roots"],
         "Modified IRR (MIRR) fixes the reinvestment-rate flaw of standard IRR."),
        (t[0], "In Capital Budgeting under Risk, what does 'Certainty Equivalent (CE)' method adjust?",
         "Multiplies risky expected cash flows by certainty-equivalent coefficients alpha_t (0 to 1) in the numerator, discounting at the RISK-FREE rate (avoiding double-counting risk)",
         ["Raises discount rate in denominator", "Ignores cash flow variance", "Uses IRR only"],
         "Risk-adjusted discount rate adjusts the denominator; CE adjusts the numerator."),
        (t[0], "What is a 'Real Option' to Abandon or Expand in capital budgeting?",
         "Managerial flexibility to alter a project mid-flight (scale up if demand booms, exit/salvage if demand flops), adding option value to static NPV",
         ["A stock option granted to CEOs", "A futures contract on wheat", "Ignoring downside scenarios"],
         "Expanded NPV = Static NPV + Real Option Value."),
        (t[0], "Under Hard Capital Rationing with divisible independent projects, how should projects be ranked?",
         "By Profitability Index (PI = PV of inflows / Initial Outlay) or NPV per rupee invested",
         ["By shortest Payback Period", "By highest Accounting Rate of Return", "By largest initial outlay"],
         "For indivisible projects, integer linear programming is used."),
        (t[1], "In DCF Terminal Value using Gordon Growth Model, why MUST the perpetual growth rate g be strictly less than WACC (and typically <= nominal GDP growth)?",
         "Otherwise the formula FCFF/(WACC - g) explodes to infinity/negative, and no firm can grow faster than the global economy forever",
         ["Because g must exceed WACC", "Because WACC is always 0%", "Because depreciation equals infinity"],
         "Small changes in g heavily sway Terminal Value, requiring sensitivity tables."),
        (t[1], "In CAPM, when unlevering and re-levering Beta for a comparable firm (Hamada Equation), why is Beta adjusted?",
         "To strip out the peer firm's financial leverage risk (obtaining Asset Beta) and re-apply the target firm's own Debt/Equity ratio",
         ["To eliminate market risk completely", "To adjust for inflation", "To compute dividend yield"],
         "Beta_L = Beta_U * [1 + (1 - T)(D/E)]."),
        (t[2], "What does Modigliani-Miller Proposition I (WITH corporate taxes) conclude?",
         "Firm value increases linearly with Debt by the Present Value of the Interest Tax Shield: V_L = V_U + T_c * D",
         ["Capital structure is completely irrelevant even with taxes", "100% equity is always optimal", "Debt destroys tax shields"],
         "In reality, rising financial distress costs offset tax shields (Static Trade-Off Theory)."),
        (t[2], "According to Myers & Majluf's 'Pecking Order Theory' (1984), in what order do firms prefer to raise capital?",
         "Internal Retained Earnings -> Safe Debt -> Hybrid/Risky Debt -> External Equity (last resort)",
         ["External Equity -> Debt -> Retained Earnings", "Debt -> Equity -> Cash", "Always 100% Equity"],
         "Driven by asymmetric information: issuing new equity signals management thinks shares are overvalued."),
        (t[2], "What is the 'Asset Substitution (Risk-Shifting)' agency cost of excessive debt?",
         "Shareholders of a near-distressed leveraged firm have incentives to take excessively risky negative-NPV gambles because upside accrues to equity while downside falls on bondholders",
         ["Buying risk-free T-bills", "Paying off all debt early", "Raising equity dividends"],
         "Debt covenants restrict risky asset sales and capex."),
        (t[2], "What does the 'EBIT-EPS Indifference Point' identify?",
         "The exact EBIT level at which two alternative financing plans (e.g., Debt vs Equity) yield identical Earnings Per Share (EPS)",
         ["Break-even sales for zero EBIT", "Zero tax rate", "WACC minimum"],
         "Above the indifference EBIT, the higher-leverage plan yields higher EPS."),
        (t[3], "In the Miller-Orr Cash Management Model, when cash hits the Upper Limit H, what action is taken?",
         "Buy marketable securities to bring cash balance back down to the Return Point Z (where H = 3Z - 2L)",
         ["Borrow short-term debt", "Do nothing", "Drop cash to zero"],
         "When cash hits Lower Limit L, sell securities to restore cash to Z."),
        (t[3], "What does Modigliani-Miller Dividend Irrelevance (1961) prove in perfect capital markets?",
         "Firm value depends solely on investment earning power, not how earnings are split between dividends and retained earnings (investors can create 'homemade dividends')",
         ["Dividends always double stock prices", "Zero-dividend firms go bankrupt", "Taxes favor dividends"],
         "In imperfect markets, signaling, agency free-cash-flow, and tax clienteles make payout policy relevant."),
        (t[3], "Under James Walter's Dividend Valuation Model, if Return on Investment r > Cost of Equity k (a growth firm), what is the optimal payout ratio?",
         "0% payout (retain 100% of earnings to compound at r > k)",
         ["100% payout", "50% payout", "Indifferent"],
         "If r < k (declining firm), optimal payout is 100%."),
        (t[3], "What is 'Without-Recourse Factoring' of receivables?",
         "Selling accounts receivable to a factor at a discount where the factor absorbs the credit/default risk of the buyer",
         ["Pledging inventory with full borrower liability", "A long-term bond", "Delaying vendor payments"],
         "Improves cash conversion and transfers bad-debt risk."),
        (t[4], "In a stock-for-stock M&A deal, when is a merger immediately EPS-accretive for the acquirer (assuming zero immediate synergy)?",
         "When the Acquirer's P/E ratio is HIGHER than the Target's acquisition P/E ratio (buying cheaper earnings with expensive stock)",
         ["When Acquirer P/E < Target P/E", "Only in all-cash deals", "Never"],
         "Note: EPS accretion alone does NOT prove NPV value creation!"),
        (t[4], "In M&A, what is a 'Poison Pill' (Shareholder Rights Plan) defense?",
         "Allows existing shareholders (excluding the hostile bidder) to buy additional shares at a deep discount once a threshold stake (e.g., 15%) is crossed, massively diluting the acquirer",
         ["Selling the crown jewel factory", "Taking on 100% debt", "Filing for bankruptcy"],
         "Forces hostile bidders to negotiate with the target's Board."),
        (t[4], "What distinguishes a 'Spin-Off' (Demerger) from an 'Equity Carve-Out'?",
         "Spin-off distributes subsidiary shares pro-rata to existing parent shareholders (no cash raised); Carve-out sells a minority stake of the subsidiary to public investors via IPO (raises cash)",
         ["Spin-off raises huge IPO cash", "Carve-out distributes shares free", "Both merge two rivals"],
         "Unlock value from conglomerate discounts."),
        (t[4], "Why do Leveraged Buyouts (LBOs) target mature firms with stable, predictable cash flows and low existing debt?",
         "High steady cash flows reliably service heavy acquisition debt interest/principal paydown, amplifying Private Equity sponsor IRR",
         ["Because startups have predictable cash flows", "Because LBOs use zero debt", "Because high volatility helps debt service"],
         "IRR comes from EBITDA growth, multiple expansion, and debt deleveraging."),
        (t[4], "What is the 'Altman Z-Score' used for?",
         "Multivariate discriminant model combining 5 financial ratios to predict corporate bankruptcy probability within 2 years",
         ["Measuring brand equity", "Pricing European call options", "Forecasting GDP"],
         "Z < 1.81 signals distress zone for manufacturing firms."),
        (t[4], "In Lease vs Buy analysis, why are lease cash flows and debt-displacement benefits discounted at the AFTER-TAX cost of borrowing rather than WACC?",
         "Because lease obligations are fixed contractual financing commitments equivalent in risk to secured debt, not operating project risk",
         ["Because WACC is always lower than debt cost", "Because leases have equity beta", "To inflate NPV"],
         "NAL > 0 favors leasing over borrowing-and-buying."),
    ]

    num_items = []
    for i in range(20):
        # WACC calculation
        e_wt = 0.60 + (i % 3) * 0.10     # 0.6, 0.7, 0.8
        d_wt = round(1.0 - e_wt, 2)
        ke = 11.0 + (i // 3) * 0.5
        kd_pre = 8.0 + (i % 4) * 0.5
        tax = 0.25
        wacc = round(e_wt * ke + d_wt * kd_pre * (1.0 - tax), 2)
        num_items.append((t[1], f"A company's capital structure is {int(e_wt*100)}% Equity and {int(d_wt*100)}% Debt. Cost of Equity (Ke) is {ke:.1f}%, pre-tax Cost of Debt (Kd) is {kd_pre:.1f}%, and corporate tax rate is 25%. Compute WACC in % (to 2 decimal places).", wacc, f"WACC = {e_wt:.2f}({ke:.1f}%) + {d_wt:.2f}({kd_pre:.1f}%)(1-0.25) = {wacc:.2f}%.", 0.03, "%"))
    for i in range(20):
        # CAPM Ke = Rf + Beta*(Rm - Rf)
        rf = 6.0 + (i % 3) * 0.5
        rm = 13.0 + (i % 4)
        beta = round(0.8 + (i // 4) * 0.15, 2)
        ke = round(rf + beta * (rm - rf), 2)
        num_items.append((t[1], f"Using CAPM, Risk-Free Rate Rf = {rf:.1f}%, Expected Market Return Rm = {rm:.1f}%, and Equity Beta = {beta:.2f}. Calculate Required Cost of Equity in % (to 2 decimal places).", ke, f"Ke = {rf:.1f} + {beta:.2f}({rm:.1f} - {rf:.1f}) = {ke:.2f}%.", 0.03, "%"))
    for i in range(20):
        # Gordon Growth Stock Valuation: P0 = D1 / (Ke - g)
        d1 = 10 + i * 2
        ke = 0.14
        g = 0.06 + (i % 3) * 0.01  # 0.06, 0.07, 0.08
        p0 = round(d1 / (ke - g), 2)
        num_items.append((t[1], f"A firm is expected to pay next-year dividend D1 = Rs {d1}, growing perpetually at g = {int(g*100)}% per year. If Cost of Equity Ke = 14%, compute the intrinsic share price P0 in Rs (to 2 decimal places).", p0, f"P0 = {d1} / (0.14 - {g:.2f}) = Rs {p0:.2f}.", 0.05, "Rs"))
    for i in range(20):
        # MM With Taxes: VL = VU + Tc * D
        if i % 2 == 0:
            vu = 1000 + (i // 2) * 200
            debt = 400 + (i // 2) * 50
            tc = 0.30
            vl = round(vu + tc * debt, 2)
            num_items.append((t[2], f"Under Modigliani-Miller with corporate taxes, an unlevered firm has value Vu = Rs {vu} Cr. It issues Rs {debt} Cr of perpetual debt at a 30% corporate tax rate (ignoring distress costs). What is the levered firm value VL in Rs Cr?", vl, f"VL = Vu + Tc*D = {vu} + 0.30({debt}) = Rs {vl:.1f} Cr.", 0.05, "Rs Cr"))
        else:
            # Degree of Financial Leverage = EBIT / (EBIT - Interest)
            ebit = 300 + (i // 2) * 50
            intr = 60 + (i % 4) * 20
            dfl = round(ebit / (ebit - intr), 2)
            num_items.append((t[2], f"A firm reports EBIT = Rs {ebit} lakh and annual Debt Interest = Rs {intr} lakh (no preference dividend). Compute its Degree of Financial Leverage (DFL) (to 2 decimal places).", dfl, f"DFL = EBIT / (EBIT - Interest) = {ebit} / ({ebit} - {intr}) = {dfl:.2f}x.", 0.02, "x"))

    multi_items = [
        (t[0], "Which advantages make NPV superior to Payback Period and IRR in capital budgeting?",
         ["Accounts for time value of money over all project cash flows", "Directly measures absolute rupee wealth creation", "Avoids multiple-IRR ambiguity on non-conventional cash flows"],
         ["Ignores cash flows after initial capital recovery"], "Payback ignores post-payback cash flows and TVM."),
        (t[2], "Which real-world frictions cause capital structure to deviate from MM Irrelevance?",
         ["Corporate interest tax shields", "Direct and indirect bankruptcy/distress costs", "Asymmetric information & agency conflicts"],
         ["Zero corporate taxes and zero transaction costs"], "Taxes, distress, and agency costs drive Trade-Off and Pecking Order."),
        (t[4], "Which sources create genuine Economic Synergy in M&A?",
         ["Eliminating duplicate corporate overheads and plants (cost synergy)", "Cross-selling complementary products across combined channels (revenue synergy)", "Lower cost of debt from coinsurance / tax loss carryforwards"],
         ["Simply paying a 40% premium without operational changes"], "Premium paid must be < PV of synergies for acquirer NPV > 0."),
        (t[3], "Which motives explain why firms conduct Share Buybacks instead of regular cash dividends?",
         ["Flexibility without creating a sticky future dividend expectation", "Signaling management believes shares are undervalued", "Offsetting ESOP dilution"],
         ["Forcing all shareholders to pay higher taxes involuntarily"], "Buybacks offer payout flexibility."),
    ]

    def scen(i):
        top = t[i % 5]
        v = i // 5
        if top == t[0]:
            outlay = 100
            pv = 125 + v * 5
            pi = round(pv / outlay, 2)
            return (top, f"Capital Rationing #{v+1}: Project X requires Rs {outlay} Cr upfront and yields PV of future inflows = Rs {pv} Cr. What is its Profitability Index (PI) and NPV?", f"PI = {pi:.2f}, NPV = Rs {pv - outlay} Cr", [f"PI = {round(outlay/pv, 2):.2f}, NPV = Rs {pv} Cr", "PI = 1.00, NPV = Rs 0", "PI = 0.50, NPV = Rs -50 Cr"], f"PI = {pv}/{outlay} = {pi:.2f}; NPV = {pv} - {outlay} = Rs {pv-outlay} Cr.")
        elif top == t[1]:
            fcff_last = 100 + v * 10
            g = 0.04
            wacc = 0.11
            tv = round(fcff_last * (1 + g) / (wacc - g), 2)
            return (top, f"DCF Terminal Value #{v+1}: Year 5 FCFF is Rs {fcff_last} Cr, perpetual growth g = 4%, WACC = 11%. What is the Terminal Value at Year 5?", f"Rs {tv:,.2f} Cr", [f"Rs {round(fcff_last/(wacc-g), 2):,.2f} Cr", f"Rs {fcff_last*10:,} Cr", f"Rs {round(fcff_last/wacc, 2):,.2f} Cr"], f"TV5 = {fcff_last}(1.04) / (0.11 - 0.04) = Rs {tv:,.2f} Cr.")
        elif top == t[2]:
            ebit = 400 + v * 20
            return (top, f"Pecking Order Case #{v+1}: A profitable R&D-heavy tech firm with Rs {ebit} Cr cash reserves needs Rs 150 Cr for expansion. Under Myers-Majluf Pecking Order, which source should it tap FIRST?", "Internal Cash / Retained Earnings", ["Seasoned Public Equity Issue", "Junk Convertible Bonds", "Hostile LBO Debt"], "Internal funds avoid issuance costs and adverse equity-signaling discounts.")
        elif top == t[3]:
            r, k = 18 + (v % 4), 12
            return (top, f"Walter Dividend Model #{v+1}: A growth firm earns ROE r = {r}% vs Cost of Equity k = {k}%. What dividend payout ratio maximizes share price under Walter's formula?", "0% Payout (100% Retention)", ["100% Payout", "50% Payout", "25% Payout"], f"Since r ({r}%) > k ({k}%), every rupee retained earns more than shareholders' opportunity cost.")
        else:
            acq_pe = 25 + (v % 5)
            tgt_pe = 15 + (v % 3)
            return (top, f"M&A Accretion Check #{v+1}: Acquirer trades at P/E = {acq_pe}x and acquires Target in an all-stock swap at Target P/E = {tgt_pe}x (zero synergy assumed). What is the immediate impact on Acquirer EPS?", "EPS Accretive (Acquirer P/E > Target Deal P/E)", ["EPS Dilutive", "EPS Neutral", "Cannot occur in stock deals"], f"Buying {tgt_pe}x earnings using {acq_pe}x stock currency increases combined EPS.")

    return _pack("MBA-FM", "financial_management", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 7. Operations Management (operations_management)
# ---------------------------------------------------------------------------
def _operations_management_sets():
    t = [
        "process_analysis_and_capacity",
        "inventory_and_aggregate_planning",
        "quality_management_and_six_sigma",
        "project_management_pertcpm",
        "lean_and_theory_of_constraints",
    ]
    specs = [
        ("Process Types & Product-Process Matrix", "Job Shop, Batch, Assembly Line & Continuous Flow", t[0]),
        ("Bottleneck Analysis, Cycle Time & Little's Law", "Throughput Time, Takt Time & Utilization", t[0]),
        ("Assembly Line Balancing & Capacity Planning", "Precedence Diagrams, Theoretical Min Workstations & Efficiency", t[0]),
        ("Aggregate Operations Planning (S&OP)", "Chase, Level, Hybrid Strategies & Overtime/Subcontracting", t[1]),
        ("MRP, MRP-II & ERP Explosion", "BOM, Master Production Schedule & Lot-for-Lot", t[1]),
        ("Service & Manufacturing Queues", "M/M/1 Utilization, Waiting Time & Pooling", t[0]),
        ("Statistical Process Control (SPC)", "X-bar, R, p, c Charts & Assignable vs Common Cause", t[2]),
        ("Process Capability: Cp & Cpk", "Centered vs Off-Center Specifications & Defect PPM", t[2]),
        ("Six Sigma DMAIC & Taguchi Loss Function", "DPMO, Cost of Poor Quality & Poka-Yoke", t[2]),
        ("TQM, Deming's 14 Points & ISO 9001", "PDCA Cycle, House of Quality (QFD) & Kaizen", t[2]),
        ("Project Management: CPM & Float", "Early/Late Start, Critical Path & Total vs Free Slack", t[3]),
        ("PERT Probabilistic Scheduling", "Optimistic/Most Likely/Pessimistic & Z-Probability", t[3]),
        ("Time-Cost Trade-Off (Project Crashing)", "Crash Cost per Day & Optimal Compression", t[3]),
        ("Lean Production & Toyota Production System", "7 Wastes (Muda), Kanban, SMED & Heijunka", t[4]),
        ("Value Stream Mapping (VSM)", "Value-Added vs Non-Value-Added Lead Time", t[4]),
        ("Theory of Constraints (Goldratt)", "5 Focusing Steps, Drum-Buffer-Rope & Throughput Accounting", t[4]),
        ("Facility Layout & Cellular Manufacturing", "Group Technology, U-Shaped Cells & SLP", t[0]),
        ("Maintenance Reliability: TPM & OEE", "Availability x Performance x Quality & MTBF/MTTR", t[4]),
        ("Supply Chain Coordination & Postponement", "S&OP Integration, Risk Pooling & Bullwhip", t[1]),
        ("Operations Strategy Capstone", "Hayes-Wheelwright Stages & Order Winners/Qualifiers", t[4]),
    ]

    concepts = [
        (t[0], "In Hayes & Wheelwright's Product-Process Matrix, where do high-volume, standardized products (e.g., beverages, autos) sit?",
         "Lower-right diagonal: Assembly Line or Continuous Flow (low unit cost, low flexibility)",
         ["Upper-left Job Shop", "Fixed-position project", "Craft workshop"],
         "Operating far off the diagonal causes high cost or missed flexibility."),
        (t[0], "What does 'Takt Time' measure in pace-based assembly?",
         "Available Net Production Time per shift / Customer Demand per shift (the heartbeat pace required to match demand)",
         ["Actual machine breakdown duration", "Total inventory holding days", "Maximum overtime allowed"],
         "Cycle time at every workstation must be <= Takt Time to meet demand."),
        (t[0], "According to Little's Law (WIP = Throughput Rate x Flow Time), if a factory cuts Work-In-Process (WIP) inventory in half while maintaining the same output rate, Flow Time:",
         "Drops by 50% (halves)", ["Doubles", "Remains unchanged", "Drops to zero"],
         "Explains why lean WIP caps slash lead times."),
        (t[1], "In Sales & Operations Planning (S&OP), what is a 'Level Production Strategy'?",
         "Producing at a constant uniform daily rate all year, absorbing seasonal demand swings through inventory buildup and backlog",
         ["Hiring and firing workers every month", "Subcontracting 100% of peak output", "Closing plants in winter"],
         "Level strategy suits high-skill, high-hiring-cost environments."),
        (t[1], "In Material Requirements Planning (MRP), what are the three primary INPUTS?",
         "Master Production Schedule (MPS), Bill of Materials (BOM), and Inventory Status File",
         ["General Ledger, Tax Return, Payroll", "Advertising Plan, Sales Call Log, Cash Flow", "Balance Sheet, Equity, Dividends"],
         "Explodes end-item demand backward via lead-time offsetting."),
        (t[2], "In Process Capability analysis, why can a process have high Cp (e.g., 1.67) yet still produce many defects (low Cpk < 1.0)?",
         "Because Cp only measures potential spread (width) relative to tolerance, ignoring whether the process mean is shifted off-center toward one spec limit",
         ["Because Cpk ignores variance", "Because Cp measures mean shift", "Because tolerance is negative"],
         "Cpk = min[(USL - mu)/(3*sigma), (mu - LSL)/(3*sigma)]."),
        (t[2], "In Statistical Process Control (SPC), which control chart monitors the PROPORTION of defective items in samples of varying size?",
         "p-chart", ["X-bar chart (continuous mean)", "R-chart (continuous range)", "c-chart (count of defects per fixed unit)"],
         "Attributes use p/np/c/u charts; Variables use X-bar and R/S charts."),
        (t[2], "What is the 'Cost of Poor Quality' (COPQ) category that includes warranty claims, recalls, and lost customer goodwill?",
         "External Failure Costs (the most expensive quality cost category)",
         ["Prevention Costs", "Appraisal Costs", "Internal Failure Costs (scrap/rework before shipping)"],
         "Investing in Prevention slashes External Failure costs dramatically."),
        (t[2], "What is Genichi Taguchi's Quality Loss Function?",
         "Quality loss increases QUADRATICALLY as a product deviates from its target nominal value—even while still inside engineering tolerance limits",
         ["Zero loss inside spec limits and flat penalty outside", "Only customer refunds count", "Linear loss"],
         "Replaced the 'goalpost' view with continuous variance reduction."),
        (t[2], "What does 'QFD' (Quality Function Deployment / House of Quality) translate?",
         "Customer Voice ('Whats') systematically into measurable Engineering & Process Specifications ('Hows')",
         ["Financial ratios into tax forms", "Inventory into cash", "Salaries into bonuses"],
         "Ensures engineering specs reflect real customer priorities."),
        (t[3], "In CPM/PERT project networks, what defines the 'Critical Path'?",
         "The longest-duration path through the network with zero total slack/float; any delay on it delays the entire project",
         ["The shortest path with fewest tasks", "The cheapest path", "The path with maximum float"],
         "Multiple parallel critical paths can exist."),
        (t[3], "In Project Crashing (time-cost trade-off), which activity should be crashed first?",
         "An activity ON the Critical Path that has the LOWEST crash cost per unit time saved",
         ["The cheapest non-critical activity", "The most expensive critical activity", "Any random activity"],
         "Crashing non-critical activities adds cost without shortening project duration."),
        (t[3], "What distinguishes 'Total Float' from 'Free Float'?",
         "Total Float is how long an activity can slip without delaying project completion; Free Float is how long it can slip without delaying the Early Start of any immediate successor",
         ["Free Float is always larger than Total Float", "Total Float is always zero", "They are identical"],
         "Free Float <= Total Float."),
        (t[4], "In Toyota Production System (TPS), what are the three Japanese terms for waste, unevenness, and overburden?",
         "Muda (waste), Mura (unevenness/variability), and Muri (overburdening people/machines)",
         ["Kaizen, Kanban, Jidoka", "Gemba, Poka-Yoke, Seiri", "Heijunka, Andon, Genchi"],
         "Eliminating Mura (via Heijunka leveling) helps prevent both Muri and Muda."),
        (t[4], "What does 'SMED' (Single-Minute Exchange of Die, Shigeo Shingo) achieve?",
         "Dramatically reduces machine setup/changeover times (under 10 minutes) by converting internal setup steps (machine stopped) to external steps (machine running)",
         ["Increases batch sizes to annual runs", "Eliminates maintenance", "Replaces workers with paperwork"],
         "Enables small-lot mixed-model production without capacity loss."),
        (t[4], "In Goldratt's Theory of Constraints (TOC), what is Step 1 of the Five Focusing Steps?",
         "IDENTIFY the system's constraint (bottleneck)",
         ["Buy 10 new machines immediately", "Subordinate non-constraints first", "Maximize local efficiency at non-bottlenecks"],
         "1. Identify -> 2. Exploit -> 3. Subordinate -> 4. Elevate -> 5. Repeat (watch inertia)."),
        (t[4], "According to TOC, why is running a non-bottleneck machine at 100% utilization harmful?",
         "It merely builds excess Work-In-Process (WIP) queues in front of the bottleneck without increasing total plant throughput",
         ["It doubles finished sales", "It eliminates bottlenecks", "It saves electricity"],
         "An hour lost at a bottleneck is an hour lost for the entire system; an hour saved at a non-bottleneck is a mirage."),
        (t[4], "What are the three multipliers of Overall Equipment Effectiveness (OEE)?",
         "Availability x Performance (Speed) x Quality (First-Pass Yield)",
         ["Utilization x Cost x Price", "Safety x Ergonomics x Overtime", "Setup x Lead Time x Inventory"],
         "World-class OEE benchmark is ~85%."),
        (t[4], "What is 'Jidoka' (Autonomation) in Lean?",
         "Empowering machines and operators (via Andon cords) to automatically detect an abnormality and STOP the line immediately to prevent passing defects downstream",
         ["Running defective parts faster", "Hiding machine errors", "Replacing quality checks with warranties"],
         "Built-in quality at the source."),
        (t[4], "In Terry Hill's Operations Strategy, what distinguishes 'Order Qualifiers' from 'Order Winners'?",
         "Order Qualifiers are baseline criteria required just to be considered by customers; Order Winners are the specific capabilities that actually win the deal over rivals",
         ["Order Winners are ignored by buyers", "Order Qualifiers guarantee monopoly", "They are identical"],
         "Qualifiers and winners evolve over a product's life cycle."),
    ]

    num_items = []
    for i in range(20):
        # Takt time = Available seconds / Demand
        avail_min = 420 + (i % 3) * 30   # 420, 450, 480 min
        demand = 60 + (i // 3) * 15
        takt_sec = round((avail_min * 60) / demand, 2)
        num_items.append((t[0], f"An assembly plant operates {avail_min} net productive minutes per shift to meet daily customer demand of {demand} units. Calculate the Takt Time in seconds per unit (to 2 decimal places).", takt_sec, f"Takt Time = ({avail_min} x 60) / {demand} = {takt_sec:.2f} sec/unit.", 0.05, "sec/unit"))
    for i in range(20):
        # OEE = A * P * Q
        a = 0.85 + (i % 3) * 0.05   # 0.85, 0.90, 0.95
        p = 0.80 + (i % 4) * 0.05   # 0.80..0.95
        q = 0.90 + (i // 10) * 0.05 # 0.90, 0.95
        oee = round(a * p * q * 100.0, 2)
        num_items.append((t[4], f"A CNC line logs Availability = {int(a*100)}%, Performance Efficiency = {int(p*100)}%, and Quality Yield = {int(q*100)}% (Shift #{i+1}). Compute Overall Equipment Effectiveness (OEE) in % (to 2 decimal places).", oee, f"OEE = {a:.2f} x {p:.2f} x {q:.2f} x 100 = {oee:.2f}%.", 0.05, "%"))
    for i in range(20):
        # PERT Expected time & std dev: te = (a + 4m + b)/6
        a = 4 + (i % 4) * 2
        m = a + 3 + (i % 3) * 2
        b = m + 3 + (i // 4) * 2
        # Adjust b so (a + 4m + b) is divisible by 6:
        rem6 = (a + 4 * m + b) % 6
        b += (6 - rem6) % 6
        te = (a + 4 * m + b) // 6
        num_items.append((t[3], f"In a PERT project network, Activity K has Optimistic time a = {a} days, Most Likely m = {m} days, and Pessimistic b = {b} days. Calculate PERT Expected Time (te) in days.", float(te), f"te = ({a} + 4({m}) + {b}) / 6 = {te} days.", 0.0, "days"))
    for i in range(20):
        # Cpk calculation: USL, LSL, mu, sigma
        lsl = 90
        usl = 110
        sigma = 2.0
        mu = round(100.0 + (i % 5) * 1.0, 1)  # 100, 101, 102, 103, 104
        # make distinct by varying sigma slightly for i >= 5
        sigma = round(1.5 + (i // 5) * 0.5, 1) # 1.5, 2.0, 2.5, 3.0
        cpk = round(min((usl - mu) / (3 * sigma), (mu - lsl) / (3 * sigma)), 2)
        num_items.append((t[2], f"Specification limits for shaft diameter are LSL = {lsl} mm and USL = {usl} mm. Process mean mu = {mu:.1f} mm and process std dev sigma = {sigma:.1f} mm. Compute Cpk (to 2 decimal places).", cpk, f"Cpk = min(({usl}-{mu:.1f})/(3*{sigma:.1f}), ({mu:.1f}-{lsl})/(3*{sigma:.1f})) = {cpk:.2f}.", 0.02, "index"))

    multi_items = [
        (t[4], "Which are part of Toyota's classic Seven Wastes (Muda)?",
         ["Excess Inventory and Overproduction", "Waiting and Unnecessary Motion", "Defects and Over-processing"],
         ["Preventive TPM maintenance"], "Preventive maintenance preserves reliability, not waste."),
        (t[2], "Which phases belong to the Six Sigma DMAIC methodology?",
         ["Define and Measure", "Analyze and Improve", "Control"],
         ["Outsource and Ignore"], "DMAIC drives data-based variance reduction."),
        (t[3], "Which statements hold true for Critical Path Method (CPM) networks?",
         ["Critical activities have Total Float = 0", "Project duration equals the longest path through the network", "Crashing must target critical-path activities"],
         ["All activities always lie on the critical path"], "Non-critical paths have positive slack."),
        (t[0], "Which levers increase bottleneck capacity in process analysis?",
         ["Offloading non-critical prep work from the bottleneck (SMED)", "Adding parallel shifts/machines at the bottleneck", "Reducing defect scrap after the bottleneck"],
         ["Speeding up upstream non-bottleneck stations"], "Upstream speedups only pile up WIP."),
    ]

    def scen(i):
        top = t[i % 5]
        v = i // 5
        if top == t[0]:
            s1, s2, s3 = 20 + (v % 3) * 5, 12 + (v % 4) * 2, 25
            bneck = min(s1, s2, s3)
            return (top, f"Process Flow #{v+1}: A 3-step sequential line has capacities Step 1 = {s1} units/hr, Step 2 = {s2} units/hr, Step 3 = {s3} units/hr. What is the maximum system throughput?", f"{bneck} units/hr (governed by bottleneck Step 2)", [f"{max(s1,s2,s3)} units/hr", f"{s1+s2+s3} units/hr", "60 units/hr"], f"System capacity = min({s1}, {s2}, {s3}) = {bneck} units/hr.")
        elif top == t[1]:
            return (top, f"S&OP Choice #{v+1}: An engineering consultancy faces high seasonal peaks, cannot store 'consulting hours' as inventory, and uses skilled analysts. Which Aggregate Planning strategy fits?", "Chase / Hybrid capacity (flexible hours, part-time contractors, demand shifting)", ["Level inventory stockpiling of consulting hours", "Zero hiring ever", "Shutting down in peak season"], "Services cannot build physical finished-goods inventory.")
        elif top == t[2]:
            cp = round(1.5 + (v % 4) * 0.1, 2)
            cpk = round(0.75 + (v % 3) * 0.1, 2)
            return (top, f"SPC Audit #{v+1}: Process has Cp = {cp:.2f} (>1.33) but Cpk = {cpk:.2f} (<1.0). What is the diagnosis and immediate fix?", "Process spread is tight enough, but the mean is off-center; recenter the process mean toward target", ["Spread is too wide; buy new factory", "Process is already Six Sigma capable", "Widen customer tolerances unilaterally"], "High Cp + Low Cpk always indicates off-center mean.")
        elif top == t[3]:
            es, ls = 10 + v, 16 + v
            tf = ls - es
            return (top, f"CPM Schedule #{v+1}: Activity M has Early Start = Day {es} and Late Start = Day {ls}. What is its Total Float and is it critical?", f"Total Float = {tf} days (Non-critical)", ["Total Float = 0 days (Critical)", f"Total Float = {es+ls} days", "Activity is behind schedule"], f"Total Float = LS - ES = {ls} - {es} = {tf} days > 0.")
        else:
            return (top, f"Lean Transformation #{v+1}: A stamping press takes 90 minutes for die changeover, forcing 1-month batch runs and huge WIP. Which Lean technique directly attacks this?", "SMED (Single-Minute Exchange of Die)", ["Poka-Yoke", "Economic Order Quantity", "5-Whys only"], "SMED converts internal setup to external setup to enable small batches.")

    return _pack("MBA-OM", "operations_management", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 8. Strategic Management (strategic_management)
# ---------------------------------------------------------------------------
def _strategic_management_sets():
    t = [
        "vision_mission_and_environmental_scanning",
        "porters_five_forces_and_value_chain",
        "corporate_strategy_bcg_ge_ansoff",
        "competitive_advantage_and_resource_based_view",
        "strategy_implementation_and_balanced_scorecard",
    ]
    specs = [
        ("Strategic Intent, Vision, Mission & ESG", "Hamel-Prahalad, Purpose & Stakeholder Theory", t[0]),
        ("External Scanning: PESTEL & Scenario Planning", "Macro Forces, Strategic Groups & Key Success Factors", t[0]),
        ("Porter's Five Forces Industry Analysis", "Rivalry, Entry Barriers, Substitutes & Buyer/Supplier Power", t[1]),
        ("Value Chain & Activity Systems", "Primary vs Support Activities & Cost/Differentiation Drivers", t[1]),
        ("Porter's Generic Strategies & Stuck in the Middle", "Cost Leadership, Differentiation & Focus", t[3]),
        ("Resource-Based View (RBV) & VRIO Framework", "Valuable, Rare, Inimitable & Organized", t[3]),
        ("Dynamic Capabilities & Core Competencies", "Teece Sensing/Seizing/Transforming & Prahalad-Hamel", t[3]),
        ("Blue Ocean Strategy & Value Innovation", "ERRC Grid (Eliminate-Reduce-Raise-Create) & Strategy Canvas", t[3]),
        ("Corporate Portfolio: BCG & GE-McKinsey Matrices", "Stars, Cash Cows, Question Marks & Dogs", t[2]),
        ("Diversification: Related vs Unrelated", "Economies of Scope, Parenting Advantage & Conglomerate Discount", t[2]),
        ("Vertical Integration & Outsourcing", "Make-vs-Buy, Hold-Up Risk & Strategic Alliances", t[2]),
        ("Global Strategy: CAGE & AAA Framework", "Ghemawat Adaptation, Aggregation & Arbitrage", t[2]),
        ("M&A, Strategic Alliances & Ecosystems", "Platform Moats, Network Effects & Coopetition", t[2]),
        ("Disruptive Innovation (Christensen)", "Low-End & New-Market Disruption & Innovator's Dilemma", t[3]),
        ("McKinsey 7-S Framework", "Hard Ss (Strategy/Structure/Systems) & Soft Ss", t[4]),
        ("Balanced Scorecard & Strategy Maps", "Kaplan-Norton 4 Perspectives & Leading/Lagging KPIs", t[4]),
        ("OKRs, Strategic Control & Governance", "Premise Control, Special Alert & Board Oversight", t[4]),
        ("Turnaround & Retrenchment Strategies", "Divestment, Liquidation, Cost Restructuring & Refocus", t[2]),
        ("Digital Strategy & AI-Driven Moats", "Data Network Effects, API Ecosystems & Business Model Shifts", t[0]),
        ("CEO Strategic Management Capstone", "Multi-Framework Diagnosis & Execution Roadmap", t[4]),
    ]

    concepts = [
        (t[0], "What is 'Strategic Intent' (Hamel & Prahalad)?",
         "An ambitious, long-term obsession with winning global leadership that stretches an organization's capabilities beyond current resources",
         ["Copying last year's budget +5%", "Short-term quarterly cost cutting", "Passive reaction to rivals"],
         "Examples: Komatsu 'Encircle Caterpillar', Canon 'Beat Xerox'."),
        (t[0], "In 'Scenario Planning' (e.g., Shell), how do managers handle deep macro uncertainty?",
         "Construct 3-4 plausible, internally consistent future narratives driven by critical high-impact/high-uncertainty drivers, and build robust/flexible contingencies",
         ["Forecast one single point estimate", "Ignore macro risks", "Copy competitor annual reports"],
         "Prevents strategic tunnel vision."),
        (t[1], "In Porter's Five Forces, what does 'Industry Profitability' depend on?",
         "The collective strength of all five competitive forces (rivalry, new entrants, substitutes, buyer power, supplier power), NOT merely industry growth rate",
         ["Only whether technology is high-tech", "Only firm advertising budget", "Government tax rates alone"],
         "High-growth industries (e.g., airlines, EVs) can still have dismal average profitability if forces are intense."),
        (t[1], "In Porter's Value Chain, which are the FIVE 'Primary Activities'?",
         "Inbound Logistics, Operations, Outbound Logistics, Marketing & Sales, and Service",
         ["HR, Procurement, Finance, Legal, IT", "Strategy, Planning, Auditing, Tax, PR", "R&D, Patents, Culture, Governance, Compliance"],
         "Firm Infrastructure, HRM, Technology Development, and Procurement are Support Activities."),
        (t[1], "When is 'Supplier Bargaining Power' HIGH in Porter's Five Forces?",
         "When suppliers are concentrated (oligopoly), switching costs are high, inputs are differentiated, and suppliers pose a credible threat of forward integration",
         ["When 500 commodity suppliers compete on price", "When the buyer represents 80% of supplier sales", "When substitutes are abundant"],
         "Example: TSMC / ASML in advanced semiconductors."),
        (t[2], "In the BCG Growth-Share Matrix, how should a 'Cash Cow' (Low Market Growth, High Relative Market Share) be managed?",
         "Harvest/milk its strong cash flows with minimal incremental capex to fund 'Question Marks' and 'Stars'",
         ["Divest immediately", "Pour massive R&D into low-growth markets", "Sell at a loss"],
         "Relative Market Share = Firm's Share / Largest Rival's Share (>1.0 is high)."),
        (t[2], "In the GE-McKinsey 9-Cell Portfolio Matrix, what replaces BCG's single-metric axes?",
         "Multi-factor 'Industry Attractiveness' and 'Business Unit Competitive Strength'",
         ["Profit Margin and Debt Ratio", "Headcount and Age", "Inflation and GDP"],
         "Avoids BCG's oversimplification that share alone guarantees cash generation."),
        (t[2], "What is the 'Conglomerate Discount' in corporate strategy?",
         "Unrelated diversified conglomerates often trade at a lower market valuation than the sum of their parts if spun off, due to capital misallocation and complexity",
         ["Bulk shopping discount for factories", "A 10% sales coupon", "Lower interest rates on conglomerate bonds"],
         "Unrelated diversification creates value only via superior 'Parenting Advantage' or internal capital markets in emerging economies."),
        (t[2], "In Pankaj Ghemawat's AAA Global Strategy framework, what are the three levers?",
         "Adaptation (localizing), Aggregation (regional/global economies of scale), and Arbitrage (exploiting cross-border cost/talent differences)",
         ["Acquisition, Alliance, Audit", "Assets, Amortization, Accounting", "AI, Automation, Analytics"],
         "Often paired with the CAGE distance framework (Cultural, Administrative, Geographic, Economic)."),
        (t[3], "In Jay Barney's VRIO Framework, what yields a 'Sustained Competitive Advantage'?",
         "A resource/capability that is Valuable, Rare, Inimitable (costly to imitate due to path dependence, causal ambiguity, or social complexity), and Organized to capture value",
         ["Valuable only", "Valuable and Rare only (temporary advantage)", "Cheap and easily copied"],
         "If Valuable but common -> Competitive Parity."),
        (t[3], "According to Teece, Pisano & Shuen, what are 'Dynamic Capabilities'?",
         "The firm's ability to integrate, build, and reconfigure internal and external competences (Sensing, Seizing, Transforming) to address rapidly changing environments",
         ["Routine day-to-day administrative operations (substantive capabilities)", "Fixed factory machinery", "Static 5-year budgets"],
         "Substantive = earning a living now; Dynamic = adapting how we earn a living."),
        (t[3], "In Kim & Mauborgne's 'Blue Ocean Strategy', what does the ERRC Grid stand for?",
         "Eliminate, Reduce, Raise, Create — breaking the value-cost trade-off to achieve Value Innovation",
         ["Evaluate, Report, Review, Control", "Expand, Retain, Reduce, Cut", "Entry, Rivalry, Risk, Capital"],
         "Cirque du Soleil eliminated animals/stars and raised artistic theater."),
        (t[3], "What is Clayton Christensen's 'Disruptive Innovation'?",
         "An initially simpler, cheaper, lower-margin offering that gains a foothold in overlooked low-end or new-market segments and steadily improves until it displaces incumbents",
         ["A luxury improvement for top-tier customers (Sustaining Innovation)", "A random price cut", "A government ban"],
         "Incumbents fail because rational resource allocation favors high-margin sustaining upgrades."),
        (t[3], "What did Michael Porter mean by being 'Stuck in the Middle'?",
         "Failing to establish either lowest-cost leadership or clear differentiation, resulting in uncompetitive costs and weak pricing power",
         ["Being #2 in market share", "Having two product lines", "Operating in a mid-sized city"],
         "Rare exceptions like Toyota/IKEA combine low cost and differentiation via unique activity systems."),
        (t[3], "In Prahalad & Hamel's 'Core Competence' test, what three criteria must a core competence satisfy?",
         "Provides access to a wide variety of markets, makes a significant contribution to perceived customer benefits, and is difficult for competitors to imitate",
         ["Cheap office rent, high debt, zero R&D", "Single-product monopoly only", "High employee turnover"],
         "Example: Honda's expertise in small, high-efficiency engines."),
        (t[4], "In the McKinsey 7-S Framework, which three are the 'Hard' Ss and which four are the 'Soft' Ss?",
         "Hard: Strategy, Structure, Systems; Soft: Shared Values (superordinate goals), Style, Staff, Skills",
         ["Hard: Staff, Style, Skills; Soft: Strategy", "All 7 are financial ratios", "Only Strategy and Structure matter"],
         "Execution fails when Soft Ss are misaligned with Hard Strategy/Structure."),
        (t[4], "What are the four perspectives of Kaplan & Norton's 'Balanced Scorecard'?",
         "Financial, Customer, Internal Business Processes, and Learning & Growth",
         ["Sales, Marketing, HR, Legal", "Cash, Debt, Equity, Tax", "Plan, Do, Check, Act"],
         "Links leading non-financial drivers to lagging financial outcomes via Strategy Maps."),
        (t[4], "What is 'Premise Control' in strategic control systems?",
         "Systematically checking whether the key environmental/industry assumptions upon which the strategy was built are still valid",
         ["Locking factory gates", "Auditing petty cash", "Counting finished goods"],
         "Triggers early strategy pivots before lagging financials collapse."),
        (t[4], "What is 'Causal Ambiguity' in RBV?",
         "Competitors cannot pinpoint exactly which complex bundle of routines, culture, and tacit interactions creates a rival's advantage, preventing imitation",
         ["Confusing marketing slogans", "Bad financial accounting", "Missing mission statement"],
         "Protects Southwest Airlines and Toyota from easy copying."),
        (t[4], "In 'Coopetition' (Brandenburger & Nalebuff), when do rivals cooperate?",
         "To grow the total size of the 'value pie' (e.g., joint EV charging standards, shared industry lobbying), while still competing fiercely to divide the pie",
         ["When forming illegal price-fixing cartels", "Never", "Only after bankruptcy"],
         "Distinguishes complementors from pure competitors in the Value Net."),
    ]

    num_items = []
    # 20 HHI calculations
    for i in range(20):
        # 4 firms with shares summing to 100
        s1 = 35 + (i % 5) * 5    # 35..55
        s2 = 25 - (i % 3) * 5    # 25, 20, 15
        s3 = 20
        s4 = 100 - s1 - s2 - s3
        hhi = s1**2 + s2**2 + s3**2 + s4**2
        num_items.append((t[1], f"An industry has 4 firms with market shares {s1}%, {s2}%, {s3}%, and {s4}% (Case #{i+1}). Compute the Herfindahl-Hirschman Index (HHI).", float(hhi), f"HHI = {s1}^2 + {s2}^2 + {s3}^2 + {s4}^2 = {hhi}.", 0.0, "points"))
    # 20 BCG Relative Market Share
    for i in range(20):
        my_s = 12 + i * 2
        riv_s = 20 + (i % 4) * 5
        rms = round(my_s / riv_s, 2)
        num_items.append((t[2], f"SBU Alpha holds {my_s}% market share while the largest competitor in the segment holds {riv_s}% market share. Compute Alpha's BCG Relative Market Share (to 2 decimal places).", rms, f"Relative Market Share = {my_s} / {riv_s} = {rms:.2f}x.", 0.02, "x"))
    # 20 Balanced Scorecard weighted score
    for i in range(20):
        # weights 30%, 30%, 20%, 20%
        f_sc = 80 + (i % 4) * 5
        c_sc = 85 + (i % 3) * 5
        p_sc = 75 + (i // 4) * 4
        l_sc = 70 + (i % 5) * 5
        w_sc = round(0.30 * f_sc + 0.30 * c_sc + 0.20 * p_sc + 0.20 * l_sc, 2)
        num_items.append((t[4], f"A division's Balanced Scorecard scores are Financial (30% wt) = {f_sc}, Customer (30% wt) = {c_sc}, Internal Process (20% wt) = {p_sc}, Learning & Growth (20% wt) = {l_sc}. Compute the overall weighted BSC score.", w_sc, f"Score = 0.3({f_sc}) + 0.3({c_sc}) + 0.2({p_sc}) + 0.2({l_sc}) = {w_sc:.2f}.", 0.05, "points"))
    # 20 Value-Added / Economic Spread (ROIC - WACC) * Capital
    for i in range(20):
        cap = 500 + i * 100
        roic = 15 + (i % 4) * 2
        wacc = 11
        eva = cap * (roic - wacc) // 100
        num_items.append((t[3], f"A strategic business unit deploys Rs {cap} Cr of Invested Capital, earning ROIC = {roic}% against WACC = {wacc}%. Compute annual Economic Value Added (EVA) in Rs Cr.", float(eva), f"EVA = ({roic}% - {wacc}%) x {cap} = Rs {eva} Cr.", 0.0, "Rs Cr"))

    multi_items = [
        (t[1], "Which forces are included in Michael Porter's Five Forces framework?",
         ["Threat of New Entrants & Threat of Substitutes", "Bargaining Power of Buyers & Suppliers", "Intensity of Competitive Rivalry"],
         ["Corporate Income Tax Rate"], "Government/complementors act through the five forces."),
        (t[3], "Under Jay Barney's VRIO framework, which attributes must a resource possess for SUSTAINED competitive advantage?",
         ["Valuable and Rare", "Costly to Imitate (Inimitable)", "Organized to capture value"],
         ["Easily purchasable off-the-shelf by all rivals"], "Off-the-shelf assets yield parity at best."),
        (t[4], "Which perspectives comprise Kaplan & Norton's Balanced Scorecard?",
         ["Financial & Customer", "Internal Business Processes", "Learning and Growth"],
         ["Competitor Bankruptcy"], "Four balanced perspectives align strategy execution."),
        (t[2], "Which rationales justify Related Diversification over Unrelated Diversification?",
         ["Sharing core competencies (R&D, brand) across SBUs", "Achieving Economies of Scope in distribution", "Cross-business strategic fit"],
         ["Eliminating all operational synergy"], "Related diversification captures strategic fit."),
    ]

    def scen(i):
        top = t[i % 5]
        v = i // 5
        if top == t[0]:
            return (top, f"Environmental Scan #{v+1}: Sudden AI copyright regulation and carbon border taxes threaten a software-manufacturing exporter. Under PESTEL, which two dimensions dominate?", "Political/Legal and Ecological (Environmental)", ["Sociocultural only", "Internal HR only", "Balance sheet liquidity"], "Tariffs/laws = Political/Legal; carbon rules = Ecological.")
        elif top == t[1]:
            return (top, f"Industry Structure #{v+1}: Two aircraft makers (Boeing/Airbus) sell to 300 fragmented airlines with zero close substitutes for transoceanic travel. How is Supplier/Rival power vs Buyer power?", "High industry profitability: low substitute threat and fragmented buyers, despite duopoly rivalry", ["High buyer power forcing prices below MC", "Zero entry barriers", "Perfect competition"], "Huge capital/regulatory barriers deter entry.")
        elif top == t[2]:
            bcg = [
                ("High market growth (22%), High relative share (2.1x)", "Star — invest aggressively to hold leadership until market matures"),
                ("Low market growth (3%), High relative share (2.5x)", "Cash Cow — harvest cash to fund Stars and selective Question Marks"),
                ("High market growth (25%), Low relative share (0.3x)", "Question Mark — selectively invest to build share or divest"),
                ("Low market growth (2%), Low relative share (0.2x)", "Dog — divest, harvest, or liquidate"),
            ]
            qs, ans = bcg[v % 4]
            others = [a for _, a in bcg if a != ans]
            return (top, f"BCG Portfolio #{v+1}: SBU has {qs}. How is it classified and managed?", ans, others, f"BCG grid prescribes: {ans}.")
        elif top == t[3]:
            vrio = [
                ("Valuable = Yes, Rare = No", "Competitive Parity"),
                ("Valuable = Yes, Rare = Yes, Inimitable = No", "Temporary Competitive Advantage"),
                ("Valuable = Yes, Rare = Yes, Inimitable = Yes, Organized = Yes", "Sustained Competitive Advantage"),
                ("Valuable = No", "Competitive Disadvantage"),
            ]
            qs, ans = vrio[v % 4]
            others = [a for _, a in vrio if a != ans]
            return (top, f"VRIO Audit #{v+1}: A capability scores {qs}. What is the competitive implication?", ans, others, f"VRIO outcome is {ans}.")
        else:
            return (top, f"Strategy Execution #{v+1}: A retail chain sets an aggressive digital omnichannel strategy, yet store managers' bonuses still depend 100% on walk-in cash register sales, causing them to sabotage online orders. In McKinsey 7-S, what failed?", "Misalignment between Strategy and Systems (incentive/reward systems)", ["Too much Vision", "External PESTEL shock", "Excessive VRIO"], "Systems (incentives/KPIs) must reinforce new Strategy.")

    return _pack("MBA-SM", "strategic_management", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 9. Business Law, Ethics & Governance (business_law_ethics)
# ---------------------------------------------------------------------------
def _business_law_ethics_sets():
    t = [
        "contract_and_sale_of_goods_acts",
        "companies_act_2013_and_sebi_lodr",
        "ibc_fema_and_competition_law",
        "corporate_governance_and_csr",
        "business_ethics_and_whistle_blowing",
    ]
    specs = [
        ("Indian Contract Act: Offer, Consideration & Capacity", "Void vs Voidable, Free Consent & Privity", t[0]),
        ("Breach, Indemnity, Guarantee & Agency", "Hadley v Baxendale Damages, Bailment & Pledge", t[0]),
        ("Sale of Goods Act 1930", "Conditions vs Warranties, Caveat Emptor & Unpaid Seller", t[0]),
        ("Companies Act 2013: Incorporation & Oppression", "Lifting Corporate Veil, MOA/AOA & Class Action", t[1]),
        ("Board Composition, Meetings & KMP", "Independent Directors, Related Party Transactions & Quorum", t[1]),
        ("SEBI (LODR) Regulations & Insider Trading", "UPSI, Trading Windows, Audit Committee & Materiality", t[1]),
        ("Insolvency & Bankruptcy Code (IBC) 2016", "CIRP Timelines, CoC 66% Vote, Section 29A & Waterfall", t[2]),
        ("Competition Act 2002 (CCI)", "Anti-Competitive Agreements, Cartels, Abuse & Combinations", t[2]),
        ("FEMA 1999 & PMLA Compliance", "Current vs Capital Account, ECB & Anti-Money Laundering", t[2]),
        ("Corporate Governance Models & Committees", "Cadbury, Kotak Committee, Agency vs Stewardship", t[3]),
        ("CSR Mandate (Section 135) & BRSR", "2% Spend Rule, Eligibility Thresholds & Schedule VII", t[3]),
        ("ESG Reporting, BRSR Core & Greenwashing", "SEBI Top-1000 Mandate & Value-Chain Disclosures", t[3]),
        ("Ethical Frameworks: Utilitarian, Kantian & Virtue", "Deontology, Justice & Stakeholder Capitalism", t[4]),
        ("Whistleblowing & Vigil Mechanism", "Section 177(9), Protected Disclosures & Retaliation Ban", t[4]),
        ("Anti-Bribery: Prevention of Corruption, FCPA & UKBA", "Facilitation Payments, Third-Party Due Diligence", t[4]),
        ("Data Privacy: DPDP Act 2023 & IP Governance", "Consent Managers, Data Fiduciaries & Penalties", t[2]),
        ("Negotiable Instruments & Cheque Dishonour", "Section 138 NI Act, Holder in Due Course", t[0]),
        ("Consumer Protection Act 2019 & E-Commerce", "CCPA, Product Liability & Dark Patterns", t[0]),
        ("Board Fiduciary Duties & Business Judgment Rule", "Section 166 Duty of Care, Loyalty & Conflict Disclosure", t[3]),
        ("Corporate Legal & Governance Capstone", "Boardroom Crisis, IBC & SEBI Compliance Case", t[1]),
    ]

    concepts = [
        (t[0], "Under the Indian Contract Act 1872, what is the rule in 'Hadley v. Baxendale' (Section 73) for contract breach damages?",
         "Only ordinary damages naturally arising in the usual course—or special damages expressly communicated at contract formation—are recoverable; remote/indirect losses are excluded",
         ["All remote speculative losses are always payable", "Punitive criminal fines apply automatically", "Zero damages are ever recoverable"],
         "Limits open-ended consequential liability."),
        (t[0], "Under the Sale of Goods Act 1930, how does a 'Condition' differ from a 'Warranty'?",
         "Breach of a Condition goes to the root of the contract, entitling the buyer to REPUDIATE (reject goods + claim damages); breach of a Warranty gives a claim for DAMAGES only",
         ["Breach of warranty cancels the contract", "Condition only gives damages", "They are identical"],
         "Section 12 of Sale of Goods Act."),
        (t[0], "What are the two core rights of an 'Unpaid Seller' against the goods under the Sale of Goods Act?",
         "Right of Lien (retaining possession while buyer is solvent/unpaid), Stoppage in Transit (if buyer turns insolvent), and Resale",
         ["Right to arrest the buyer", "Right to seize unrelated property", "Zero rights once shipped"],
         "Protects credit sellers."),
        (t[0], "Under Section 138 of the Negotiable Instruments Act 1881, within how many days of bank return memo must the payee send a written demand notice for a bounced cheque?",
         "30 days (and drawer gets 15 days from receipt to pay before criminal complaint)",
         ["7 days", "90 days", "365 days"],
         "Bounced cheque for legally enforceable debt is a compoundable criminal offense."),
        (t[1], "Under SEBI (LODR) Regulations, when a listed company has a regular EXECUTIVE Chairperson, what minimum fraction of the Board must be Independent Directors?",
         "At least one-half (50%)",
         ["At least one-third (33.3%)", "25%", "10%"],
         "If Chairperson is non-executive (and not promoter-related), minimum is 1/3rd."),
        (t[1], "Under SEBI (LODR), what is the minimum composition of the Audit Committee of a listed entity?",
         "Minimum 3 directors, with at least two-thirds (2/3rd) Independent Directors, and the Chairperson must be an Independent Director",
         ["100% Executive Directors", "Chaired by CEO", "Only 1 member"],
         "All members must be financially literate."),
        (t[1], "Under SEBI (Prohibition of Insider Trading) Regulations, what is 'UPSI'?",
         "Unpublished Price Sensitive Information—non-public info (e.g., quarterly results, M&A, dividends) likely to materially affect share price upon publication",
         ["Public press releases", "Stock exchange closing prices", "Annual marketing brochures"],
         "Insiders cannot trade or communicate UPSI while in possession."),
        (t[1], "What does the doctrine of 'Lifting the Corporate Veil' permit courts to do?",
         "Look past the separate legal personality of a company (Salomon v Salomon) to hold promoters/directors personally liable in cases of fraud, tax evasion, or sham entities",
         ["Dissolve all public companies", "Eliminate limited liability for passive retail shareholders", "Skip AGM meetings"],
         "Prevents misuse of corporate form."),
        (t[2], "Under Section 33 of the Insolvency and Bankruptcy Code (IBC) 2016, what happens if the Committee of Creditors (CoC) fails to approve a Resolution Plan within the maximum CIRP timeline?",
         "The NCLT (Adjudicating Authority) must pass an order for LIQUIDATION of the corporate debtor",
         ["Management returns automatically to defaulting promoters", "Debts are erased without asset sale", "CIRP runs forever"],
         "Or if CoC votes >= 66% for liquidation earlier."),
        (t[2], "What voting threshold of the Committee of Creditors (CoC) is required under IBC 2016 to approve a Resolution Plan?",
         "At least 66% of voting share of financial creditors",
         ["Simple 51% majority", "100% unanimous", "25%"],
         "Section 29A also bars wilful defaulters/errant promoters from bidding."),
        (t[2], "In IBC Section 53 Liquidation Waterfall, which claims rank ABOVE unsecured financial creditors?",
         "Insolvency resolution costs -> Workmen's dues (24 mos) & Secured creditors (pari passu) -> Wages of other employees (12 mos)",
         ["Equity preference shareholders", "Promoter dividends", "Unsecured trade vendors rank #1"],
         "Government statutory dues rank below unsecured financial creditors."),
        (t[2], "Under Section 3 of India's Competition Act 2002, which horizontal agreements (e.g., price-fixing cartels, bid-rigging) are PRESUMED to have an Appreciable Adverse Effect on Competition (AAEC)?",
         "Horizontal agreements (Per Se / Presumed AAEC)",
         ["Vertical exclusive distribution always", "R&D joint ventures", "Patent licensing"],
         "Vertical restraints are judged under Rule of Reason."),
        (t[2], "Under India's Digital Personal Data Protection (DPDP) Act 2023, what is a 'Data Fiduciary'?",
         "Any person/entity who alone or with others determines the purpose and means of processing personal data of a Data Principal",
         ["Only government tax officers", "The individual consumer", "Cloud cables"],
         "Significant Data Fiduciaries face DPO, DPIA, and independent audit mandates."),
        (t[3], "Under Section 135 of Companies Act 2013, when is Corporate Social Responsibility (CSR) mandatory for a company?",
         "If in the immediately preceding financial year: Net Worth >= Rs 500 Cr, OR Turnover >= Rs 1,000 Cr, OR Net Profit >= Rs 5 Cr",
         ["Only if Turnover >= Rs 10,000 Cr", "All startups regardless of profit", "Only listed PSUs"],
         "Must spend >= 2% of average net profits of preceding 3 FYs on Schedule VII activities."),
        (t[3], "Under Section 166 of the Companies Act 2013, a Director owes fiduciary duties to:",
         "Promote the objects of the company for the benefit of its members as a whole, and in the best interests of the company, employees, shareholders, community, and environment",
         ["Solely the majority promoter family", "Only short-term day traders", "Competitors"],
         "Codifies enlightened stakeholder governance."),
        (t[3], "What is 'BRSR' (Business Responsibility and Sustainability Reporting) mandated by SEBI?",
         "Standardized ESG disclosure framework mandatory for the top 1,000 listed companies in India by market capitalization",
         ["A voluntary tax form", "A customs shipping bill", "A bank loan application"],
         "SEBI introduced BRSR Core with reasonable assurance for top listed firms."),
        (t[4], "How does Kantian Deontological Ethics judge an action (e.g., bribing a regulator)?",
         "By whether the action follows universal moral duty and respects humans as ends in themselves—never mere means—regardless of profitable consequences",
         ["By maximizing short-term shareholder profit", "By whether you get caught", "By cost-benefit utility alone"],
         "Categorical Imperative: would you will it to be a universal law?"),
        (t[4], "Under Section 177(9) of Companies Act 2013 & SEBI LODR, what must listed/prescribed companies establish for whistleblowers?",
         "A Vigil Mechanism providing direct access to the Chairperson of the Audit Committee and adequate safeguards against victimization of whistleblowers",
         ["Mandatory firing of whistleblowers", "Public shaming boards", "CEO-only private inbox"],
         "Protects good-faith reporting of fraud or ethics breaches."),
        (t[4], "How does the UK Bribery Act 2010 treat 'Facilitation Payments' (grease payments to speed up routine customs/permits) vs the US FCPA?",
         "UK Bribery Act strictly PROHIBITS even small facilitation payments (and covers private-sector commercial bribery too), whereas FCPA has a narrow exception for routine governmental action",
         ["UK Bribery Act encourages facilitation bribes", "FCPA bans nothing", "Both apply only in Asia"],
         "Global MNCs generally ban all facilitation payments."),
        (t[4], "What is 'Greenwashing' in corporate ethics and marketing?",
         "Misleading consumers or investors with unsubstantiated, exaggerated, or selective claims about environmental sustainability",
         ["Recycling factory wastewater", "Publishing audited Scope 3 emissions", "Installing solar panels"],
         "Policed by CCPA in India and FTC/EU globally."),
    ]

    num_items = []
    for i in range(20):
        # CSR 2% of average 3-year net profit
        p1 = 10 + i * 2
        p2 = 12 + i * 2
        p3 = 14 + i * 2
        avg = (p1 + p2 + p3) / 3.0
        csr = round(avg * 0.02, 2)
        num_items.append((t[3], f"A company's Section 198 Net Profits for the preceding 3 financial years are Rs {p1} Cr, Rs {p2} Cr, and Rs {p3} Cr. Calculate its minimum mandatory annual CSR spend under Section 135 (2% of 3-year average) in Rs Cr.", csr, f"Avg profit = ({p1}+{p2}+{p3})/3 = {avg:.2f} Cr. 2% CSR = Rs {csr:.2f} Cr.", 0.02, "Rs Cr"))
    for i in range(20):
        # Board Independence 50% vs 1/3rd
        board_sz = 8 + (i % 5) * 2  # 8, 10, 12, 14, 16
        if i < 10:
            min_id = board_sz // 2
            num_items.append((t[1], f"A listed company has {board_sz} directors on its Board and an EXECUTIVE Chairperson (Board Case #{i+1}). Under SEBI LODR, what is the minimum number of Independent Directors required?", float(min_id), f"With an Executive Chairperson, >= 50% must be independent: {board_sz}/2 = {min_id}.", 0.0, "directors"))
        else:
            # Audit committee 2/3rd of N
            ac_sz = 3 + (i % 3) * 3   # 3, 6, 9
            min_ac_id = (ac_sz * 2) // 3
            num_items.append((t[1], f"A listed company's Audit Committee has {ac_sz} members (AC Case #{i+1}). Under SEBI LODR, what is the minimum number of Independent Directors required on this committee?", float(min_ac_id), f"Minimum 2/3rd of {ac_sz} = {min_ac_id} Independent Directors.", 0.0, "directors"))
    for i in range(20):
        # IBC CoC 66% threshold
        total_debt = 300 + i * 50
        req = round(total_debt * 0.66, 2)
        num_items.append((t[2], f"In a CIRP under IBC 2016, total admitted financial creditor voting share is Rs {total_debt} Cr. What minimum rupee voting share (66%) is needed in the Committee of Creditors to approve a Resolution Plan?", req, f"66% x {total_debt} = Rs {req:.2f} Cr.", 0.05, "Rs Cr"))
    for i in range(20):
        # Quorum for Board Meeting: max(2, 1/3 of total strength, rounded up)
        strength = 6 + (i % 6) * 3   # 6, 9, 12, 15, 18, 21 -> 1/3 is 2,3,4,5,6,7
        quorum = max(2, strength // 3)
        num_items.append((t[1], f"Under Section 174 of Companies Act 2013, a company has {strength} directors on its Board (Quorum Case #{i+1}). What is the minimum quorum required for a valid Board Meeting?", float(quorum), f"Quorum = higher of 2 or 1/3rd of {strength} = {quorum} directors.", 0.0, "directors"))

    multi_items = [
        (t[1], "Which committees are mandatory for top listed companies under Companies Act 2013 & SEBI LODR?",
         ["Audit Committee", "Nomination and Remuneration Committee (NRC)", "Stakeholders Relationship Committee"],
         ["Secret Pricing Cartel Committee"], "Risk Management Committee is also mandatory for top 1,000 listed firms."),
        (t[2], "Under Section 29A of IBC 2016, who is DISQUALIFIED from submitting a Resolution Plan?",
         ["An undischarged insolvent", "A wilful defaulter as classified by RBI", "A promoter of an NPA account overdue for >= 1 year"],
         ["An unrelated solvent strategic investor"], "Section 29A prevents errant promoters from buying back assets at a haircut."),
        (t[3], "Which triggers independently mandate Section 135 CSR compliance in India?",
         ["Net Worth >= Rs 500 crore", "Turnover >= Rs 1,000 crore", "Net Profit >= Rs 5 crore"],
         ["Headcount >= 20 employees"], "Any one of the three financial thresholds triggers CSR."),
        (t[0], "Which elements are essential for a valid contract under Section 10 of Indian Contract Act 1872?",
         ["Free consent of competent parties", "Lawful consideration and lawful object", "Not expressly declared void"],
         ["Mandatory notarization on Rs 10,000 stamp paper for all oral offers"], "Valid contracts can be oral unless a specific statute requires writing."),
    ]

    def scen(i):
        top = t[i % 5]
        v = i // 5
        if top == t[0]:
            return (top, f"Contract Dispute #{v+1}: A supplier fails to deliver custom industrial dies by the contracted date; buyer claims lost profits from an undisclosed secret luxury export order the supplier never knew about. Under Hadley v. Baxendale, is this special loss recoverable?", "No—unless the special circumstances were communicated to the supplier when forming the contract", ["Yes, 100% of all remote losses always", "Only if buyer pays double", "Contract becomes void ab initio"], "Section 73 excludes remote/uncommunicated special damages.")
        elif top == t[1]:
            return (top, f"SEBI Compliance #{v+1}: A CFO buys company shares 3 days before an unannounced 40% dividend declaration during a closed trading window. Which offense occurred?", "Insider Trading while in possession of UPSI", ["Legal ESOP exercise", "Permitted CSR spend", "Routine dividend reinvestment"], "Violates SEBI (PIT) Regulations 2015.")
        elif top == t[2]:
            return (top, f"CCI Antitrust #{v+1}: Four cement producers meet privately at a hotel and agree to cut output by 15% together to raise prices. Under Section 3(3) of Competition Act 2002, how does CCI treat this?", "Presumed Appreciable Adverse Effect on Competition (Cartel)", ["Permitted vertical alliance", "Protected trade secret", "CSR initiative"], "Output limitation and price fixing are hard-core cartels.")
        elif top == t[3]:
            return (top, f"CSR Governance #{v+1}: A profitable company with Rs 8 Cr net profit fails to spend its 2% CSR budget on any ongoing project by March 31. What must it do with the unspent non-ongoing-project amount under Section 135?", "Transfer the unspent amount to a Schedule VII Fund (e.g., PM National Relief Fund) within 6 months of FY end", ["Distribute it as promoter bonus", "Ignore it completely", "Pay it to auditors"], "Ongoing-project unspent funds go to a special Unspent CSR Account for 3 years.")
        else:
            return (top, f"Whistleblower Case #{v+1}: An internal accountant reports revenue falsification by the VP Finance via the Vigil Mechanism, and the VP immediately demotes the accountant. What governance rule was violated?", "Retaliation protection under Section 177(9) & SEBI LODR Vigil Mechanism", ["VP has absolute firing power", "Accountant violated NDA by reporting fraud", "Audit Committee must ignore anonymous/internal tips"], "Vigil mechanism mandates non-retaliation and direct Audit Committee access.")

    return _pack("MBA-BLE", "business_law_ethics", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 10. Research Methodology (research_methodology)
# ---------------------------------------------------------------------------
def _research_methodology_sets():
    t = [
        "research_design_and_hypotheses",
        "sampling_and_data_collection",
        "scaling_and_questionnaire_design",
        "multivariate_techniques",
        "report_writing_and_ethics",
    ]
    specs = [
        ("Research Philosophy & Problem Formulation", "Positivism, Interpretivism, Inductive vs Deductive", t[0]),
        ("Exploratory, Descriptive & Causal Designs", "Cross-Sectional, Longitudinal & Experimental Controls", t[0]),
        ("Experimental Validity: Internal & External", "Solomon Four-Group, Maturation, History & Placebo", t[0]),
        ("Probability Sampling Designs", "Simple Random, Stratified, Cluster & Systematic", t[1]),
        ("Non-Probability Sampling & Sample Size", "Snowball, Quota, Purposive & Cochran's Formula", t[1]),
        ("Primary vs Secondary Data & Qualitative Methods", "Focus Groups, Depth Interviews & Grounded Theory", t[1]),
        ("Measurement Scales: NOIR Hierarchy", "Nominal, Ordinal, Interval & Ratio Properties", t[2]),
        ("Attitude Scaling: Likert, Semantic & Stapel", "Conjoint, Thurstone & Questionnaire Bias", t[2]),
        ("Reliability & Validity Assessment", "Cronbach's Alpha, Test-Retest, Convergent & Discriminant", t[2]),
        ("Parametric vs Non-Parametric Tests", "Mann-Whitney U, Kruskal-Wallis, Wilcoxon & t-Test", t[3]),
        ("Multiple Regression & Logistic Regression", "OLS, Odds Ratios, Dummy Variables & Interaction", t[3]),
        ("Factor Analysis & PCA", "KMO, Bartlett's Test, Eigenvalues & Varimax Rotation", t[3]),
        ("Cluster Analysis & Discriminant Analysis", "Hierarchical, K-Means, Dendrograms & Wilks' Lambda", t[3]),
        ("Structural Equation Modeling (SEM) & Mediation", "CFA, Path Analysis, Sobel & Moderating Effects", t[3]),
        ("ANOVA, MANOVA & ANCOVA", "Covariate Control & Multiple Dependent Variables", t[3]),
        ("Research Report Structure & APA Citations", "Executive Summary, Literature Review & Limitations", t[4]),
        ("Research Ethics, IRB & Informed Consent", "Anonymity, Deception Debriefing & Data Integrity", t[4]),
        ("Plagiarism, Fabrication & p-Hacking", "HARKing, Publication Bias & Reproducibility", t[4]),
        ("Mixed-Methods & Case Study Research", "Triangulation, Yin's Case Design & Saturation", t[0]),
        ("MBA Thesis & Consulting Research Capstone", "End-to-End Methodology Selection Case", t[4]),
    ]

    concepts = [
        (t[0], "What distinguishes 'Causal (Experimental)' research from 'Descriptive' research?",
         "Causal research manipulates independent variable(s) under controlled/randomized conditions to prove cause-and-effect, whereas descriptive research observes 'what is' without manipulation",
         ["Causal research never uses control groups", "Descriptive research proves causality", "Exploratory research uses large random samples"],
         "Random assignment isolates confounding variables."),
        (t[0], "In Experimental Design, what is the 'History' threat to Internal Validity?",
         "External events occurring during the experiment (e.g., a competitor price crash or COVID lockdown) that affect the dependent variable independently of the treatment",
         ["Subjects growing older", "Participants dropping out (Mortality)", "Retesting practice effect"],
         "Control groups measured at the same time control for History."),
        (t[0], "When should a researcher use a 'Longitudinal (Panel)' design over a 'Cross-Sectional' design?",
         "To track within-subject changes, cohort evolution, and lagged causal effects over time rather than a single snapshot",
         ["When budget allows only 1 day", "When tracking zero change", "To avoid attrition bias"],
         "Cross-sectional captures a single point in time."),
        (t[1], "Contrast 'Stratified Random Sampling' with 'Cluster Sampling':",
         "Stratified samples from EVERY homogeneous stratum (maximizing precision); Cluster randomly selects whole heterogeneous groups/areas (minimizing travel/frame cost)",
         ["Cluster samples every stratum", "Stratified is non-probability", "Cluster always has lower sampling error"],
         "Stratified: homogeneous within, heterogeneous between; Cluster: heterogeneous within, homogeneous between."),
        (t[1], "Which non-probability sampling method is best for reaching hidden or hard-to-reach populations (e.g., whistleblowers, angel syndicates)?",
         "Snowball (Referral) Sampling",
         ["Systematic Sampling", "Simple Random Sampling", "Cluster Sampling"],
         "Initial respondents refer peers from their network."),
        (t[1], "In Qualitative Focus Groups, what is the optimal group size and moderation principle?",
         "6-10 participants led by a neutral trained moderator using open-ended probing to uncover attitudes without leading bias",
         ["50 participants voting yes/no", "2 people reading a script", "CEO interrogating employees"],
         "Stop conducting groups once 'Theoretical Saturation' (no new themes) is reached."),
        (t[2], "In Stevens' NOIR Scale Hierarchy, why is the Ratio scale uniquely capable of statements like 'Brand A costs twice as much as Brand B'?",
         "It possesses an absolute, non-arbitrary true zero point (in addition to order and equal intervals)",
         ["Because Interval scales have a true zero", "Because Nominal scales can be multiplied", "Because Ordinal scales have equal intervals"],
         "Celsius temperature is Interval (0 C is arbitrary); Kelvin/Sales/Weight are Ratio."),
        (t[2], "What does 'Cronbach's Alpha' (>= 0.70 benchmark) measure?",
         "Internal consistency reliability—how closely a set of Likert scale items hang together as a single construct",
         ["External validity", "Sample size adequacy", "Multicollinearity"],
         "Does NOT by itself prove unidimensionality or validity."),
        (t[2], "How do 'Convergent Validity' and 'Discriminant Validity' work in construct validation?",
         "Convergent: items measuring the same construct correlate strongly (AVE >= 0.50); Discriminant: distinct constructs do NOT correlate too highly (Fornell-Larcker / HTMT)",
         ["Both mean low reliability", "Discriminant means racial bias", "Convergent means all variables are identical"],
         "Checked via Confirmatory Factor Analysis (CFA)."),
        (t[2], "What is 'Social Desirability Bias' in survey questionnaires?",
         "Respondents over-reporting virtuous behaviors (recycling, ethics) and under-reporting sensitive habits (smoking, tax evasion) to look favorable",
         ["Skip-logic error", "Random sampling variance", "Printer ink smudge"],
         "Mitigated via anonymous self-administered surveys and indirect questioning."),
        (t[3], "Which non-parametric test is the direct analog of the Independent-Samples t-Test when data are ordinal or severely skewed?",
         "Mann-Whitney U Test (Wilcoxon Rank-Sum)",
         ["One-Way ANOVA", "Kruskal-Wallis (analog of >2 group ANOVA)", "Pearson r"],
         "Wilcoxon Signed-Rank is the non-parametric analog of the Paired t-Test."),
        (t[3], "In Exploratory Factor Analysis (EFA), what do KMO (> 0.60) and Bartlett's Test of Sphericity (p < 0.05) verify?",
         "Sample adequacy and sufficient inter-item correlations to justify factoring the correlation matrix",
         ["Normality of residuals", "Zero correlation among items", "Cluster count"],
         "Kaiser criterion retains factors with Eigenvalue > 1.0."),
        (t[3], "What is the purpose of 'Varimax Rotation' in Factor Analysis?",
         "Orthogonal rotation maximizing variance of squared loadings so each variable loads cleanly on one factor, aiding interpretation while keeping factors uncorrelated",
         ["Forcing all variables onto 1 factor", "Rotating scatterplots 180 degrees", "Deleting outliers"],
         "Oblimin/Promax allow correlated factors."),
        (t[3], "Contrast 'K-Means Clustering' with 'Hierarchical Clustering':",
         "K-Means requires pre-specifying k centroids and scales to large datasets; Hierarchical builds a tree (Dendrogram) without pre-specifying k",
         ["K-Means builds dendrograms", "Hierarchical requires k upfront", "Both are supervised classification"],
         "Clustering is unsupervised; Discriminant/Logistic are supervised."),
        (t[3], "How does a 'Mediator' variable differ from a 'Moderator' variable?",
         "A Mediator (X -> M -> Y) explains HOW/WHY X affects Y (causal mechanism); a Moderator (Z) alters the STRENGTH or DIRECTION of X -> Y",
         ["They are identical", "A Moderator is always the dependent variable", "A Mediator never correlates with X"],
         "Moderation is tested via an interaction term (X * Z)."),
        (t[3], "In MANOVA vs multiple ANOVAs, why use MANOVA?",
         "Tests multiple correlated dependent variables simultaneously, controlling Type I error and capturing joint multivariate differences",
         ["When there is 1 categorical DV", "When there are zero IVs", "To replace regression"],
         "Evaluated via Wilks' Lambda or Pillai's Trace."),
        (t[4], "What is 'p-Hacking' (Data Dredging)?",
         "Repeatedly running statistical tests, dropping outliers, or adding covariates post-hoc until a non-significant result drops below p < 0.05",
         ["Pre-registering hypotheses", "Using Bonferroni correction", "Reporting null findings honestly"],
         "Severely damages scientific reproducibility."),
        (t[4], "What is 'HARKing' in academic research ethics?",
         "Hypothesizing After the Results are Known—presenting exploratory post-hoc findings as if they were a priori confirmatory hypotheses",
         ["Honest replication", "Double-blind peer review", "Blind randomization"],
         "Pre-registration prevents HARKing."),
        (t[4], "In Human-Subjects Research Ethics, what does 'Informed Consent' require?",
         "Participants understand the study's purpose, procedures, risks, confidentiality, and voluntary right to withdraw without penalty before agreeing",
         ["Secretly recording employees without notice", "Forcing students to participate for grades", "Publishing real names publicly"],
         "Reviewed by an Institutional Review Board (IRB)."),
        (t[4], "What is 'Triangulation' in Mixed-Methods research?",
         "Combining multiple data sources, methods (qualitative + quantitative), or investigators to cross-validate findings and offset single-method bias",
         ["Using 3 identical surveys", "Deleting 1/3 of data", "Sampling 3 cities only"],
         "Enhances credibility and depth."),
    ]

    num_items = []
    for i in range(20):
        # Cochran's sample size n = Z^2 * p * (1-p) / e^2 -> Z=1.96 (use Z=2 for clean? No, use 1.96 or state Z=2 for 95.4% or exact 1.96^2*0.25/0.05^2 = 384.16 -> 385!)
        # Let's vary e = 0.05, 0.04, 0.02, 0.10 and p = 0.5, 0.2, 0.3, 0.4 with Z=2.0 stated explicitly for exact clean arithmetic
        p_vals = [0.5, 0.2, 0.3, 0.4]
        e_vals = [0.05, 0.04, 0.02, 0.10, 0.025]
        p = p_vals[i % 4]
        e = e_vals[i // 4]
        n_req = round((2.0 ** 2) * p * (1.0 - p) / (e ** 2))
        num_items.append((t[1], f"Using Cochran's sample size formula n = Z^2 * p(1-p) / e^2 with Z = 2.0, estimated proportion p = {p:.1f}, and margin of error e = {e}, calculate the required sample size n.", float(n_req), f"n = 4 x {p:.1f} x {1-p:.1f} / ({e}^2) = {n_req}.", 1.0, "respondents"))
    for i in range(20):
        # Chi-square df = (r-1)*(c-1)
        r = 3 + (i % 4)
        c = 3 + (i // 4)
        df = (r - 1) * (c - 1)
        num_items.append((t[3], f"A market researcher builds a contingency table with {r} rows (age brackets) and {c} columns (brand choices) for a Chi-Square Test of Independence. How many degrees of freedom (df) does the test have?", float(df), f"df = ({r} - 1) x ({c} - 1) = {df}.", 0.0, "df"))
    for i in range(20):
        # ANOVA df_between = k-1, df_within = N-k
        k = 3 + (i % 4)
        n_per = 10 + (i // 4) * 5
        n_tot = k * n_per
        df_w = n_tot - k
        num_items.append((t[3], f"In a One-Way ANOVA comparing {k} advertising treatments with {n_per} subjects per group (total N = {n_tot}), what is the Within-Groups (Error) degrees of freedom?", float(df_w), f"df_within = N - k = {n_tot} - {k} = {df_w}.", 0.0, "df"))
    for i in range(20):
        # Logistic regression odds from probability p -> Odds = p/(1-p)
        p_vals = [0.20, 0.25, 0.50, 0.75, 0.80]
        p = p_vals[i % 5]
        # vary wording/case id cleanly? Better: vary p_vals across 20 clean fractions: 0.1, 0.2, 0.25, 0.4, 0.5, 0.6, 0.75, 0.8, ...
        # Or mix 10 Odds + 10 Bonferroni alpha = alpha_fam / m
        if i < 10:
            p_list = [0.10, 0.20, 0.25, 0.40, 0.50, 0.60, 0.75, 0.80, 0.90, 0.30]
            pv = p_list[i]
            odds = round(pv / (1.0 - pv), 4)
            num_items.append((t[3], f"A logistic regression model predicts a customer's churn probability as p = {pv:.2f}. Compute the Odds of churn [p / (1 - p)] (to 2 decimal places).", round(odds, 2), f"Odds = {pv:.2f} / {1-pv:.2f} = {odds:.2f}.", 0.02, "odds"))
        else:
            m = (i - 9) * 2   # 2, 4, 6, ... 20 comparisons
            bonf = round(0.05 / m, 4)
            num_items.append((t[3], f"To control family-wise Type I error at 0.05 across {m} simultaneous pairwise t-tests, what is the Bonferroni-adjusted per-test alpha threshold (to 4 decimal places)?", bonf, f"Bonferroni alpha = 0.05 / {m} = {bonf:.4f}.", 0.0002, "alpha"))

    multi_items = [
        (t[2], "Which properties apply to an Interval scale (e.g., Celsius or Likert-averaged index) but NOT to an Ordinal scale?",
         ["Equal intervals between consecutive units", "Valid arithmetic mean and standard deviation", "Valid Pearson correlation"],
         ["True absolute zero enabling ratio multiples"], "True zero belongs uniquely to Ratio scales."),
        (t[3], "Which are UNSUPERVISED multivariate techniques (no labeled Y target variable)?",
         ["Exploratory Factor Analysis / PCA", "Hierarchical Clustering", "K-Means Clustering"],
         ["Binary Logistic Regression"], "Logistic regression predicts a labeled binary Y."),
        (t[1], "Which are PROBABILITY sampling techniques where every population element has a known non-zero selection probability?",
         ["Simple Random Sampling", "Stratified Random Sampling", "Cluster & Systematic Sampling"],
         ["Convenience and Snowball Sampling"], "Convenience/snowball are non-probability designs."),
        (t[4], "Which practices constitute serious Research Misconduct?",
         ["Data fabrication or falsification", "Plagiarism of text/ideas without attribution", "Selective p-hacking and HARKing"],
         ["Publishing non-significant null findings transparently"], "Reporting null results honestly fights publication bias."),
    ]

    def scen(i):
        top = t[i % 5]
        v = i // 5
        if top == t[0]:
            designs = [
                ("Exploring why Gen-Z employees quit within 6 months via open interviews", "Exploratory Research Design"),
                ("Measuring current market share % across 5 regions via a large survey", "Descriptive Cross-Sectional Design"),
                ("Randomly assigning stores to 10% discount vs control to prove sales lift", "Causal Experimental Design"),
                ("Tracking the exact same 1,000 households' spending quarterly for 5 years", "Longitudinal Panel Design"),
            ]
            qs, ans = designs[v % 4]
            others = [a for _, a in designs if a != ans]
            return (top, f"Research Design Case #{v+1}: {qs}. Which design fits?", ans, others, f"Matches {ans}.")
        elif top == t[1]:
            return (top, f"Sampling Design #{v+1}: A bank wants precise estimates for Urban, Semi-Urban, and Rural branches (3 distinct strata with different variance). Which sampling method minimizes sampling error?", "Stratified Random Sampling (proportional or Neyman allocation)", ["Convenience Sampling", "Snowball Sampling", "Single-branch Cluster Sampling"], "Stratification guarantees representation and lowers variance.")
        elif top == t[2]:
            alpha_c = round(0.52 + (v % 6) * 0.06, 2)  # 0.52..0.82
            verdict = "Acceptable internal consistency (>= 0.70)" if alpha_c >= 0.70 else "Below 0.70 benchmark — revise or drop weak scale items"
            return (top, f"Reliability Check #{v+1}: A 5-item Customer Trust scale yields Cronbach's Alpha = {alpha_c:.2f}. How should the researcher interpret this?", verdict, ["Scale has 100% predictive validity", "Discard entire study permanently", "Use Median only"], f"Standard Nunnally threshold is >= 0.70.")
        elif top == t[3]:
            tests = [
                ("2 independent groups, metric normal DV", "Independent-Samples t-Test"),
                ("4 independent groups, metric normal DV", "One-Way ANOVA"),
                ("2 categorical variables (Gender x Brand)", "Chi-Square Test of Independence"),
                ("Binary purchase (Yes/No) predicted by Price & Age", "Binary Logistic Regression"),
            ]
            qs, ans = tests[v % 4]
            others = [a for _, a in tests if a != ans]
            return (top, f"Statistical Selection #{v+1}: Researcher has {qs}. Which test/model is appropriate?", ans, others, f"{ans} matches the variable measurement levels.")
        else:
            return (top, f"Ethics Audit #{v+1}: A doctoral scholar collects 400 surveys, finds p = 0.09, drops 35 'inconvenient' respondents post-hoc until p = 0.04, and hides the dropped rows in the thesis. What violation is this?", "p-Hacking / Data Falsification", ["Valid Bonferroni adjustment", "Ethical blinding", "Stratified sampling"], "Selectively deleting data to manufacture significance is misconduct.")

    return _pack("MBA-RM", "research_methodology", specs, concepts, num_items, multi_items, scen)


def get_core_mba_2_sets():
    return (
        _financial_management_sets()
        + _operations_management_sets()
        + _strategic_management_sets()
        + _business_law_ethics_sets()
        + _research_methodology_sets()
    )
