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
# 16. International Business, Trade & Forex (global_trade_forex)
# ---------------------------------------------------------------------------
def _global_trade_forex_sets():
    t = [
        "international_trade_theories",
        "exchange_rate_determination_and_forex_markets",
        "balance_of_payments",
        "foreign_trade_policy_and_export_finance",
        "incoterms_and_letters_of_credit",
        "wto_and_regional_trade_agreements",
    ]
    specs = [
        ("Comparative Advantage, H-O & New Trade Theory", "Ricardo, Stolper-Samuelson, Krugman & Porter Diamond", t[0]),
        ("MNC Entry, OLI Paradigm & Global Integration", "Dunning OLI, I-R Framework & Transfer Pricing", t[0]),
        ("Forex Market Mechanics & Arbitrage", "Bid-Ask Spread, Triangular Arbitrage & Spot/Forward", t[1]),
        ("Parity Conditions: PPP, IRP & IFE", "Covered/Uncovered IRP, International Fisher & Carry Trade", t[1]),
        ("FX Derivatives: Swaps, Options & Exposure", "Currency Swaps, Money Market Hedge & Economic Exposure", t[1]),
        ("Balance of Payments & Capital Flows", "Current/Financial Accounts, NIIP & Marshall-Lerner", t[2]),
        ("Sovereign Currency Crises & Impossible Trinity", "Mundell-Fleming Trilemma, Speculative Attacks & IMF", t[2]),
        ("India's Foreign Trade Policy & Export Finance", "IEC, EPC/PCFC, ECGC, RoDTEP & Advance Auth", t[3]),
        ("Structured Trade Finance & Forfaiting", "Factoring, Buyer's Credit, EXIM Bank & FEMA", t[3]),
        ("Incoterms 2020 Risk & Cost Transfer", "EXW to DDP, FCA vs FOB & CIP Clause A", t[4]),
        ("Letters of Credit (UCP 600) & Shipping Docs", "Irrevocable Confirmed L/C, Discrepancies & B/L", t[4]),
        ("WTO Agreements: GATT, GATS, TRIPS & DSB", "MFN, National Treatment & Anti-Dumping/CVD", t[5]),
        ("Regional Trade Blocs & Rules of Origin", "FTA, Customs Union, CEPA, USMCA & RCEP", t[5]),
        ("Trade Creation vs Diversion & CBAM", "Viner's Welfare Model & Carbon Border Adjustments", t[5]),
        ("Global Supply Chain Geopolitics", "Friend-Shoring, Sanctions & PLI Schemes", t[0]),
        ("Cross-Border M&A & Country Risk Valuation", "Political Risk, MIGA & Sovereign Spread", t[0]),
        ("Digital Trade, Cross-Border Payments & CBDCs", "SWIFT, ISO 20022, UPI Global & Data Localization", t[3]),
        ("Customs Valuation, HS Codes & Bonded Zones", "GATT Valuation Rules, SEZs & MOOWR", t[3]),
        ("Global Tax Governance: OECD Pillar Two", "15% Global Minimum Tax & BEPS", t[5]),
        ("Global CFO & Trade Strategist Capstone", "FX Hedging, L/C & Tariff Optimization Case", t[1]),
    ]

    concepts = [
        (t[0], "What does 'Triangular Arbitrage' in FX markets exploit?",
         "Mispricing between three currencies where cross-exchange rates diverge from the product/quotient of two direct rates (e.g., USD/INR, EUR/USD, EUR/INR)",
         ["Interest rate differentials without FX", "Customs tariff loopholes", "Stock dividend dates"],
         "Algorithmic FX desks close triangular discrepancies in milliseconds."),
        (t[1], "What does the 'International Fisher Effect' (IFE) predict?",
         "The currency of the country with the HIGHER nominal interest rate is expected to DEPRECIATE by approximately the interest differential (as higher nominal rates reflect higher expected inflation)",
         ["High-interest currencies appreciate forever", "Spot rates stay frozen", "Real interest rates differ wildly without bound"],
         "Explains why Carry Trades (borrowing JPY, investing INR/MXN) earn yield until sudden crash risk."),
        (t[1], "How does a 'Money Market Hedge' hedge a foreign-currency receivable (say EUR 1M due in 90 days)?",
         "Borrow the PV of EUR 1M in Euros today, convert spot to home currency (INR) now, invest INR at home rate, and use the customer's EUR 1M payment at Day 90 to pay off the Euro loan",
         ["Buy EUR forward only", "Wait unhedged for 90 days", "Cancel the export order"],
         "Yields identical payoff to a forward contract when Covered Interest Parity holds."),
        (t[1], "In a 'Cross-Currency Interest Rate Swap', what do the two counterparties exchange?",
         "Principal (at inception and maturity) AND periodic interest payments in TWO different currencies (e.g., Indian firm swaps USD floating loan into fixed INR liability)",
         ["Only equity shares", "Physical commodities", "Zero principal"],
         "Matches debt service currency to operating revenue currency."),
        (t[2], "What does the 'Marshall-Lerner Condition' state for a currency depreciation to improve the Trade Balance?",
         "The sum of price elasticities of export demand and import demand must exceed unity (|Ed_x| + |Ed_m| > 1)",
         ["Elasticities must equal zero", "Interest rates must be negative", "Tariffs must exceed 100%"],
         "In the short run, elasticities < 1 create the J-Curve dip."),
        (t[2], "What is a country's 'Net International Investment Position' (NIIP)?",
         "Stock balance of a nation's external financial assets (FDI/reserves owned abroad) minus external financial liabilities (foreign-owned assets inside the country)",
         ["Annual merchandise trade balance", "Central bank gold only", "Annual fiscal deficit"],
         "Persistent current account deficits worsen NIIP."),
        (t[3], "Under RBI/FEMA External Commercial Borrowings (ECB) rules, why are 'All-in-Cost Ceilings' and 'Minimum Average Maturity Periods' enforced?",
         "To prevent excessive short-term hot-money external corporate debt and exorbitant borrowing costs that could destabilize India's BoP",
         ["To ban all foreign loans", "To subsidize luxury imports", "To fix equity stock prices"],
         "Protects external sector stability."),
        (t[3], "What is India's 'MOOWR' (Manufacture and Other Operations in Warehouse Regulations) scheme?",
         "Allows duty-deferred import of capital goods and inputs into a customs-bonded warehouse for manufacturing; if finished goods are exported, import duty is waived completely",
         ["A 50% export tax", "An agricultural subsidy", "A marine insurance act"],
         "Major cash-flow booster for export manufacturers."),
        (t[4], "Under UCP 600, what is a 'Discrepant Presentation' under a Letter of Credit, and how many banking days does the issuing bank have to examine documents?",
         "Any mismatch between submitted documents and L/C terms (allowing refusal unless buyer waives); bank has a maximum of 5 banking days following presentation",
         ["30 days; buyer must pay even if B/L is missing", "Zero days", "Only 1 hour"],
         "Strict compliance protects banks but requires meticulous export documentation."),
        (t[4], "Under Incoterms 2020, why should containerized ocean exports use 'FCA / CPT / CIP' instead of 'FOB / CFR / CIF'?",
         "Containers are handed over at inland/port CY terminals BEFORE vessel loading, whereas FOB/CFR/CIF transfer risk only once physically 'on board the vessel'",
         ["FOB is illegal for containers", "CIF covers air cargo too", "FCA eliminates export clearance"],
         "ICC 2020 explicitly advises FCA/CIP for containerized cargo."),
        (t[5], "What is 'CBAM' (Carbon Border Adjustment Mechanism) introduced by the EU?",
         "A carbon tariff on carbon-intensive imports (steel, cement, aluminum, fertilizers) equalizing the carbon price paid by EU domestic producers under EU ETS",
         ["A free trade subsidy", "A currency peg", "A banking liquidity ratio"],
         "Pushes Indian/global exporters toward green steel and renewable power."),
        (t[5], "What is the OECD 'Pillar Two' Global Minimum Tax agreement?",
         "Establishes a 15% global minimum effective corporate tax rate for large MNEs (revenue >= EUR 750M) to curb profit-shifting to zero-tax havens",
         ["A 0% tax on tech firms", "A global 15% VAT on consumers", "A WTO customs tariff"],
         "Curbs base erosion and profit shifting (BEPS)."),
        (t[0], "What is 'Trade Deflection' in a Free Trade Area without Rules of Origin?",
         "Non-member exporters route goods through the FTA member with the LOWEST external tariff and re-ship duty-free inside the bloc",
         ["Ships turning back due to storms", "Tariff reduction", "Export subsidies"],
         "Rules of Origin (local value content) prevent trade deflection."),
        (t[1], "Why does 'Carry Trade' violate Uncovered Interest Rate Parity (UIP) in the short run?",
         "High-yielding currencies often do NOT depreciate fast enough—and sometimes appreciate on capital inflows—creating positive excess returns until sudden 'crash risk' unwinding",
         ["Because interest rates are zero everywhere", "Because forwards equal spot", "Because capital controls forbid FX"],
         "Known as the Forward Premium Puzzle."),
        (t[3], "What is 'PCFC' (Pre-Shipment Credit in Foreign Currency) for Indian exporters?",
         "Working capital financing availed in USD/EUR/GBP at international SOFR-linked rates rather than higher domestic INR rates, providing a natural FX hedge against export proceeds",
         ["Long-term INR housing loan", "Customs penalty", "Equity IPO fund"],
         "Lowers interest cost for exporters with USD receivables."),
    ]

    num_items = []
    for i in range(20):
        # Covered Interest Parity Exact 1-year Forward: F = S * (1 + r_dom)/(1 + r_for)
        s = 80.0 + (i % 5)
        r_dom = 0.08 + (i // 5) * 0.01  # 8%..11%
        r_for = 0.04
        fwd = round(s * (1.0 + r_dom) / (1.0 + r_for), 2)
        num_items.append((t[1], f"Using exact Covered Interest Rate Parity, Spot USD/INR = {s:.2f}, 1-year INR risk-free rate = {int(r_dom*100)}%, and 1-year USD risk-free rate = 4%. Calculate the arbitrage-free 1-year Forward USD/INR rate (to 2 decimal places).", fwd, f"F = {s:.2f} x (1 + {r_dom:.2f}) / 1.04 = {fwd:.2f}.", 0.03, "INR/USD"))
    for i in range(20):
        # FX Bid-Ask Spread % = (Ask - Bid)/Ask * 100
        bid = 83.00 + (i // 4) * 0.50
        ask = bid + 0.10 + (i % 4) * 0.05
        spread_pct = round(((ask - bid) / ask) * 100.0, 3)
        num_items.append((t[1], f"A dealer quotes Spot USD/INR at Bid = {bid:.2f} and Ask = {ask:.2f}. Compute the percentage Bid-Ask spread [(Ask - Bid)/Ask x 100] (to 3 decimal places).", spread_pct, f"Spread = ({ask:.2f} - {bid:.2f}) / {ask:.2f} x 100 = {spread_pct:.3f}%.", 0.005, "%"))
    for i in range(20):
        # Effective Rate of Protection (ERP) = (t_f - a*t_i) / (1 - a)
        t_f = 0.20 + (i // 5) * 0.05   # final good tariff 20%..35%
        t_i = 0.10                      # input tariff 10%
        a = 0.50 + (i % 5) * 0.05       # imported input share 0.50..0.70
        erp = round(((t_f - a * t_i) / (1.0 - a)) * 100.0, 2)
        num_items.append((t[3], f"A country imposes a {int(t_f*100)}% nominal tariff on imported cars and a 10% tariff on imported auto parts. Imported parts make up {int(a*100)}% of a car's free-trade value. Compute the Effective Rate of Protection (ERP) for domestic car assemblers in % (to 2 decimal places).", erp, f"ERP = ({t_f:.2f} - {a:.2f}x0.10) / (1 - {a:.2f}) = {erp:.2f}%.", 0.1, "%"))
    for i in range(20):
        # Exporter INR realization with forward hedge
        usd_amt = 100000 + i * 25000
        fwd_rate = 84.50
        inr_lakh = round((usd_amt * fwd_rate) / 100000.0, 2)
        num_items.append((t[1], f"An IT exporter expects USD {usd_amt:,} in 6 months and locks a 6-month forward sell rate at Rs {fwd_rate:.2f}/USD. Calculate the guaranteed INR realization in Rs lakh (to 2 decimal places).", inr_lakh, f"{usd_amt:,} x {fwd_rate:.2f} / 100,000 = Rs {inr_lakh:.2f} lakh.", 0.05, "Rs lakh"))

    multi_items = [
        (t[1], "Which parity conditions link Spot FX, Forward FX, Inflation, and Interest Rates in international finance?",
         ["Purchasing Power Parity (PPP)", "Covered & Uncovered Interest Rate Parity (IRP)", "International Fisher Effect (IFE)"],
         ["Modigliani-Miller Dividend Irrelevance"], "PPP, IRP, and IFE form the core international parity web."),
        (t[4], "Which Incoterms 2020 rules transfer RISK at the origin port/handover while the SELLER still pays main carriage to destination?",
         ["CFR & CIF (risk on board at origin; seller pays ocean freight)", "CPT & CIP (risk at first carrier; seller pays carriage)", "All four C-group rules"],
         ["DDP (risk transfers at destination)"], "C-rules have split risk and cost points."),
        (t[2], "Under the Impossible Trinity (Mundell-Fleming Trilemma), a central bank can pick AT MOST two of which three policy goals?",
         ["Fixed exchange rate", "Free cross-border capital mobility", "Independent domestic monetary policy"],
         ["Balanced fiscal budget"], "Choosing free capital + independent monetary policy requires a floating rate."),
        (t[5], "Which trade remedies are authorized by the WTO against unfair or surging imports?",
         ["Anti-Dumping Duty (against below-normal-value pricing)", "Countervailing Duty (against foreign state subsidies)", "Safeguard Duty (temporary relief against sudden import surges)"],
         ["Arbitrary permanent embargo against one member's allies"], "Must follow WTO investigation procedures."),
    ]

    def scen(i):
        top = t[i % 6]
        v = i // 6
        if top == t[0]:
            return (top, f"Global Entry #{v+1}: A German pharma firm wants to monetize a patented molecule in Brazil without building a local factory or risking quality leaks? Best if O+L+I favors control, else if L favors Brazil and I is low:", "License to a vetted top Brazilian pharma partner with strict quality audits", ["Spot barter", "Shut down R&D", "Give patent away free"], "When O and L exist without strong I advantage, licensing fits.")
        elif top == t[1]:
            return (top, f"FX Hedging #{v+1}: An Indian importer must pay EUR 500,000 in 90 days. They want protection if EUR rises above Rs 92, YET want to benefit if EUR drops to Rs 86. Which instrument fits?", "Buy a EUR Call Option (strike Rs 92)", ["Lock a Forward Contract at Rs 92", "Stay completely unhedged", "Sell a EUR Call"], "Options cap downside while preserving favorable upside.")
        elif top == t[2]:
            return (top, f"Macro Crisis #{v+1}: A country defends a rigid USD peg while running high fiscal deficits and open capital accounts. Speculators short the currency, draining FX reserves. Which Trilemma failure occurred?", "Attempting Fixed FX + Free Capital + Independent/Loose Monetary Policy simultaneously", ["Using floating FX", "Running trade surplus", "Zero debt"], "Classic speculative currency crisis trigger.")
        elif top == t[3]:
            return (top, f"Export Finance #{v+1}: An Indian engineering exporter ships turbines to a buyer in a politically unstable nation on 180-day credit without an L/C. How can they transfer buyer/country default risk?", "ECGC Buyer Exposure / Export Credit Insurance or Without-Recourse Forfaiting", ["Cash on Delivery via post", "Packing list only", "Ignoring credit risk"], "ECGC and forfaiting eliminate non-payment risk.")
        elif top == t[4]:
            return (top, f"L/C Discrepancy #{v+1}: An L/C specifies shipment by '15 Oct' and 'Clean On-Board B/L'. Exporter ships on '18 Oct' and submits a claused B/L noting '2 torn cartons'. Bank action under UCP 600?", "Reject documents for late shipment and foul B/L unless buyer formally waives discrepancies", ["Pay immediately ignoring dates", "Inspect cartons at port", "Amend L/C unilaterally"], "Strict document compliance governs UCP 600.")
        else:
            return (top, f"FTA Rules #{v+1}: A Chinese solar manufacturer ships panels through Vietnam (adding only 5% packaging) to claim 0% ASEAN-India FTA tariff. Which FTA rule stops this?", "Rules of Origin (minimum Regional Value Content / Change in Tariff Heading)", ["MFN clause", "National Treatment", "GATS Mode 3"], "Insufficient substantial transformation fails CoO criteria.")

    return _pack("MBA-GTF", "global_trade_forex", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 17. IT Management & Information Systems (it_systems_management)
# ---------------------------------------------------------------------------
def _it_systems_management_sets():
    t = [
        "mis_erp_and_crm",
        "database_design_and_sql",
        "systems_analysis_and_design",
        "it_governance_and_cybersecurity",
        "digital_transformation_and_cloud",
        "it_project_management",
    ]
    specs = [
        ("Enterprise Systems: ERP, CRM & SCM Integration", "SAP/Oracle Modules, Single Source of Truth & Customization Risk", t[0]),
        ("MIS, DSS, BI & Knowledge Management", "TPS vs MIS vs ESS & Executive Decision Support", t[0]),
        ("Relational Databases, ER Modeling & Normalization", "1NF, 2NF, 3NF, BCNF & Foreign Key Integrity", t[1]),
        ("SQL, OLTP vs OLAP & Data Warehousing", "ACID Properties, Star Schema, ETL/ELT & Data Lakes", t[1]),
        ("SDLC Models: Waterfall, Iterative & DevOps", "CI/CD, Microservices, APIs & Technical Debt", t[2]),
        ("Systems Analysis: DFD, UML & Requirements", "Use Cases, Sequence Diagrams & Feasibility (TELOS)", t[2]),
        ("IT Governance: COBIT & ITIL v4", "Change Mgmt, Incident vs Problem, SLA & RACI", t[3]),
        ("Cybersecurity, Zero Trust & IAM", "CIA Triad, MFA, RBAC, Ransomware & SOC", t[3]),
        ("Risk, BCM & Disaster Recovery", "RTO, RPO, Hot/Warm/Cold Sites & ISO 27001", t[3]),
        ("Cloud Computing: IaaS, PaaS, SaaS & FinOps", "Shared Responsibility Model, Multi-Cloud & Serverless", t[4]),
        ("Digital Transformation & Platform Architecture", "API Economy, Legacy Modernization & AI Adoption", t[4]),
        ("Agile, Scrum & Scaled Agile (SAFe)", "Sprints, Velocity, Story Points & Product Backlog", t[5]),
        ("IT Project Risk, Estimation & Procurement", "COCOMO, Function Points, T&M vs Fixed-Price & Vendor Lock-in", t[5]),
        ("Data Privacy & Compliance (GDPR / DPDP Act)", "Encryption at Rest/Transit, Consent & Breach Notice", t[3]),
        ("Enterprise Architecture (TOGAF)", "Business, Data, Application & Technology Layers", t[2]),
        ("Blockchain & Distributed Ledgers in Enterprise", "Permissioned Ledgers, Smart Contracts & Provenance", t[4]),
        ("Software Quality, Testing & Release Mgmt", "Unit, Integration, UAT, Canary & Blue-Green Deploy", t[2]),
        ("IT Portfolio Management & Business Value", "Build vs Buy, SaaS TCO & Shadow IT Governance", t[0]),
        ("Observability, SRE & Error Budgets", "SLI, SLO, SLA & MTTR", t[3]),
        ("CIO Strategic IT Management Capstone", "Cloud Migration, ERP Rollout & Cyber Crisis Case", t[4]),
    ]

    concepts = [
        (t[0], "Why do large ERP implementations (e.g., SAP S/4HANA) fail more often from organizational/process issues than software bugs?",
         "Heavy custom code modifications ('Z-programs') instead of adopting standard best-practice processes, plus weak change management and dirty master data",
         ["Because ERPs lack databases", "Because servers have too much RAM", "Because Excel replaces ERP"],
         "'Clean Core' discipline avoids expensive upgrade technical debt."),
        (t[0], "In Enterprise Systems, contrast 'TPS' (Transaction Processing System) with 'ESS' (Executive Support System):",
         "TPS captures high-volume daily operational transactions (POS, payroll); ESS aggregates internal/external KPIs for senior executives' strategic decisions",
         ["ESS processes individual barcodes", "TPS makes 5-year M&A strategy", "They are identical"],
         "MIS and DSS sit in the middle management layer."),
        (t[1], "What does 'Third Normal Form' (3NF) eliminate in relational database design?",
         "Transitive dependencies (non-key attributes depending on other non-key attributes rather than directly on the primary key), preventing update/insert/delete anomalies",
         ["All primary keys", "All foreign keys", "All SQL joins"],
         "Memory aid: 'The key, the whole key, and nothing but the key.'"),
        (t[1], "Contrast 'OLTP' (Online Transaction Processing) vs 'OLAP' (Online Analytical Processing):",
         "OLTP handles fast, concurrent ACID row-level CRUD transactions (normalized 3NF); OLAP runs complex multi-dimensional read aggregations (denormalized Star Schema)",
         ["OLAP handles ATM withdrawals", "OLTP runs 10-year historical BI scans", "OLTP bans indexes"],
         "Separating OLTP and OLAP prevents BI queries from slowing checkout."),
        (t[1], "What do the 'ACID' properties guarantee in relational database transactions?",
         "Atomicity (all-or-nothing), Consistency (valid state), Isolation (concurrent safety), and Durability (persisted after commit)",
         ["Analytics, Cloud, Internet, Data", "Availability, Cost, Speed, Design", "Only fast reads"],
         "Essential for banking and inventory ledgers."),
        (t[2], "In Systems Feasibility Analysis, what does 'TELOS' stand for?",
         "Technical, Economic, Legal, Operational, and Schedule feasibility",
         ["Testing, Execution, Launch, Ops, Support", "Tax, Equity, Loan, Output, Sales", "Time, Energy, Labour, Cost, Scope"],
         "Screens out non-viable IT projects before heavy coding."),
        (t[2], "What is 'Technical Debt' in software engineering management?",
         "The implied future rework/maintenance cost incurred by choosing an expedient quick-and-dirty solution now instead of a clean, maintainable design",
         ["Loans owed to Dell/AWS", "Unpaid developer salaries", "Cloud GPU rent"],
         "Accumulated tech debt slows down future feature velocity."),
        (t[3], "In ITIL v4 Service Management, how does an 'Incident' differ from a 'Problem'?",
         "An Incident is an unplanned service interruption needing rapid restoration (workaround); a Problem is the underlying ROOT CAUSE of one or more recurring incidents",
         ["Problems are solved before incidents exist", "Incidents are always hardware; problems are HR", "They are identical"],
         "Problem Management eliminates repeat incidents permanently."),
        (t[3], "In Disaster Recovery / Business Continuity, contrast 'RTO' (Recovery Time Objective) and 'RPO' (Recovery Point Objective):",
         "RTO = maximum acceptable downtime after an outage; RPO = maximum acceptable data loss measured backward in time (backup frequency)",
         ["RTO measures data loss; RPO measures downtime", "Both measure server cost", "RPO = 24 hrs means zero data loss"],
         "Mission-critical banking targets near-zero RPO (synchronous replication) and minutes-level RTO."),
        (t[3], "In Cloud Cybersecurity, what is the 'Shared Responsibility Model'?",
         "Cloud provider secures security OF the cloud (physical data centers, hypervisor, host network); customer secures security IN the cloud (IAM, data encryption, OS patches in IaaS, misconfigurations)",
         ["AWS/Azure fixes all customer password leaks automatically", "Customer guards AWS physical buildings", "Provider owns customer data"],
         "Misconfigured S3 buckets/IAM roles are customer-side breaches."),
        (t[3], "What is 'Zero Trust Architecture'?",
         "Security model assuming breach—never trust by default even inside the corporate network; verify explicitly (MFA, device posture, least privilege) per request",
         ["Banning all employees from laptops", "Trusting anyone on office Wi-Fi", "Eliminating passwords and MFA"],
         "Replaces obsolete 'castle-and-moat' perimeter VPN trust."),
        (t[4], "Contrast IaaS, PaaS, and SaaS in cloud computing:",
         "IaaS rents raw virtual compute/storage (AWS EC2); PaaS provides managed runtime/deployment platforms (Heroku/App Engine); SaaS delivers ready-to-use applications (Salesforce/M365)",
         ["SaaS requires managing OS patches", "IaaS is end-user email", "PaaS rents physical office desks"],
         "Higher abstraction reduces ops overhead while trading off low-level control."),
        (t[4], "What is 'FinOps' in cloud IT management?",
         "Collaborative practice bringing Finance, Engineering, and Business together to monitor, allocate, and optimize variable cloud spend (rightsizing, reserved instances, tagging)",
         ["Trading stocks on AWS", "Building banking apps only", "Deleting all backups"],
         "Prevents runaway cloud bill shock."),
        (t[5], "In Scrum, what are the three formal accountabilities (roles)?",
         "Product Owner (maximizes value/owns Backlog), Scrum Master (serves team/removes impediments), and Developers (build usable Increment)",
         ["Project Manager, CEO, QA Lead", "Sponsor, Auditor, Vendor", "DBA, UX, HR"],
         "Sprints are fixed-length timeboxes (typically 1-4 weeks)."),
        (t[5], "In Site Reliability Engineering (SRE), how do SLI, SLO, and SLA relate?",
         "SLI = measured metric (e.g., 99.95% uptime); SLO = internal reliability target (e.g., 99.9%); SLA = external customer contract with financial credits if breached",
         ["SLA is internal only", "SLI is a legal fine", "SLO must be looser than SLA"],
         "SLO should be tighter than SLA to trigger action before contractual penalties."),
    ]

    num_items = []
    for i in range(20):
        # SLA Monthly Downtime: 99.9% vs 99.99% in 43,200 min/month (30 days = 43,200 min)
        # Let's vary availability 99.0% to 99.95% or days
        avails = [99.0, 99.5, 99.8, 99.9, 99.95]
        av = avails[i % 5]
        days = 20 + i
        tot_min = days * 1440
        down_min = round(tot_min * (1.0 - av / 100.0), 2)
        num_items.append((t[3], f"A SaaS SLA guarantees {av}% uptime over a {days}-day billing period ({tot_min:,} minutes). What is the maximum allowed downtime in minutes before SLA breach?", down_min, f"Downtime = {tot_min:,} x (1 - {av/100:.4f}) = {down_min:.2f} minutes.", 0.1, "minutes"))
    for i in range(20):
        # Scrum Velocity & Sprints to complete Backlog
        backlog = 240 + i * 20
        vel = 30 + (i % 4) * 10   # 30, 40, 50, 60
        sprints = round(backlog / vel, 2)
        num_items.append((t[5], f"An Agile team has a prioritized Product Backlog of {backlog} Story Points and an average historical Velocity of {vel} Story Points per 2-week Sprint. How many Sprints are needed to finish the backlog?", sprints, f"Sprints = {backlog} / {vel} = {sprints:.2f}.", 0.05, "sprints"))
    for i in range(20):
        # Cloud FinOps Savings: On-demand vs 1-yr Reserved Instance
        inst = 20 + (i // 4) * 10
        ondemand = 100  # $/mo
        disc = 0.30 + (i % 4) * 0.05   # 30%..45%
        annual_save = round(inst * ondemand * 12 * disc, 2)
        num_items.append((t[4], f"A FinOps team moves {inst} steady-state cloud VMs from ${ondemand}/month On-Demand to 1-Year Reserved Instances with a {int(disc*100)}% discount. Compute the annual cloud cost savings in USD.", annual_save, f"Savings = {inst} x ${ondemand} x 12 x {disc:.2f} = ${annual_save:,.0f}.", 1.0, "USD"))
    for i in range(20):
        # ROI of ERP/Automation project
        invest = 50 + (i % 5) * 10  # Rs lakh
        net_ann_ben = 20 + (i // 5) * 5
        payback = round(invest / net_ann_ben, 2)
        num_items.append((t[0], f"An RPA automation project requires Rs {invest} lakh upfront capex and saves Rs {net_ann_ben} lakh/year in net operating cost. What is the simple Payback Period in years (to 2 decimal places)?", payback, f"Payback = {invest} / {net_ann_ben} = {payback:.2f} years.", 0.02, "years"))

    multi_items = [
        (t[1], "Which properties make up the 'ACID' guarantee of OLTP relational databases?",
         ["Atomicity", "Consistency & Isolation", "Durability"],
         ["Ambiguity"], "ACID ensures reliable concurrent transaction processing."),
        (t[3], "Which practices form a defense-in-depth Cybersecurity & Zero Trust posture?",
         ["Multi-Factor Authentication (MFA) & Least-Privilege RBAC", "Encryption at rest and in transit", "Immutable offline backups & incident response drills"],
         ["Sharing one admin root password across all staff"], "Zero Trust verifies every access request."),
        (t[4], "Which deployment strategies minimize downtime and blast radius during software releases?",
         ["Blue-Green Deployment", "Canary Releases", "Automated CI/CD rollback pipelines"],
         ["Editing production code live via FTP without tests"], "Modern DevOps/SRE reduces MTTR and change failure rate."),
        (t[2], "Which feasibility pillars are evaluated in TELOS?",
         ["Technical & Operational feasibility", "Economic (cost-benefit) feasibility", "Legal & Schedule feasibility"],
         ["Astrological feasibility"], "TELOS covers 5 pragmatic project dimensions."),
    ]

    def scen(i):
        top = t[i % 6]
        v = i // 6
        if top == t[0]:
            return (top, f"ERP Rollout #{v+1}: A manufacturing firm insists on rewriting 40% of SAP's core billing code to match its 20-year-old legacy spreadsheet habits. Biggest risk?", "Severe cost overrun, upgrade lock-in (technical debt), and broken standard integrations", ["Faster upgrades", "Zero training needed", "Lower TCO"], "Fit-to-Standard minimizes ERP customization debt.")
        elif top == t[1]:
            return (top, f"DB Normalization #{v+1}: An `Orders` table stores `(OrderID, CustID, CustName, CustCity, ProductID)` causing Customer City updates to fail or miss rows. Which normal form is violated?", "Third Normal Form (3NF — transitive dependency CustID -> CustCity)", ["1NF only", "Zero NF", "ACID Isolation"], "Split `Customers(CustID, CustName, CustCity)` into its own table.")
        elif top == t[2]:
            return (top, f"SDLC Choice #{v+1}: A fintech startup is building a brand-new consumer app where user requirements evolve weekly based on market feedback. Waterfall vs Agile?", "Agile / Scrum iterative sprints with rapid user validation", ["Rigid 18-month Waterfall sign-off", "No testing until month 18", "Manual paper specs"], "Agile thrives under high requirement uncertainty.")
        elif top == t[3]:
            rpo = 15 if v % 2 == 0 else 5
            return (top, f"DR Crisis #{v+1}: A ransomware attack encrypts primary databases at 2:00 PM; the firm's last clean immutable backup ran at 1:00 PM (60 min lost) against an RPO target of {rpo} minutes. Did DR meet RPO?", f"No — actual data loss (60 min) breached the {rpo}-minute RPO", ["Yes, RPO was beaten", "RPO measures server speed", "Irrelevant to backups"], "RPO dictates maximum acceptable data-loss window.")
        elif top == t[4]:
            return (top, f"Cloud Architecture #{v+1}: A retail website handles 100 req/s normally, but 50,000 req/s for 2 hours during Diwali flash sales. Which cloud capability prevents paying for 50k capacity year-round?", "Elastic Auto-Scaling / Serverless compute on Public Cloud", ["Buying 100 on-premise physical servers", "Manual server ordering", "Disabling checkout"], "Cloud elasticity converts idle fixed capex into demand-matched opex.")
        else:
            return (top, f"IT Procurement #{v+1}: Scope is crystal-clear, fixed, and well-documented with regulatory deadlines. Which outsourcing contract structure transfers cost-overrun risk best to the vendor?", "Fixed-Price (with milestone acceptance criteria)", ["Open-ended Time & Materials (T&M)", "Cost-Plus-20% fee", "Zero contract"], "Fixed-price suits stable scope; T&M suits exploratory Agile.")

    return _pack("MBA-ITS", "it_systems_management", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 18. Healthcare & Hospital Management (healthcare_management)
# ---------------------------------------------------------------------------
def _healthcare_management_sets():
    t = [
        "health_systems_and_policy_in_india",
        "hospital_planning_and_operations",
        "healthcare_quality_nabh_and_jci",
        "health_insurance_and_pm_jay",
        "medical_ethics_and_law",
        "epidemiology_basics_for_managers",
    ]
    specs = [
        ("Indian Health System & Primary-Tertiary Tiers", "PHC, CHC, District Hospitals, NHM & ABDM", t[0]),
        ("Health Economics & Financing Models", "Out-of-Pocket (OOPE), Beveridge, Bismarck & UHC", t[0]),
        ("Hospital Planning, Zoning & Bed Mix", "Clinical vs Support Zones, ICU Ratio & Space Norms", t[1]),
        ("OPD, IPD, Emergency & OT Flow Optimization", "Triage, Turnaround Time, Block Scheduling & Bed Mgmt", t[1]),
        ("Hospital Supply Chain & Pharmacy (ABC-VEN)", "CSSD, Cold Chain, Expiry Control & Consignment Implants", t[1]),
        ("Hospital Financial KPIs: ARPOB, ALOS & BOR", "Case Mix Index, Payer Mix & Break-Even Occupancy", t[1]),
        ("NABH & JCI Accreditation Standards", "IPSG (Patient Safety Goals), Tracers & Clinical Governance", t[2]),
        ("Infection Control (HICC) & Bio-Medical Waste", "HAI Rates, BMW Color Coding & Antimicrobial Stewardship", t[2]),
        ("Health Insurance, TPAs & Cashless Claims", "IRDAI Norms, Pre-Auth, Co-Pay, Deductibles & Fraud", t[3]),
        ("Ayushman Bharat (PM-JAY) & Public-Private Models", "HBP Packages, Portability, NHA & Empanelment", t[3]),
        ("Medical Ethics: Autonomy, Beneficence & Consent", "Informed Consent, Confidentiality, End-of-Life & Trials", t[4]),
        ("Healthcare Law in India: Clinical Establishments & CPA", "Medical Negligence (Bolam Test), CPA 2019 & PCPNDT", t[4]),
        ("Epidemiology: Incidence, Prevalence & Screening", "Sensitivity, Specificity, PPV, NPV & DALYs", t[5]),
        ("Biostatistics & Outbreak Surveillance", "Relative Risk, Odds Ratio, R0 & Herd Immunity", t[5]),
        ("Digital Health, HIS/EMR & ABDM Stack", "ABHA ID, HL7/FHIR Interoperability & Telemedicine", t[0]),
        ("Medical Value Travel (Medical Tourism)", "JCI Signaling, Cost Arbitrage & Post-Discharge Care", t[1]),
        ("Healthcare HR, Nursing Ratios & Burnout", "NABH ICU Staffing Norms, Credentialing & Privileging", t[1]),
        ("Diagnostics, Imaging & Lab Turnaround", "NABL Accreditation, CAPEX Utilization & Hub-Spoke Labs", t[2]),
        ("Pharma, Devices & Pricing Regulation (NPPA)", "NLEM Essential Medicines, Stent Price Caps & CDSCO", t[0]),
        ("Hospital CEO Strategic Capstone", "Accreditation, Payer Mix & Capacity Expansion Case", t[1]),
    ]

    concepts = [
        (t[0], "In India's three-tier public health delivery hierarchy, what are the three rural levels from bottom to top?",
         "Sub-Centre (Ayushman Arogya Mandir) -> Primary Health Centre (PHC) -> Community Health Centre (CHC / First Referral Unit)",
         ["District Hospital -> PHC -> Sub-Centre", "AIIMS -> CHC -> Pharmacy", "Private Clinic -> ICU -> TPA"],
         "District Hospitals and Medical Colleges provide secondary/tertiary care above CHCs."),
        (t[0], "What is the 'ABDM' (Ayushman Bharat Digital Mission) creating for Indian healthcare?",
         "A federated digital health ecosystem linking citizens' 14-digit ABHA IDs, Healthcare Professionals Registry (HPR), and Health Facility Registry (HFR) with consent-based EHR sharing",
         ["A single private hospital chain", "A pharmaceutical tax", "An ambulance fleet"],
         "Built on open HL7/FHIR interoperability standards."),
        (t[0], "Compare the 'Beveridge' vs 'Bismarck' healthcare financing models:",
         "Beveridge (e.g., UK NHS) funds/provides care via general taxation; Bismarck (e.g., Germany) funds care via mandatory employer-employee payroll social insurance ('sickness funds')",
         ["Beveridge bans public hospitals", "Bismarck relies 100% on out-of-pocket cash", "They are identical"],
         "India has a mixed system: high OOPE shifting toward tax-funded PM-JAY + private insurance."),
        (t[1], "In Hospital Facility Planning, why must the Emergency Department (ED), Radiology/CT, Operation Theatres (OT), and ICU be located in tight vertical/horizontal adjacency?",
         "To minimize 'Golden Hour' trauma transport delays, preserve sterile/dirty zoning separation, and avoid public elevator bottlenecks",
         ["To maximize patient walking distance", "To place ICU next to kitchen garbage", "For interior aesthetics only"],
         "Clinical zoning separates public, semi-restricted, and strict sterile zones."),
        (t[1], "In Hospital Pharmacy Inventory, what does combining ABC (cost) with VEN (Vital, Essential, Desirable) achieve?",
         "Prevents stockouts of low-cost 'Vital' emergency drugs (AV category) while tightly controlling high-spend 'Desirable' items (CD category)",
         ["Stocks only expensive vitamins", "Eliminates ICU drugs", "Ignores expiration dates"],
         "AV/AE/VE items require top management attention and higher safety stock."),
        (t[2], "What are the 6 International Patient Safety Goals (IPSG) emphasized by JCI and NABH?",
         "1. Identify patients correctly (2 identifiers); 2. Effective communication (read-back); 3. High-alert medication safety; 4. Safe surgery (WHO Checklist/Time-out); 5. Reduce HAI (hand hygiene); 6. Reduce patient falls",
         ["Increase ARPOB, cut nurse pay, expand parking", "Billing speed, TV ads, lobby marble", "Only equipment calibration"],
         "WHO Surgical Safety Checklist prevents wrong-site/wrong-patient surgery."),
        (t[2], "What is 'Sentinel Event' in NABH/JCI hospital quality management?",
         "An unexpected occurrence involving death or serious physical/psychological injury (e.g., wrong-site surgery, retained sponge, infant abduction) requiring immediate Root Cause Analysis (RCA)",
         ["A routine OPD fever", "A scheduled fire drill", "A minor billing typo"],
         "Zero tolerance; triggers mandatory RCA within 45 days."),
        (t[3], "Under Ayushman Bharat (PM-JAY), how are empaneled hospitals reimbursed for inpatient procedures?",
         "Pre-defined standardized cashless 'Health Benefit Package' (HBP) bundled rates covering diagnostics, surgery, consumables, and 15-day post-op follow-up",
         ["Uncapped fee-for-service billing", "Patient pays 100% cash", "Annual flat salary"],
         "Prevents supplier-induced over-utilization while ensuring portability nationwide."),
        (t[3], "In Health Insurance, how does a 'Co-payment' differ from a 'Deductible'?",
         "Deductible is a fixed initial rupee amount the patient pays before insurance kicks in; Co-payment is a fixed percentage (e.g., 20%) of every claim shared by the policyholder",
         ["Co-pay means insurer pays 100%", "Deductible is paid by the hospital", "They are identical"],
         "Both curb Moral Hazard (unnecessary utilization)."),
        (t[4], "What are the four foundational principles of Biomedical Ethics (Beauchamp & Childress)?",
         "Autonomy (informed consent/refusal), Beneficence (act in patient's best interest), Non-Maleficence ('do no harm'), and Justice (fair resource allocation)",
         ["Profit, Speed, Scale, Branding", "Secrecy, Monopoly, Price, Volume", "Speed, Cost, Quality, Scope"],
         "Guides ICU triage, organ allocation, and clinical trials."),
        (t[4], "What is the 'Bolam Test' in medical negligence law?",
         "A doctor is not negligent if they acted in accordance with a practice accepted as proper by a responsible body of medical peers skilled in that specialty",
         ["Doctors are liable for every imperfect outcome automatically", "Only hospital CEOs face courts", "Patients decide surgical technique"],
         "Indian Supreme Court (Jacob Mathew case) also protects doctors against frivolous criminal prosecution without expert medical opinion."),
        (t[4], "Under India's PCPNDT Act 1994, what is strictly prohibited at hospitals and diagnostic ultrasound centers?",
         "Pre-conception or pre-natal sex determination/disclosure, punishable with imprisonment, fines, and license cancellation",
         ["Routine fetal anomaly scans", "MRI brain scans", "Vaccination"],
         "Requires strict Form F compliance on all obstetric ultrasounds."),
        (t[5], "In Epidemiology, distinguish 'Incidence' from 'Prevalence':",
         "Incidence measures NEW cases occurring in a population at risk over a specific time period; Prevalence measures ALL existing cases (new + old) at a point/period in time",
         ["Prevalence counts only new deaths", "Incidence is always higher than prevalence for chronic diabetes", "They are identical"],
         "Prevalence ~ Incidence x Average Disease Duration."),
        (t[5], "In Diagnostic Screening, what do 'Sensitivity' and 'Specificity' measure?",
         "Sensitivity = True Positive Rate [TP/(TP+FN)] (ability to catch sick patients); Specificity = True Negative Rate [TN/(TN+FP)] (ability to clear healthy people)",
         ["Both measure hospital profit", "Sensitivity = PPV", "Specificity ignores false positives"],
         "Initial screening tests (e.g., ELISA) prioritize high Sensitivity; confirmatory tests prioritize high Specificity."),
        (t[5], "What does 'DALY' (Disability-Adjusted Life Year) quantify in public health burden?",
         "Years of Life Lost due to premature mortality (YLL) + Years Lived with Disability (YLD); 1 DALY = 1 lost year of healthy life",
         ["Daily ambulance trips", "Hospital bed count", "Drug price index"],
         "Used by WHO and health ministries to prioritize cost-effective interventions."),
    ]

    num_items = []
    for i in range(20):
        # ARPOB = Total Inpatient Revenue / Occupied Bed-Days
        rev_cr = 12 + i * 2     # Rs Cr/month -> convert to Rs = rev_cr * 1e7? Easier: Rs lakhs!
        rev_lakh = 300 + i * 30
        occ_days = 1000 + (i % 4) * 200
        arpob = round((rev_lakh * 100000) / occ_days, 2)
        num_items.append((t[1], f"A tertiary hospital generates Rs {rev_lakh} lakh in monthly inpatient revenue across {occ_days:,} occupied bed-days. Calculate ARPOB (Average Revenue Per Occupied Bed per day) in Rs.", arpob, f"ARPOB = ({rev_lakh} x 100,000) / {occ_days:,} = Rs {arpob:,.2f}.", 1.0, "Rs/day"))
    for i in range(20):
        # Screening Sensitivity = TP / (TP + FN) * 100
        tp = 90 + (i // 2) * 5
        fn = 10 + (i % 4) * 5
        sens = round((tp / (tp + fn)) * 100.0, 2)
        num_items.append((t[5], f"A rapid diagnostic kit detects TP = {tp} truly infected patients and misses FN = {fn} infected patients (Case #{i+1}). Compute the test's Sensitivity in % (to 2 decimal places).", sens, f"Sensitivity = {tp} / ({tp} + {fn}) x 100 = {sens:.2f}%.", 0.05, "%"))
    for i in range(20):
        # Hospital Bed Turnover Interval (BTI) = (Available Bed-Days - Occupied Bed-Days) / Discharges
        beds = 200
        days = 30
        avail = beds * days   # 6000
        occ = 4500 + (i % 5) * 150
        disch = 1000 + (i // 5) * 100
        bti = round((avail - occ) / disch, 2)
        num_items.append((t[1], f"A {beds}-bed hospital over a {days}-day month (6,000 available bed-days) records {occ:,} occupied bed-days and {disch:,} discharges. Calculate the Bed Turnover Interval (average vacant days per bed between patients).", bti, f"BTI = (6,000 - {occ:,}) / {disch:,} = {bti:.2f} days.", 0.02, "days"))
    for i in range(20):
        # Herd Immunity Threshold HIT = 1 - 1/R0 (in %)
        r0_vals = [2.0, 2.5, 4.0, 5.0, 8.0]
        r0 = r0_vals[i % 5]
        # make 20 distinct R0 values cleanly: 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, ...
        r0 = round(1.5 + i * 0.25, 2)
        hit = round((1.0 - 1.0 / r0) * 100.0, 2)
        num_items.append((t[5], f"An infectious pathogen has Basic Reproduction Number R0 = {r0:.2f}. Using HIT = (1 - 1/R0), what minimum percentage of the population must be immune to reach Herd Immunity Threshold (to 2 decimal places)?", hit, f"HIT = (1 - 1/{r0:.2f}) x 100 = {hit:.2f}%.", 0.05, "%"))

    multi_items = [
        (t[2], "Which actions are core International Patient Safety Goals (IPSG) under NABH/JCI?",
         ["Two-identifier patient verification before procedures", "WHO Surgical Safety Checklist (Time-Out)", "Strict hand-hygiene compliance to cut HAIs"],
         ["Eliminating informed consent forms"], "Patient safety goals prevent avoidable sentinel events."),
        (t[4], "Which are the four canonical principles of Biomedical Ethics?",
         ["Autonomy", "Beneficence & Non-Maleficence", "Justice"],
         ["Maximum Revenue Extraction"], "Beauchamp & Childress framework."),
        (t[1], "Which levers legitimately improve a corporate hospital's profitability without compromising clinical quality?",
         ["Reducing ALOS (faster safe recovery) to increase Bed Turnover", "Improving Operation Theatre utilization via block scheduling", "Optimizing Case Mix toward higher-acuity quaternary care"],
         ["Keeping patients admitted unnecessarily with zero clinical need"], "Ethical clinical throughput drives sustainable ARPOB."),
        (t[0], "Which components form India's Ayushman Bharat Digital Mission (ABDM) architecture?",
         ["ABHA (Ayushman Bharat Health Account) ID", "Health Facility Registry (HFR) & Healthcare Professionals Registry (HPR)", "Unified Health Interface (UHI)"],
         ["Mandatory cryptocurrency payments"], "ABDM uses open digital public infrastructure."),
    ]

    def scen(i):
        top = t[i % 6]
        v = i // 6
        if top == t[0]:
            return (top, f"Health Policy #{v+1}: A rural state sees high maternal deaths due to delayed emergency C-sections at under-staffed Primary Health Centres. Which tier upgrade is designed to serve as the First Referral Unit (FRU) with specialists & blood storage?", "Community Health Centre (CHC)", ["Village Sub-Centre", "Private retail pharmacy", "Medical tourism desk"], "CHCs serve 80k-120k population as FRUs.")
        elif top == t[1]:
            return (top, f"Hospital Ops #{v+1}: Surgeons complain Operation Theatre #3 sits idle 35% of mornings because Surgeon A reserves 4 hours weekly but cancels half his cases last minute. Best fix?", "Implement OT Block Scheduling with a 48-hour auto-release rule for unbooked slots", ["Build 5 new OTs immediately", "Ban elective surgeries", "Stop tracking OT hours"], "Auto-release recaptures wasted bottleneck OT capacity.")
        elif top == t[2]:
            return (top, f"Quality Crisis #{v+1}: Post-op Surgical Site Infections (SSI) double in Orthopedic OT #1 over 2 weeks. Immediate Hospital Infection Control Committee (HICC) action?", "Halt elective ortho surgeries in OT #1, swab HVAC/CSSD sterilization indicators, and run Root Cause Analysis", ["Hide infection logs from NABH", "Fire cleaning staff without inspection", "Wait 6 months"], "Rapid outbreak containment protects patient lives.")
        elif top == t[3]:
            return (top, f"TPA Claims #{v+1}: A PM-JAY empaneled hospital submits 15% of claims with missing pre-op diagnostic proofs, causing claim rejections and cash-flow delays. Operational fix?", "Deploy standardized pre-auth checklists in HIS before discharge and train clinical coders", ["Charge PM-JAY patients cash illegally", "Stop treating insured patients", "Delete old bills"], "Clean coding and documentation prevent TPA denials.")
        elif top == t[4]:
            return (top, f"Medical Ethics #{v+1}: A competent adult patient refuses a blood transfusion after full disclosure of life-threatening risks. Which ethical principle requires honoring their informed refusal?", "Autonomy", ["Paternalism", "Commercialization", "Non-disclosure"], "Competent adults hold informed refusal rights.")
        else:
            return (top, f"Epidemiology #{v+1}: A new cancer screening test has 98% Sensitivity but 70% Specificity in a low-prevalence general population. What operational headache will the hospital clinic face?", "Many False Positives among healthy people, overwhelming follow-up biopsies and causing patient anxiety", ["Zero false positives", "Missing 90% of sick patients", "100% PPV"], "Low specificity in low-prevalence settings yields low Positive Predictive Value (PPV).")

    return _pack("MBA-HCM", "healthcare_management", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 19. Entrepreneurship, Innovation & Venture Finance (entrepreneurship_innovation)
# ---------------------------------------------------------------------------
def _entrepreneurship_innovation_sets():
    t = [
        "opportunity_recognition_and_business_models",
        "lean_start_up_and_design_thinking",
        "venture_funding_and_valuation",
        "intellectual_property_rights",
        "scaling_and_exit_strategies",
        "social_entrepreneurship",
    ]
    specs = [
        ("Schumpeterian Innovation & Opportunity Discovery", "Creative Destruction, JTBD & Market Timing", t[0]),
        ("Business Model Innovation & Platform Economics", "BMC, Network Effects, Unit Economics & Moats", t[0]),
        ("Design Thinking & Customer Development", "Double Diamond, Empathy Maps & Problem Validation", t[1]),
        ("Lean Startup, MVP & Growth Accounting", "Build-Measure-Learn, PMF, Cohorts & Viral Loops", t[1]),
        ("Venture Capital Mechanics & Fund Economics", "GP/LP Structure, 2-and-20, J-Curve & Power Law", t[2]),
        ("Term Sheets, Cap Tables & Waterfall Math", "Liquidation Pref, Anti-Dilution, SAFEs & Option Pools", t[2]),
        ("Advanced Startup Valuation", "VC Method, First Chicago, Multiples & Risk-Adjusted DCF", t[2]),
        ("Patents, PCT & Patentability Criteria", "Novelty, Non-Obviousness, Industrial Utility & Claims", t[3]),
        ("Trademarks, Copyrights, Designs & Trade Secrets", "Madrid Protocol, Fair Use & Open-Source Licensing", t[3]),
        ("IP Commercialization & Licensing Strategy", "Patent Pools, FTO (Freedom to Operate) & Tech Transfer", t[3]),
        ("Blitzscaling, GTM & International Expansion", "Crossing the Chasm, PLG vs Enterprise Sales", t[4]),
        ("Corporate Venture Capital & Intrapreneurship", "Ambidextrous Orgs, Spin-Outs & Horizon 1-2-3", t[4]),
        ("Exits: IPO, M&A, Secondary & Acqui-Hire", "DRHP, SME Listing, Earn-outs & Due Diligence", t[4]),
        ("Social Entrepreneurship & Impact Models", "Blended Value, Bottom of Pyramid (Prahalad) & Microfinance", t[5]),
        ("Impact Measurement, SROI & Blended Finance", "Social Return on Investment, IRIS+ & Outcome Bonds", t[5]),
        ("MSME, DPIIT Startup India & Regulatory Sandboxes", "80-IAC, CGTMSE, SISFS & RBI/SEBI Sandboxes", t[2]),
        ("Venture Debt, RBF & Non-Dilutive Capital", "Warrant Coverage, Covenants & Runway Extension", t[2]),
        ("Founder Governance, Equity Splits & Co-Founder Conflicts", "Dynamic Vesting, Dead Equity & Board Dynamics", t[4]),
        ("Deep-Tech & AI Venture Commercialization", "TRL Levels, Long R&D Cycles & Government Grants", t[3]),
        ("Venture Capitalist & Founder Capstone", "Series A Term Sheet, IP FTO & Impact Exit Case", t[4]),
    ]

    concepts = [
        (t[0], "What did Joseph Schumpeter call 'Creative Destruction'?",
         "Entrepreneurial innovation rendering obsolete existing technologies, business models, and incumbent monopolies to drive long-run economic growth",
         ["Destroying factory machines during strikes", "Price-fixing cartels", "Government nationalization"],
         "Examples: smartphones displacing standalone GPS/cameras; streaming replacing DVD rentals."),
        (t[0], "In Platform Economics, what distinguishes 'Same-Side' vs 'Cross-Side' Network Effects?",
         "Same-side: more users on the same side add value to peers (WhatsApp); Cross-side: more sellers attract more buyers and vice versa (Amazon/Uber)",
         ["Same-side always hurts users", "Network effects equal zero marginal cost", "They are identical"],
         "Watch out for negative same-side congestion/competition."),
        (t[1], "In the British Design Council's 'Double Diamond' framework, what are the four phases?",
         "Discover (diverge) -> Define (converge) -> Develop (diverge) -> Deliver (converge)",
         ["Code -> Ship -> Crash -> Patch", "Plan -> Budget -> Audit -> Close", "Borrow -> Spend -> Pivot -> Exit"],
         "Alternates divergent exploration with convergent focus."),
        (t[1], "In SaaS Growth Accounting, what is 'Quick Ratio' (Mamoon Hamid)?",
         "(New MRR + Expansion MRR) / (Churned MRR + Contraction MRR) — measures growth efficiency (>= 4x is strong for early SaaS)",
         ["Cash / Current Liabilities", "LTV / CAC", "Gross Burn / Net Burn"],
         "High revenue growth paired with high churn yields a weak SaaS Quick Ratio."),
        (t[2], "In a Venture Capital fund's '2 and 20' fee structure, what do the two numbers mean?",
         "2% annual Management Fee on committed capital + 20% Carried Interest ('carry') on net profits returned to Limited Partners above any hurdle rate",
         ["2% equity and 20% debt", "2-year fund life and 20 startups", "2% tax and 20% dividend"],
         "Power Law means 1-2 breakout winners typically return the entire VC fund."),
        (t[2], "Compare 'Full Ratchet' vs 'Broad-Based Weighted Average' Anti-Dilution in a Down Round:",
         "Full Ratchet reprices ALL prior investor preferred shares down to the exact new down-round price (severely wiping out founders); Weighted Average adjusts proportionally to new shares issued",
         ["Full Ratchet protects founders most", "Weighted Average is illegal", "Both raise founder equity"],
         "Founders must resist Full Ratchet clauses in term sheets."),
        (t[2], "What is the 'First Chicago Method' of venture valuation?",
         "Probability-weighted valuation across three discrete scenarios: Best Case (home run), Base Case, and Worst Case (liquidation/downside)",
         ["Averaging Chicago real estate prices", "DCF using only historical cash", "Single point guess"],
         "Captures the skewed, non-normal payoff distribution of startups."),
        (t[3], "Under the Indian Patents Act 1970 (TRIPS-aligned), what three substantive criteria must an invention satisfy to be patentable?",
         "Novelty (new worldwide), Inventive Step (non-obvious to a person skilled in the art), and Industrial Applicability (utility)",
         ["Popularity, Cheapness, Aesthetic shape", "Only software code syntax", "Brand name recognition"],
         "Patent term is 20 years from filing date."),
        (t[3], "What is a 'Freedom to Operate' (FTO) search before launching a deep-tech product?",
         "Checking active granted/pending patents in target jurisdictions to verify your product does NOT infringe someone else's valid patent claims",
         ["Applying for a trademark", "Registering a domain name", "Filing GST"],
         "Having your own patent does NOT automatically grant FTO if you build on an earlier broad patent!"),
        (t[3], "Contrast 'Patents' vs 'Trade Secrets' (e.g., Coca-Cola formula, Google search ranking weights):",
         "Patents require public disclosure in exchange for a 20-year monopoly; Trade Secrets last indefinitely WITHOUT disclosure as long as kept confidential—but offer zero protection against independent reverse-engineering",
         ["Trade secrets expire in 5 years", "Patents are kept completely secret forever", "They are identical"],
         "Choose trade secret when reverse-engineering is nearly impossible."),
        (t[4], "What is 'Product-Led Growth' (PLG) compared to traditional Enterprise Sales-Led GTM?",
         "The product itself (freemium, self-serve onboarding, viral collaboration like Figma/Slack/Zoom) drives acquisition, activation, and bottom-up expansion before enterprise sales layers on top",
         ["Cold-calling 10,000 CIOs before building", "Banning free trials", "Selling only via hardware distributors"],
         "Lowers CAC and shortens payback period."),
        (t[4], "In M&A Exits, what is an 'Earn-Out' structure?",
         "A portion of acquisition price is contingent on the acquired startup hitting post-closing revenue/EBITDA milestones over 1-3 years (bridging valuation gaps between buyer and seller)",
         ["Salary paid to interns", "Upfront all-cash wire", "IPO underwriting fee"],
         "Requires crystal-clear post-merger operational autonomy rules to avoid disputes."),
        (t[4], "What is 'Ambidextrous Organisation' (O'Reilly & Tushman) in Corporate Entrepreneurship?",
         "A mature incumbent simultaneously exploits its core Horizon-1 cash-cow business while exploring disruptive Horizon-3 ventures in structurally separate agile units with senior sponsorship",
         ["Writing with both hands", "Shutting down core profitable business", "Copying rivals blindly"],
         "Protects nascent corporate ventures from core bureaucracy."),
        (t[5], "What is 'Social Return on Investment' (SROI)?",
         "A principles-based framework monetizing and discounting verified social/environmental outcomes relative to total investment: SROI = PV(Social Impact Value) / PV(Input Capital)",
         ["Corporate tax saved", "Founder personal salary", "Stock market dividend"],
         "E.g., 4:1 SROI means Rs 4 of social value created per Rs 1 invested."),
        (t[5], "What is 'Blended Finance' in impact investing?",
         "Strategic use of philanthropic/concessional capital (first-loss guarantees, grants) to de-risk transactions and crowd in commercial private capital for SDG/social ventures",
         ["Mixing cash and crypto", "Paying staff half in food", "Bankruptcy bailout"],
         "Bridges the risk-return gap in clean energy, agri, and healthcare access."),
    ]

    num_items = []
    for i in range(20):
        # VC Pre-Money / Post-Money / Option Pool Shuffle:
        # Investment I, Post-Money P -> Investor % = I/P.
        inv = 2 + (i % 4)        # $2M..$5M
        pre = 8 + (i // 4) * 4   # $8M..$24M
        post = pre + inv
        inv_pct = round((inv / post) * 100.0, 2)
        num_items.append((t[2], f"A Series A investor invests ${inv}M at a ${pre}M Pre-Money Valuation (Case #{i+1}). What percentage post-money equity stake does the investor hold (to 2 decimal places)?", inv_pct, f"Post-Money = ${pre}M + ${inv}M = ${post}M. Stake = {inv}/{post} x 100 = {inv_pct:.2f}%.", 0.03, "%"))
    for i in range(20):
        # SaaS Quick Ratio = (New + Exp) / (Churn + Contraction)
        new_mrr = 200 + i * 25
        exp_mrr = 100 + (i % 4) * 25
        churn = 50 + (i % 5) * 10
        contr = 25
        qr = round((new_mrr + exp_mrr) / (churn + contr), 2)
        num_items.append((t[1], f"A B2B SaaS startup adds New MRR = ${new_mrr}k and Expansion MRR = ${exp_mrr}k, while losing Churned MRR = ${churn}k and Contraction MRR = ${contr}k. Compute its SaaS Quick Ratio (to 2 decimal places).", qr, f"Quick Ratio = ({new_mrr}+{exp_mrr}) / ({churn}+{contr}) = {qr:.2f}x.", 0.02, "x"))
    for i in range(20):
        # SROI = PV(Social Value) / Cost
        cost = 50 + (i % 5) * 10   # Rs lakh
        val = 150 + i * 20
        sroi = round(val / cost, 2)
        num_items.append((t[5], f"An ed-tech social enterprise invests Rs {cost} lakh in rural skill centers, generating independently verified Present Value of Social/Income Outcomes = Rs {val} lakh. Compute the SROI ratio (to 2 decimal places).", sroi, f"SROI = {val} / {cost} = {sroi:.2f}x.", 0.02, "x"))
    for i in range(20):
        # VC Carry Calculation: Fund Size F, Exit Proceeds E, 20% carry above 1x returned principal
        fund = 100   # $100M
        exit_tot = 250 + i * 25   # $250M..$725M
        profit = exit_tot - fund
        carry = round(profit * 0.20, 2)
        num_items.append((t[2], f"A ${fund}M VC fund returns ${exit_tot}M gross proceeds to LPs over its life (no hurdle above 1x paid-in capital). At 20% Carried Interest, how much carry (in $M) do the General Partners earn?", carry, f"Net Profit = {exit_tot} - {fund} = ${profit}M. Carry = 20% x {profit} = ${carry:.1f}M.", 0.05, "$M"))

    multi_items = [
        (t[3], "Which three substantive requirements must an invention satisfy for Patent grant?",
         ["Novelty (new prior art)", "Inventive Step (non-obviousness)", "Industrial Applicability (utility)"],
         ["Mandatory immediate $1M revenue"], "Commercial profit is not a prerequisite for patentability."),
        (t[2], "Which clauses protect Venture Capitalists' downside in Series A Term Sheets?",
         ["Liquidation Preference (e.g., 1x non-participating)", "Anti-Dilution Protection", "Protective Provisions (veto rights on M&A/debt)"],
         ["Eliminating founder equity completely on Day 1"], "Term sheets balance downside protection with founder incentives."),
        (t[5], "Which characteristics define a genuine 'Social Enterprise'?",
         ["Primacy of measurable social/environmental mission", "Financially sustainable revenue/earned-income model (not pure charity)", "Reinvestment/accountability for impact outcomes"],
         ["Maximizing pollution for short-term dividends"], "Blends market discipline with social purpose."),
        (t[4], "Which exit routes allow startup investors and founders to realize liquidity?",
         ["Public IPO (Mainboard or SME Exchange)", "Strategic M&A Acquisition", "Secondary Share Sale to late-stage PE/growth funds"],
         ["Defaulting without asset sale"], "Secondary sales provide interim liquidity pre-IPO."),
    ]

    def scen(i):
        top = t[i % 6]
        v = i // 6
        if top == t[0]:
            return (top, f"Platform Strategy #{v+1}: A two-sided B2B freight marketplace has plenty of truckers but zero shippers, causing drivers to uninstall the app. Which classic platform challenge is this?", "Chicken-and-Egg / Cold-Start Liquidity problem", ["Excessive profitability", "Trademark infringement", "Patent expiry"], "Subsidize/seed the harder-to-get demand side first in a narrow geographic niche.")
        elif top == t[1]:
            return (top, f"PMF Audit #{v+1}: An app has 500,000 total downloads, yet Month-3 cohort retention drops to 2% and only 8% of users say they'd be 'very disappointed' if it vanished. Diagnosis?", "Lacks Product-Market Fit (vanity downloads masking leaky bucket); pause paid ads and iterate/pivot", ["Scale TV ads immediately", "Raise Series C", "Hire 200 sales reps"], "Fix retention before pouring fuel on acquisition.")
        elif top == t[2]:
            return (top, f"Term Sheet Trap #{v+1}: A Series A investor offers a '$10M pre-money' BUT demands '2x Participating Preferred' liquidation preference. On a modest $20M exit (investor owns 20%), how much does the investor take?", "$6.4M ($4M preference first + 20% of remaining $16M) instead of $4M", ["$2.0M", "$4.0M", "$20.0M"], "Participating preferred 'double dips', shrinking founder payout in moderate exits.")
        elif top == t[3]:
            return (top, f"IP Strategy #{v+1}: A biotech startup invents a breakthrough diagnostic algorithm and wants global protection across 15 countries without spending $200k upfront on Day 1. Best filing route?", "File a PCT (Patent Cooperation Treaty) international application to buy 30-31 months before national-phase fees", ["Publish publicly in a blog first (destroys novelty!)", "Register only a domain name", "Ignore patents"], "Never publicly disclose before filing a provisional/PCT application!")
        elif top == t[4]:
            return (top, f"Scaling Crisis #{v+1}: Two co-founders split equity 50/50 with NO vesting; Co-founder B quits after 4 months while keeping 50% forever. How is this prevented?", "4-year Vesting with a 1-year Cliff in the Founders' Agreement", ["Verbal handshake", "Unlimited sick leave", "Hiring a PR agency"], "Unvested dead equity makes a startup nearly uninvestable for VCs.")
        else:
            return (top, f"Impact Model #{v+1}: A clean-water social venture wants commercial banks to lend to rural women's water kiosks, but banks fear default. A foundation offers a 15% First-Loss Guarantee. What structure is this?", "Blended Finance", ["Hostile LBO", "Pure Charity Grant only", "Short-selling"], "Concessional first-loss capital crowds in commercial debt.")

    return _pack("MBA-EI", "entrepreneurship_innovation", specs, concepts, num_items, multi_items, scen)


# ---------------------------------------------------------------------------
# 20. Agribusiness & Rural Management (agribusiness_rural)
# ---------------------------------------------------------------------------
def _agribusiness_rural_sets():
    t = [
        "indian_agriculture_and_agri_value_chains",
        "agricultural_marketing_msp_and_apmc",
        "rural_marketing_and_cooperatives",
        "food_processing_and_agri_exports",
        "rural_development_schemes",
        "agri_finance_and_nabard",
    ]
    specs = [
        ("Indian Agriculture Structure & Landholding Dynamics", "Small/Marginal Farmers, Cropping Intensity & Green/White Revolutions", t[0]),
        ("Agri-Input Value Chains: Seeds, Fertilizers & Agri-Tech", "Precision Farming, Drones, Custom Hiring & Contract Farming", t[0]),
        ("Post-Harvest Losses & Cold Chain Infrastructure", "Pack-Houses, Silos, Reefer Logistics & WDRA Warehousing", t[0]),
        ("APMC Mandis, e-NAM & Market Reforms", "Regulated Mandis, Commission Agents, Assaying & Direct Marketing", t[1]),
        ("Minimum Support Price (MSP) & CACP Pricing", "A2, A2+FL, C2 Cost Concepts, FCI & PDS Procurement", t[1]),
        ("Agri-Commodity Derivatives & Price Risk", "NCDEX Futures, Hedging, Spot-Futures Convergence & Warehousing", t[1]),
        ("Rural Marketing: 4As Framework & Haats/Melas", "Affordability, Availability, Awareness, Acceptability & Sachets", t[2]),
        ("Farmer Producer Organisations (FPOs) & Cooperatives", "Amul/NDDB Model, FPO Equity Grant & 10,000 FPO Scheme", t[2]),
        ("Food Processing, Mega Food Parks & FSSAI", "Value Addition, Cold Storage Subsidies (PMKSY) & PLI Food", t[3]),
        ("India's Agri-Exports, APEDA & SPS Compliance", "GI Tags, Organic NPOP, MRLs & Export Competitiveness", t[3]),
        ("Rural Development & Livelihood Schemes", "MGNREGA, DAY-NRLM, PMGSY & PMAY-G", t[4]),
        ("Panchayati Raj, Social Audit & Rural Governance", "Gram Sabha, Jal Jeevan Mission & Financial Inclusion", t[4]),
        ("NABARD: Mandate, RIDF & Refinance", "Rural Infrastructure Development Fund, Supervision & Developmental Role", t[5]),
        ("Priority Sector Lending (PSL) & Kisan Credit Card", "18% Agri PSL Target, Small/Marginal Sub-target & Interest Subvention", t[5]),
        ("Microfinance, SHG-Bank Linkage & JLGs", "Grameen Model, NBFC-MFIs, Over-Indebtedness & RBI Norms", t[5]),
        ("Crop Insurance: PMFBY & Weather Derivatives", "Yield-Based vs Weather-Index Insurance & Basis Risk", t[5]),
        ("Dairy, Fisheries & Allied Value Chains", "Operation Flood, Blue Revolution & Cold Milk Sheds", t[0]),
        ("Sustainable Agriculture, Carbon Credits & Biofuels", "Zero-Budget Natural Farming, Ethanol Blending & Soil Health", t[0]),
        ("Agri-Warehousing Receipts (e-NWR) & Pledge Finance", "WDRA, Negotiable Receipts & Avoiding Distress Sales", t[1]),
        ("Agribusiness & Rural Management Capstone", "Integrated FPO, e-NAM & NABARD Cold Chain Case", t[2]),
    ]

    concepts = [
        (t[0], "Approximately what share of India's operational agricultural landholdings belong to Small and Marginal farmers (< 2 hectares)?",
         "Over 86% (creating acute fragmentation and lack of economies of scale)",
         ["Less than 10%", "Exactly 50%", "Over 99% own > 20 hectares"],
         "Explains why aggregation via FPOs and Custom Hiring Centers is vital."),
        (t[0], "What is 'Contract Farming' under India's Model Contract Farming norms?",
         "Pre-harvest agreement between a sponsor/processor (e.g., PepsiCo/ITC) and farmers specifying acreage, quality specs, input/extension support, and pre-agreed buyback price",
         ["Selling land permanently to corporations", "Spot auction in APMC without contracts", "Government ration distribution"],
         "Reduces farmer price risk and ensures consistent processing-grade raw material."),
        (t[1], "Under CACP's Minimum Support Price (MSP) methodology, what do 'A2', 'A2 + FL', and 'C2' represent?",
         "A2 = actual paid-out costs (seeds, fertilizer, hired labour); A2+FL = A2 + imputed value of Family Labour; C2 = A2+FL + imputed rent/interest on owned land and fixed capital",
         ["Three grades of wheat", "Three fertilizer subsidies", "Three APMC tax slabs"],
         "Current GoI MSP formula guarantees at least 1.5x of A2+FL cost."),
        (t[1], "What is 'e-NAM' (National Agriculture Market) and what physical infrastructure does a mandi need to integrate meaningfully?",
         "A pan-India electronic trading portal networking existing APMC mandis for transparent price discovery; requires electronic weighing, quality assaying labs, and e-payment settlement",
         ["An offline paper ledger", "A tractor loan app", "A fertilizer factory"],
         "Aims for 'One Nation, One Market' in agri commodities."),
        (t[1], "How does an 'e-NWR' (Electronic Negotiable Warehouse Receipt) regulated by WDRA prevent post-harvest 'Distress Selling'?",
         "Farmers store grain safely at peak harvest when prices crash and pledge the e-NWR to banks for instant pledge finance (60-75% value), selling later when market prices recover",
         ["Forces immediate sale at harvest", "Destroys stored grain", "Bans bank credit"],
         "Solves immediate post-harvest cash needs without dumping crops."),
        (t[2], "In Rural Marketing, what are C.K. Prahalad / Kashyap's '4 As' (replacing/adapting the 4Ps)?",
         "Affordability (low unit price/sachets), Availability (last-mile kirana/haat reach), Awareness (vernacular/experiential), and Acceptability (cultural/utility fit)",
         ["Advertising, Assets, Audits, Accounting", "Air, Agri, Animals, Water", "Apps, AI, Analytics, Ads"],
         "Example: Rs 1-2 shampoo sachets unlocked massive rural FMCG penetration."),
        (t[2], "How does a 'Farmer Producer Organisation' (FPO) registered as a Producer Company under Companies Act differ from a traditional state Cooperative?",
         "Producer Company blends cooperative patronage principles (1-member 1-vote, farmer-owned) with corporate governance, limited liability, professional CEO hiring, and freedom from political interference",
         ["FPOs are owned by foreign VCs", "Cooperatives have zero state regulation", "FPOs cannot sell produce"],
         "Supported by GoI's Central Sector Scheme for 10,000 FPOs (SFAC/NABARD/NCDC)."),
        (t[2], "What is the 'Amul (Anand Pattern)' three-tier dairy cooperative structure?",
         "Village Dairy Cooperative Society (collection/testing) -> District Milk Producers' Union (chilling/processing) -> State Milk Marketing Federation (branding/distribution)",
         ["Single-tier private monopoly", "Import-only milk model", "Two-tier urban retail"],
         "Dr. Verghese Kurien's Operation Flood made India the world's #1 milk producer."),
        (t[3], "Which Indian statutory body promotes exports of agricultural and processed food products (rice, mangoes, meat, organic)?",
         "APEDA (Agricultural and Processed Food Products Export Development Authority)",
         ["NABARD", "FCI", "TRAI"],
         "Also accredits organic exports under NPOP (National Programme for Organic Production)."),
        (t[3], "Why do Indian mango/chili/spice exports occasionally face rejections in the EU or US?",
         "Exceeding Maximum Residue Limits (MRLs) for pesticides or lacking Sanitary/Phytosanitary (SPS) traceability and vapour-heat/irradiation treatment",
         ["Too much packaging weight", "Low sugar content only", "Lack of domestic APMC"],
         "Traceability platforms like GrapeNet/HortiNet solve export compliance."),
        (t[4], "Under 'MGNREGA' (Mahatma Gandhi National Rural Employment Guarantee Act, 2005), what is the statutory entitlement?",
         "Legal guarantee of at least 100 days of unskilled manual wage employment per financial year to every rural household whose adult members volunteer, with unemployment allowance if not provided within 15 days",
         ["365 days of skilled IT jobs", "Free tractors for every farm", "Cash grant without work"],
         "At least 1/3rd of beneficiaries must be women."),
        (t[4], "What is 'DAY-NRLM' (Deendayal Antyodaya Yojana - National Rural Livelihoods Mission)?",
         "Mobilizes rural poor women into Self-Help Groups (SHGs), federates them, and builds sustainable livelihoods via bank credit linkage and financial literacy",
         ["Urban metro rail construction", "Export customs clearance", "Corporate M&A"],
         "World's largest women-led rural poverty alleviation institutional network."),
        (t[5], "What is the primary apex role of 'NABARD' (established 1982 on B. Sivaraman Committee recommendation)?",
         "Apex development bank providing refinance to RRBs, Cooperative Banks, and commercial banks for agriculture/rural development, supervising RRBs/cooperatives, and managing RIDF",
         ["Direct retail savings accounts for urbanites", "Regulating stock exchanges", "Printing currency notes"],
         "RIDF (Rural Infrastructure Development Fund) finances state rural roads, irrigation, and cold chains using PSL shortfall funds."),
        (t[5], "Under RBI Priority Sector Lending (PSL) norms for domestic commercial banks, what is the target for Agriculture (within the 40% total PSL target) and Small/Marginal Farmers?",
         "18% of ANBC for Agriculture, including a mandatory 10% sub-target for Small and Marginal Farmers (SMFs)",
         ["5% total", "50% Agriculture", "0% for small farmers"],
         "Banks failing PSL targets must deposit shortfalls into low-yield RIDF with NABARD."),
        (t[5], "How does a 'Joint Liability Group' (JLG) differ from a 'Self-Help Group' (SHG) in rural microfinance?",
         "JLG is an informal group of 4-10 individuals (often tenant farmers) formed specifically to access bank credit via mutual guarantee without prior savings corpus; SHG has 10-20 members who first pool regular thrift savings before bank linkage",
         ["JLG requires Rs 1 crore collateral", "SHGs never save money", "They are identical"],
         "JLGs unlocked institutional credit for landless/tenant farmers lacking land titles."),
    ]

    num_items = []
    for i in range(20):
        # CACP MSP = 1.5 * (A2 + FL)
        a2 = 1200 + i * 50
        fl = 400 + (i % 4) * 50
        msp = round(1.5 * (a2 + fl), 2)
        num_items.append((t[1], f"For a Rabi crop (Case #{i+1}), CACP estimates paid-out cost A2 = Rs {a2}/quintal and imputed Family Labour FL = Rs {fl}/quintal. Under the 1.5x A2+FL rule, what is the minimum MSP in Rs/quintal?", msp, f"MSP = 1.5 x ({a2} + {fl}) = Rs {msp:.2f}/quintal.", 0.05, "Rs/quintal"))
    for i in range(20):
        # Post-harvest value addition / Cold storage margin
        harvest_p = 15 + (i % 5) * 2    # Rs/kg
        offseason_p = 35 + (i // 5) * 5
        storage_cost = 6
        qty_kg = 10000
        net_gain = (offseason_p - harvest_p - storage_cost) * qty_kg
        num_items.append((t[0], f"An FPO stores {qty_kg:,} kg of onions at harvest price Rs {harvest_p}/kg instead of distress selling. After paying Rs {storage_cost}/kg in scientific storage/shrinkage, it sells off-season at Rs {offseason_p}/kg. Calculate total net incremental profit in Rs.", float(net_gain), f"Net gain/kg = {offseason_p} - {harvest_p} - {storage_cost} = Rs {offseason_p-harvest_p-storage_cost}. Total = Rs {net_gain:,}.", 0.0, "Rs"))
    for i in range(20):
        # PSL 18% Agri & 10% SMF on ANBC
        anbc = 10000 + i * 1000   # Rs Cr
        agri_req = round(anbc * 0.18, 2)
        num_items.append((t[5], f"A scheduled commercial bank has Adjusted Net Bank Credit (ANBC) of Rs {anbc:,} Cr. Under RBI Priority Sector Lending (18% Agriculture target), what minimum rupee credit (in Rs Cr) must go to Agriculture?", agri_req, f"18% x {anbc:,} = Rs {agri_req:,.2f} Cr.", 0.1, "Rs Cr"))
    for i in range(20):
        # Cropping Intensity = (Gross Cropped Area / Net Sown Area) * 100
        nsa = 100 + (i % 5) * 20
        gca = 140 + i * 10
        ci = round((gca / nsa) * 100.0, 2)
        num_items.append((t[0], f"A district has Net Sown Area of {nsa} thousand hectares and Gross Cropped Area (across Kharif, Rabi, Zaid) of {gca} thousand hectares. Calculate the Cropping Intensity in % (to 2 decimal places).", ci, f"Cropping Intensity = ({gca} / {nsa}) x 100 = {ci:.2f}%.", 0.05, "%"))

    multi_items = [
        (t[1], "Which features are essential for an APMC mandi to deliver transparent e-NAM price discovery?",
         ["Electronic weighing bridges integrated with the portal", "Standardized quality assaying laboratories", "Online competitive bidding & direct bank settlement to farmers"],
         ["Secret under-the-cloth hand-signal bidding"], "Hatha (secret hand-signal) bidding enabled cartelized price suppression."),
        (t[5], "Which roles are performed by NABARD in India's rural financial architecture?",
         ["Refinancing RRBs, Cooperative Banks, and Commercial Banks for rural lending", "Managing the Rural Infrastructure Development Fund (RIDF)", "Supervising Regional Rural Banks & State Cooperative Banks (alongside RBI)"],
         ["Issuing urban IPOs on NSE"], "NABARD is India's apex rural development finance institution."),
        (t[2], "Which advantages do Farmer Producer Organisations (FPOs) provide to smallholders?",
         ["Bulk input procurement discounts (seeds/fertilizers)", "Collective bargaining power and grade-sorting for buyers", "Access to institutional credit and cold-chain capex grants"],
         ["Forcing farmers to abandon ownership"], "FPOs are owned and governed by member farmers."),
        (t[3], "Which initiatives boost India's Food Processing & Agri-Exports?",
         ["PM Kisan SAMPADA Yojana (Mega Food Parks & Cold Chains)", "APEDA export promotion & GI tagging", "PLI Scheme for Food Processing Industry"],
         ["Banning all refrigerated trucks"], "Cuts post-harvest wastage (~5-15% in perishables) and raises export value."),
    ]

    def scen(i):
        top = t[i % 6]
        v = i // 6
        if top == t[0]:
            return (top, f"Value Chain Case #{v+1}: Smallholder tomato growers lose 25% of harvest to bruising and middleman dumping during glut weeks. Which integrated intervention captures most value?", "Form an FPO to set up a local pack-house/cold-room (PMKSY), grade produce, and contract-supply processors or e-NAM", ["Wait for rain", "Dump tomatoes on highways", "Borrow from informal moneylenders at 60%"], "Pack-house + FPO aggregation cuts post-harvest loss and distress selling.")
        elif top == t[1]:
            return (top, f"Mandi Reform #{v+1}: A wheat farmer harvests in April when local prices dip below MSP, needs Rs 1 lakh immediately for school/sowing, and expects prices to rise 20% by October. Best move?", "Store wheat in a WDRA-registered warehouse and take a 70% pledge loan against e-NWR", ["Sell 100% immediately at distress price", "Burn excess wheat", "Hide grain in open rain"], "e-NWR pledge finance bridges liquidity without distress selling.")
        elif top == t[2]:
            return (top, f"Rural FMCG #{v+1}: A toothpaste brand wants to enter 50,000 Indian villages where daily-wage earners buy small quantities weekly and retail shelf space is tiny. Best product-price adaptation?", "Rs 10 small-unit sachet/mini-tube distributed via hub-and-spoke sub-stockists and haats", ["Rs 450 jumbo 4-pack only", "Online-only credit card subscription", "English-only billboards"], "Small unit packs solve rural cash-flow affordability.")
        elif top == t[3]:
            return (top, f"Agri Export #{v+1}: A Maharashtra grape FPO wants to export to Germany. Which compliance step prevents port rejection?", "Register with APEDA GrapeNet traceability, enforce pre-harvest MRL pesticide testing, and pre-cool via reefer containers", ["Ship unwashed loose grapes in jute sacks", "Skip phytosanitary certificates", "Use banned chemicals"], "EU enforces strict SPS and MRL limits.")
        elif top == t[4]:
            return (top, f"Rural Livelihood #{v+1}: A women's SHG federation wants to launch a local millet-processing enterprise. Which national mission provides revolving funds, CIF, and bank-linkage handholding?", "DAY-NRLM (National Rural Livelihoods Mission)", ["SEBI Takeover Code", "DGCA Aviation Fund", "TRAI"], "DAY-NRLM builds SHG micro-enterprises.")
        else:
            return (top, f"Crop Insurance #{v+1}: Under PMFBY, a farmer pays only 1.5% (Rabi) or 2% (Kharif) premium while Centre/State subsidize the rest. Why can Weather-Index Insurance sometimes disappoint a farmer whose field flooded?", "Basis Risk — if the remote reference weather station recorded normal rain while the farmer's micro-plot flooded, payout may not trigger", ["Zero basis risk exists", "Premium is 90%", "Insurance covers stock market losses"], "Dense automated weather stations and CCE yield hybrids reduce basis risk.")

    return _pack("MBA-AGR", "agribusiness_rural", specs, concepts, num_items, multi_items, scen)


def get_spec_mba_2_sets():
    return (
        _global_trade_forex_sets()
        + _it_systems_management_sets()
        + _healthcare_management_sets()
        + _entrepreneurship_innovation_sets()
        + _agribusiness_rural_sets()
    )
