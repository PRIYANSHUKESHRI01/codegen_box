import math
from typing import Any
from .common import build_20_sets_for_subject, mcq_multi, mcq_single, numeric_q


def _principles_management_sets() -> list[dict[str, Any]]:
    specs = [
        ("Scientific Management & Classical Thought", "Taylor, Fayol & Weber foundations", "management_thought_taylor_fayol_mayo"),
        ("Hawthorne Studies & Behavioural School", "Elton Mayo, Follett & Barnard", "management_thought_taylor_fayol_mayo"),
        ("Strategic Planning & MBO", "Drucker MBO, forecasting & SMART goals", "planning_mbo_and_decision_making"),
        ("Decision-Making Under Risk & Uncertainty", "Bounded rationality, Simon & decision trees", "planning_mbo_and_decision_making"),
        ("Organisational Design & Span of Control", "Graicunas formula, tall vs flat structures", "organising_structure_authority_delegation"),
        ("Delegation, Authority & Decentralisation", "Scalar chain, parity & accountability", "organising_structure_authority_delegation"),
        ("Departmentation & Matrix Structures", "Functional, divisional, matrix & network", "organising_structure_authority_delegation"),
        ("Staffing, Selection & Workforce Planning", "Recruitment, placement & succession", "staffing_and_directing"),
        ("Directing & Communication in Hierarchy", "Order, supervision & Unity of Command", "staffing_and_directing"),
        ("Trait & Behavioural Leadership Theories", "Ohio State, Michigan & Managerial Grid", "leadership_styles_and_theories"),
        ("Contingency & Situational Leadership", "Fiedler LPC, Path-Goal & Hersey-Blanchard", "leadership_styles_and_theories"),
        ("Transformational & Transactional Leadership", "Bass, Burns & charismatic leadership", "leadership_styles_and_theories"),
        ("Mintzberg Managerial Roles & Katz Skills", "Interpersonal, informational & decisional", "management_thought_taylor_fayol_mayo"),
        ("Control Process & Standards", "Feedforward, concurrent & feedback control", "controlling_and_coordination"),
        ("Budgetary & Financial Control Techniques", "Zero-base budgeting, variance & ROI", "controlling_and_coordination"),
        ("Modern Control: Balanced Scorecard & EVA", "Kaplan-Norton perspectives & benchmarking", "controlling_and_coordination"),
        ("Coordination & Principle of Exception", "Integration mechanisms across departments", "controlling_and_coordination"),
        ("Systems & Contingency Approaches", "Open systems, entropy & equifinality", "management_thought_taylor_fayol_mayo"),
        ("Ethics, Governance & Managerial Accountability", "Board oversight & agency problems", "planning_mbo_and_decision_making"),
        ("Comprehensive Principles of Management Mock", "Mixed hard synthesis across all 6 topics", "management_thought_taylor_fayol_mayo"),
    ]

    pool: list[dict[str, Any]] = []

    # 1. Core conceptual / assertion / legal-theory bank (curated hard items)
    concept_bank = [
        ("management_thought_taylor_fayol_mayo", "In F.W. Taylor's Functional Foremanship, which four specialists belong strictly to the Planning Department rather than the Execution (Shop) floor?", "Route Clerk, Instruction Card Clerk, Time & Cost Clerk, and Disciplinarian", ["Speed Boss, Gang Boss, Repair Boss, and Inspector", "Route Clerk, Speed Boss, Inspector, and Cost Clerk", "Gang Boss, Instruction Card Clerk, Repair Boss, and Disciplinarian"], "Taylor split supervision into 8 foremen: 4 in Planning (Route Clerk, Instruction Card Clerk, Time & Cost Clerk, Disciplinarian) and 4 in Execution (Speed Boss, Gang Boss, Repair Boss, Inspector)."),
        ("management_thought_taylor_fayol_mayo", "Assertion (A): Henri Fayol's Gang Plank permits two subordinates at the same hierarchical level to communicate directly under normal routine operations without informing superiors. Reason (R): Gang Plank eliminates delays caused by rigid adherence to the Scalar Chain.", "(A) is false, but (R) is true", ["Both (A) and (R) are true and (R) explains (A)", "Both (A) and (R) are true, (R) does not explain (A)", "Both (A) and (R) are false"], "Fayol's Gang Plank is an emergency/exceptional shortcut requiring prior sanction or immediate reporting to superiors, not a routine replacement for the Scalar Chain."),
        ("management_thought_taylor_fayol_mayo", "Which Hawthorne experiment specifically revealed that informal work-group norms restrict individual output ('rate-busting' vs 'chiseling') even when piece-rate incentives are offered?", "Bank Wiring Observation Room experiment", ["Illumination experiments", "Relay Assembly Test Room experiment", "Mass Interviewing Programme"], "Elton Mayo's Bank Wiring Observation Room (1931-32) demonstrated that informal group social norms enforced a 'fair day's work' ceiling, overriding purely financial incentives."),
        ("management_thought_taylor_fayol_mayo", "Max Weber's Ideal Bureaucracy emphasizes all of the following EXCEPT:", "Personal charisma of the founder overriding written rules", ["Division of labour with clearly defined jurisdiction", "Hierarchical chain of command with merit-based selection", "Impersonal application of formal rules and written records"], "Weber distinguished Rational-Legal (Bureaucratic) authority from Charismatic and Traditional authority; bureaucracy relies on impersonal rules, not personal charisma."),
        ("management_thought_taylor_fayol_mayo", "According to Robert Katz, as a manager moves from supervisory to top-executive levels, which skill mix shift occurs?", "Technical skill importance decreases while Conceptual skill importance increases sharply", ["Conceptual skill decreases while Technical skill increases", "Human skill becomes irrelevant at top management", "All three skills decrease equally at top level"], "Katz's Three-Skill Approach shows Human skills stay critical across all levels, Technical skills dominate lower levels, and Conceptual skills dominate top management."),
        ("management_thought_taylor_fayol_mayo", "In Henry Mintzberg's 10 Managerial Roles, which trio represents strictly the 'Informational' category?", "Monitor, Disseminator, Spokesperson", ["Figurehead, Leader, Liaison", "Entrepreneur, Disturbance Handler, Negotiator", "Monitor, Liaison, Resource Allocator"], "Mintzberg grouped roles into Interpersonal (Figurehead, Leader, Liaison), Informational (Monitor, Disseminator, Spokesperson), and Decisional (Entrepreneur, Disturbance Handler, Resource Allocator, Negotiator)."),
        ("management_thought_taylor_fayol_mayo", "Mary Parker Follett advocated 'Integration' over 'Compromise' in conflict resolution because:", "Integration invents a new solution satisfying both parties' core interests without anyone sacrificing value", ["Compromise always favours senior management", "Integration relies on authoritarian arbitration", "Domination guarantees long-term industrial peace"], "Follett argued Domination gives victory to one side and Compromise forces both to give up something, whereas Integration creatively satisfies both sides."),
        ("management_thought_taylor_fayol_mayo", "Chester Barnard's 'Acceptance Theory of Authority' posits that authority flows:", "Bottom-up, only when a subordinate accepts and zones the order within their 'Zone of Indifference'", ["Strictly top-down from legal ownership", "Automatically from technical expertise alone", "Only through written board resolutions"], "Barnard argued an order carries real authority only if the subordinate understands it, believes it aligns with organizational/personal goals, can comply, and accepts it."),
        ("planning_mbo_and_decision_making", "In Herbert Simon's model of Bounded Rationality, managers typically practice 'Satisficing' rather than 'Maximising' because:", "Cognitive, time, and information constraints lead them to pick the first alternative meeting an acceptable threshold", ["They lack legal authority to optimize profits", "Maximising is only possible in public sector enterprises", "Satisficing eliminates all business risk completely"], "Simon showed human decision-makers face incomplete information and cognitive limits, so they search sequentially until finding a 'good enough' (satisficing) option."),
        ("planning_mbo_and_decision_making", "Peter Drucker's Management by Objectives (MBO) can fail in practice primarily when:", "Top management fails to participate and goals become rigid, short-term paperwork exercises", ["Subordinates participate in setting measurable targets", "Performance reviews focus on results rather than personality", "Objectives cascade from corporate to departmental levels"], "MBO requires active top-management commitment, joint goal-setting, and periodic feedback; turning it into bureaucratic form-filling without executive backing causes failure."),
        ("planning_mbo_and_decision_making", "Under Decision-Making Under Uncertainty, which criterion selects the alternative that maximizes the minimum possible payoff (conservative 'best of the worst')?", "Maximin (Wald's criterion)", ["Maximax (Hurwicz alpha = 1)", "Minimax Regret (Savage's criterion)", "Laplace (Equal probability) criterion"], "Wald's Maximin criterion assumes nature is pessimistic and chooses the strategy with the highest worst-case outcome."),
        ("planning_mbo_and_decision_making", "Which statement accurately differentiates 'Strategic Plans' from 'Operational Plans'?", "Strategic plans cover long horizons with broad organizational scope, while operational plans specify short-term execution details", ["Operational plans are formulated exclusively by the Board of Directors", "Strategic plans never involve environmental scanning", "Operational plans always have a 10-year horizon"], "Strategic plans set long-term direction and competitive positioning; operational plans translate them into short-term schedules, budgets, and SOPs."),
        ("organising_structure_authority_delegation", "Fayol's 'Unity of Command' directly conflicts with Taylor's 'Functional Foremanship' because:", "Functional Foremanship requires a worker to take orders from 8 specialist bosses simultaneously", ["Unity of Command bans specialization", "Taylor opposed written instruction cards", "Fayol prohibited any form of delegation"], "Unity of Command states each subordinate should receive orders from only one superior, whereas Taylor's Functional Foremanship places 8 specialist bosses over one worker."),
        ("organising_structure_authority_delegation", "A key drawback of a Matrix Organisational Structure is:", "Dual reporting lines creating role ambiguity and power struggles between functional and project heads", ["Complete inability to share scarce specialists across projects", "Excessive vertical height blocking lateral communication", "Total absence of project-level accountability"], "A Matrix structure combines functional and project/product lines, breaking Unity of Command and often causing conflict and coordination overhead."),
        ("organising_structure_authority_delegation", "In Delegation of Authority, 'Accountability' differs from 'Authority' and 'Responsibility' in that:", "Accountability can never be delegated upward or downward; the delegating manager remains answerable", ["Accountability flows downward while authority flows upward", "Responsibility cannot be assigned to subordinates", "Delegation transfers final accountability away from the superior"], "Authority (power to act) and Responsibility (duty to perform) are delegated/assigned, but ultimate Accountability always stays with the superior."),
        ("organising_structure_authority_delegation", "Which condition favours a WIDE span of control (flatter hierarchy)?", "Highly trained subordinates performing standardized, well-defined tasks with clear policies", ["Geographically dispersed teams handling novel, complex crises", "Inexperienced staff requiring continuous coaching", "High task interdependence with frequent policy changes"], "Competent staff, clear SOPs, and low supervisory complexity allow a single manager to supervise many subordinates effectively (wide span)."),
        ("staffing_and_directing", "Which recruitment source carries the highest risk of 'organisational inbreeding' and resistance to fresh ideas?", "Internal promotions and transfers exclusively", ["Campus placement drives", "Executive search headhunters", "Employee referrals from external networks"], "Relying solely on internal promotion protects morale and lowers cost, but limits fresh external perspectives ('inbreeding')."),
        ("staffing_and_directing", "In assessment centres used for managerial selection, the 'In-Basket Exercise' primarily evaluates:", "Prioritization, delegation, and decision-making under time pressure", ["Physical stamina and shop-floor dexterity", "Long-term psychometric personality traits only", "Technical coding syntax accuracy"], "An In-Basket simulation gives candidates memos, emails, and urgent issues to prioritize and delegate within a tight deadline."),
        ("leadership_styles_and_theories", "In Blake and Mouton's Managerial Grid, what does the (9,1) 'Authority-Compliance' (Task Management) style signify?", "Maximum concern for production (9) and minimum concern for people (1)", ["Balanced moderate concern for both (5,5)", "Maximum concern for both (9,9)", "Minimum concern for production and maximum for people (1,9)"], "Blake & Mouton's Grid rates Production on X-axis and People on Y-axis: (9,1) is autocratic task focus; (1,9) is Country Club; (9,9) is Team Management."),
        ("leadership_styles_and_theories", "According to Hersey and Blanchard's Situational Leadership Theory, when a follower is 'Unable but Willing' (low competence, high commitment — R2/M2), the leader should use:", "Selling (Coaching) — high task and high relationship behaviour", ["Telling (Directing) — high task, low relationship", "Participating (Supporting) — low task, high relationship", "Delegating — low task, low relationship"], "For R2 (unable yet willing/confident), Selling/Coaching provides both clear task direction and supportive encouragement."),
        ("leadership_styles_and_theories", "In Fiedler's Contingency Model, a 'Task-Oriented' (low-LPC) leader performs BEST in which situational favourableness zones?", "Very favourable AND very unfavourable situations", ["Moderately favourable situations only", "Only when leader-member relations are poor and task is unstructured", "Only in flat, matrix organisations"], "Fiedler found low-LPC (task-oriented) leaders excel at both extremes (very high or very low control), while high-LPC (relationship-oriented) leaders excel in moderate situations."),
        ("leadership_styles_and_theories", "Robert House's Path-Goal Theory identifies four leader behaviours. Which behaviour is MOST effective when tasks are ambiguous and subordinates have an external locus of control?", "Directive leadership", ["Supportive leadership", "Achievement-oriented leadership", "Laissez-faire withdrawal"], "When roles/tasks are ambiguous, Directive leadership clarifies expectations and paths to rewards, boosting satisfaction and performance."),
        ("controlling_and_coordination", "Zero-Base Budgeting (ZBB), pioneered by Peter Pyhrr, differs from traditional incremental budgeting because:", "Every department must justify its entire budget request from scratch each cycle rather than adjusting last year's base", ["It forbids capital expenditure for five years", "It automatically adds 10% inflation to prior budgets", "It applies only to manufacturing direct labour"], "ZBB builds every budget from zero base by ranking decision packages via cost-benefit analysis, eliminating historical slack."),
        ("controlling_and_coordination", "In Kaplan & Norton's Balanced Scorecard, which four perspectives link strategy to control metrics?", "Financial, Customer, Internal Business Processes, and Learning & Growth", ["Production, Marketing, HR, and Legal", "Liquidity, Solvency, Profitability, and Leverage", "Planning, Organising, Directing, and Controlling"], "The Balanced Scorecard tracks Financial, Customer, Internal Process, and Learning & Growth KPIs together."),
        ("controlling_and_coordination", "Management by Exception (MBE) enhances managerial efficiency by:", "Escalating only significant deviations from standards to higher management while routine variances stay at lower levels", ["Eliminating all performance standards completely", "Requiring CEO sign-off on every minor purchase", "Replacing budgets with qualitative narratives"], "MBE saves executive bandwidth by filtering out normal operations and focusing attention strictly on material positive or negative variances."),
        ("controlling_and_coordination", "Feedforward Control is superior to Feedback Control in high-risk operations because:", "It anticipates and prevents problems before inputs enter the transformation process", ["It measures finished defective units after customer complaints", "It requires zero initial investment in standards", "It replaces all human supervision permanently"], "Feedforward control (e.g., preventive vendor inspection, pre-flight checklists) acts on inputs before defects occur, whereas feedback acts post-facto."),
    ]

    # Expand with crisp variations + Graicunas Span of Control numericals + multi-selects to reach 400
    for idx, (topic, stem, ans, dist, expl) in enumerate(concept_bank):
        pool.append(mcq_single(f"TMP-{idx}", topic, stem, ans, dist, expl))

    # Graicunas Span of Control numericals (N = 2..12)
    # Formula: Total relationships C = n * (2^(n-1) + n - 1), Direct single = n, Cross = n*(n-1), Direct group = n*(2^(n-1)-1)
    for n in range(2, 13):
        total_rel = n * ((1 << (n - 1)) + n - 1)
        cross_rel = n * (n - 1)
        group_rel = n * ((1 << (n - 1)) - 1)
        pool.append(numeric_q(
            f"NUM-GR-T-{n}",
            "organising_structure_authority_delegation",
            f"Using V.A. Graicunas's Span of Control formula $R = n(2^{{n-1}} + n - 1)$, how many total potential supervisor-subordinate relationships exist when a manager directly supervises $n = {n}$ subordinates?",
            float(total_rel),
            f"By Graicunas's formula: $R = {n}(2^{{{n-1}}} + {n} - 1) = {n}({1 << (n-1)} + {n-1}) = {total_rel}$.",
        ))
        pool.append(numeric_q(
            f"NUM-GR-G-{n}",
            "organising_structure_authority_delegation",
            f"Under Graicunas's Span of Control theory, when a manager oversees $n = {n}$ subordinates, how many **Direct Group relationships** ($n(2^{{n-1}} - 1)$) exist alongside {cross_rel} cross relationships?",
            float(group_rel),
            f"Direct group relationships equal $n(2^{{n-1}} - 1) = {n} \\times ({1 << (n-1)} - 1) = {group_rel}$.",
        ))

    # Decision-making under risk (Expected Monetary Value / EVPI) numericals
    emv_cases = [
        (0.6, 500, -100, 0.4, 220, 40),
        (0.7, 800, -200, 0.3, 350, 100),
        (0.5, 640, -120, 0.5, 300, 80),
        (0.65, 900, -300, 0.35, 420, 60),
        (0.55, 720, -160, 0.45, 310, 50),
        (0.75, 480, -80, 0.25, 250, 90),
        (0.8, 600, -250, 0.2, 280, 120),
        (0.4, 1000, -200, 0.6, 360, 40),
        (0.6, 750, -150, 0.4, 320, 70),
        (0.7, 540, -110, 0.3, 270, 50),
    ]
    for i, (p1, g1, l1, p2, g2, l2) in enumerate(emv_cases):
        emv_a = round(p1 * g1 + p2 * l1, 2)
        emv_b = round(p1 * g2 + p2 * l2, 2)
        eppi = round(p1 * max(g1, g2) + p2 * max(l1, l2), 2)
        evpi = round(eppi - max(emv_a, emv_b), 2)
        pool.append(numeric_q(
            f"NUM-EMV-{i}",
            "planning_mbo_and_decision_making",
            f"A firm evaluates Strategy A and Strategy B across Boom (probability {p1}) and Recession (probability {p2}). Strategy A yields ₹{g1}L in Boom and ₹{l1}L in Recession; Strategy B yields ₹{g2}L in Boom and ₹{l2}L in Recession. Calculate the **Expected Value of Perfect Information (EVPI)** in ₹ Lakhs.",
            evpi,
            f"EMV(A) = {p1}({g1}) + {p2}({l1}) = {emv_a}; EMV(B) = {p1}({g2}) + {p2}({l2}) = {emv_b}. Best EMV = {max(emv_a, emv_b)}. EPPI = {p1}*max({g1},{g2}) + {p2}*max({l1},{l2}) = {eppi}. EVPI = {eppi} - {max(emv_a, emv_b)} = {evpi} Lakhs.",
            tolerance=0.05,
            unit="₹ Lakhs",
        ))
        pool.append(numeric_q(
            f"NUM-EMV-MAX-{i}",
            "planning_mbo_and_decision_making",
            f"For a product launch with Boom probability {p1} and Slump probability {p2}, Option X yields ₹{g1}k (Boom) / ₹{l1}k (Slump) while Option Y yields ₹{g2}k (Boom) / ₹{l2}k (Slump). What is the higher **Expected Monetary Value (EMV)** in ₹ thousands?",
            max(emv_a, emv_b),
            f"EMV(X) = {emv_a}k; EMV(Y) = {emv_b}k. Optimal EMV = {max(emv_a, emv_b)}k.",
            tolerance=0.05,
            unit="₹k",
        ))

    # Multi-select & additional authentic scenarios to fill 400
    multi_bank = [
        ("management_thought_taylor_fayol_mayo", "Which of the following are among Henri Fayol's 14 Principles of Management?", ["Esprit de Corps", "Remuneration of Personnel", "Subordination of Individual Interest to General Interest"], ["Functional Foremanship"], "Functional Foremanship belongs to F.W. Taylor's Scientific Management, whereas Esprit de Corps, Remuneration, and Subordination of Individual Interest are Fayol's principles."),
        ("planning_mbo_and_decision_making", "Which statements accurately characterize 'Single-Use Plans' vs 'Standing Plans'?", ["Budgets and Projects are classic Single-Use Plans", "Policies, Procedures, and Rules are Standing Plans"], ["Standard Operating Procedures (SOPs) are Single-Use Plans", "Budgets never expire once created"], "Single-use plans (programmes, budgets, projects) serve unique non-recurring goals; standing plans (policies, rules, procedures) guide recurring situations."),
        ("organising_structure_authority_delegation", "Which factors justify higher Decentralisation of authority in a multi-product conglomerate?", ["Rapidly changing local markets requiring quick decisions", "Well-trained divisional managers with strong control systems", "High product/geographic diversity across units"], ["Severe crisis requiring uniform emergency cost-cuts across all plants"], "Dynamic local markets, capable division heads, and geographic diversity favour decentralisation; acute crises typically require temporary centralisation."),
        ("leadership_styles_and_theories", "In Bass's Transformational Leadership model (the 'Four I's'), which dimensions belong to transformational behaviour?", ["Idealized Influence and Inspirational Motivation", "Intellectual Stimulation and Individualized Consideration"], ["Management by Exception (Passive)", "Contingent Reward Exchange"], "Transformational leadership comprises Idealized Influence, Inspirational Motivation, Intellectual Stimulation, and Individualized Consideration; Contingent Reward and MBE are Transactional."),
        ("controlling_and_coordination", "Which tools are used primarily as 'Modern Control Techniques' rather than purely traditional controls?", ["Balanced Scorecard and Economic Value Added (EVA)", "Management Audit and Responsibility Accounting"], ["Direct personal observation alone", "Informal verbal rumour tracking"], "Balanced Scorecard, EVA, Management Audit, and Responsibility Accounting are modern strategic/financial control systems."),
        ("staffing_and_directing", "Which statements about 'Line' vs 'Staff' authority are accurate?", ["Line managers hold direct command over core operations", "Staff specialists provide advisory, research, and functional expertise", "Staff conflict often arises when staff perceive line ignores expert advice"], ["Staff officers hold direct disciplinary command over line workers in all matters"], "Line authority commands core operations; staff authority advises and supports, though friction arises over advice adoption and perceived encroachment."),
    ]
    for i, (topic, stem, ok, bad, expl) in enumerate(multi_bank):
        pool.append(mcq_multi(f"MUL-PM-{i}", topic, stem, ok, bad, expl))

    # Contextual domain scenarios covering all 6 topics cleanly until 400
    scenario_templates = [
        ("management_thought_taylor_fayol_mayo", [
            ("Standardisation & Simplification", "Eliminating unnecessary product varieties and fixing standard tool specs to cut waste", "Standardisation and Simplification of Work", "Motion Study", "Differential Piece-Wage", "Fatigue Study"),
            ("Differential Piece-Wage System", "Paying a higher per-unit rate to workers hitting standard output and a lower rate below standard", "Differential Piece-Rate System", "Time-rate guaranteed bonus", "Profit-sharing trust", "Halsey 50-50 plan"),
            ("Mental Revolution", "Transforming mutual suspicion between management and labour into cooperative surplus expansion", "Mental Revolution", "Scalar Chain", "Bureaucratic Impersonality", "Span of Control"),
            ("Espirit de Corps", "Replacing 'I' with 'We' to build team harmony and mutual trust across departments", "Esprit de Corps", "Order", "Equity", "Initiative"),
            ("Principle of Order", "Ensuring a designated place for every tool and every person in the right role", "Principle of Order", "Unity of Direction", "Centralisation", "Remuneration"),
            ("Unity of Direction", "Grouping activities with the same objective under one head and one unified plan", "Unity of Direction", "Unity of Command", "Division of Work", "Gang Plank"),
            ("Zone of Indifference", "Orders accepted automatically by subordinates without questioning authority", "Zone of Indifference (Barnard)", "Management by Exception", "Hawthorne Effect", "Bounded Rationality"),
            ("Open Systems Theory", "Viewing an enterprise as importing inputs, transforming them, and exporting outputs while fighting entropy", "Open Systems Approach", "Closed-system Taylorism", "Classical Bureaucracy", "Trait Leadership"),
        ]),
        ("planning_mbo_and_decision_making", [
            ("Delphi Technique", "Iterative anonymous expert rounds with controlled feedback to reach consensus forecasts", "Delphi Technique", "Brainstorming", "Nominal Group Technique", "Payoff Matrix"),
            ("Nominal Group Technique", "Silent idea generation followed by round-robin sharing and secret ranking in a face-to-face group", "Nominal Group Technique", "Delphi Technique", "Synectics", "Scenario Planning"),
            ("Escalation of Commitment", "Throwing good money after bad into a failing project to justify prior sunk decisions", "Escalation of Commitment", "Anchoring Heuristic", "Satisficing", "Pareto Optimality"),
            ("Confirmation Bias", "Seeking only market reports that validate an executive's initial hypothesis while ignoring contrary data", "Confirmation Bias", "Availability Heuristic", "Randomness Error", "Delphi Consensus"),
            ("Programmed Decisions", "Routine, repetitive operational choices governed by established SOPs and rules", "Programmed Decisions", "Non-Programmed Decisions", "Strategic Restructuring", "Crisis Arbitration"),
            ("Rolling Budgets", "Continuously adding a future quarter as the current quarter ends so a 12-month horizon always stays active", "Rolling (Continuous) Budget", "Zero-Base Budget", "Static Fixed Budget", "Sunk-Cost Schedule"),
            ("Planning Premises", "Explicit assumptions about future inflation, GDP, and regulations upon which plans are built", "Planning Premises", "Contingency Buffers", "Control Standards", "Job Descriptions"),
            ("Scenario Planning", "Building coherent alternative futures (e.g. oil shock vs green transition) to stress-test strategy", "Scenario Planning", "Single-point Extrapolation", "Time-and-Motion Study", "Job Rotation"),
        ]),
        ("organising_structure_authority_delegation", [
            ("Divisional Structure", "Organising autonomous business units around distinct product lines or geographies with profit accountability", "Divisional Structure", "Pure Functional Structure", "Virtual Network", "Line-only Shop"),
            ("Virtual / Network Organisation", "A lean central hub outsourcing manufacturing, logistics, and IT to specialized external partners", "Network (Virtual) Structure", "Mechanistic Bureaucracy", "Tall Functional Hierarchy", "Line-and-Staff Matrix"),
            ("Mechanistic vs Organic", "An organic structure featuring low formalisation, wide spans, and lateral communication for high-uncertainty R&D", "Organic Structure", "Mechanistic Structure", "Tall Bureaucracy", "Autocratic Line"),
            ("Line vs Staff Friction", "Resentment when line managers feel young staff specialists undermine line authority without bearing profit accountability", "Line-Staff Conflict", "Scalar Chain Bypass", "Span Overload", "Unity of Direction"),
            ("Parity of Authority & Responsibility", "Granting a branch manager full responsibility for profit without authority to approve local discounts violates:", "Parity of Authority and Responsibility", "Principle of Exception", "Scalar Chain", "Esprit de Corps"),
            ("Boundaryless Organisation", "Removing vertical silos and external supplier/customer barriers via cross-functional digital teams", "Boundaryless Organisation", "Classical Scalar Structure", "Rigid Departmentalisation", "Taylor Functionalism"),
        ]),
        ("staffing_and_directing", [
            ("Job Enrichment (Herzberg)", "Vertically loading a role with planning, autonomy, and client feedback rather than adding horizontal tasks", "Job Enrichment", "Job Enlargement", "Job Rotation", "Job Simplification"),
            ("Job Enlargement", "Horizontally expanding a clerk's duties across three parallel routine tasks at the same skill level", "Job Enlargement", "Job Enrichment", "Vertical Promotion", "Action Learning"),
            ("360-Degree Appraisal", "Gathering structured performance ratings from peers, subordinates, supervisors, and customers", "360-Degree Feedback", "Forced Distribution", "BARS Only", "Critical Incident Log"),
            ("Realistic Job Preview (RJP)", "Sharing both positives and tough realities of a role upfront to reduce early attrition", "Realistic Job Preview", "Halo Effect", "Stress Interview", "Contrast Error"),
            ("Succession Planning", "Systematically grooming high-potential internal leaders to step into critical C-suite roles", "Succession Planning", "Campus Mass Hiring", "Outsourcing", "Retrenchment"),
        ]),
        ("leadership_styles_and_theories", [
            ("Servant Leadership (Greenleaf)", "Prioritizing follower growth, ethical stewardship, and community empowerment above personal power", "Servant Leadership", "Autocratic Command", "Machiavellianism", "Laissez-Faire"),
            ("Leader-Member Exchange (LMX)", "Leaders forming high-trust 'in-group' bonds with certain subordinates and formal 'out-group' ties with others", "LMX Theory", "Managerial Grid", "Path-Goal Theory", "Trait Theory"),
            ("Substitutes for Leadership (Kerr & Jermier)", "High professional expertise, cohesive teams, and intrinsic task feedback rendering formal supervision redundant", "Substitutes for Leadership", "Charismatic Attribution", "Fiedler LPC Shift", "Transactional Contingency"),
            ("Authentic Leadership", "Self-awareness, relational transparency, balanced processing, and internalized moral perspective", "Authentic Leadership", "Coercive Power", "Paternalistic Autocracy", "Bureaucratic Control"),
            ("Paternalistic Leadership", "Combining strong benevolent concern for employees' families with firm expectation of unquestioned loyalty", "Paternalistic Leadership", "Laissez-Faire", "Participative Democratic", "Transformational"),
        ]),
        ("controlling_and_coordination", [
            ("Economic Value Added (EVA)", "Measuring true economic profit as NOPAT minus the dollar cost of total capital employed (WACC × Capital)", "Economic Value Added (EVA)", "Gross Profit Margin", "Current Ratio", "Payback Period"),
            ("Responsibility Accounting", "Evaluating managers solely on revenues/costs they can directly influence (Cost, Profit, Investment centres)", "Responsibility Accounting", "Cash Basis Accounting", "Static Budgeting", "Window Dressing"),
            ("Concurrent Control", "Real-time monitoring and immediate correction while an operation is actively running (e.g., live call QA)", "Concurrent Control", "Post-facto Feedback", "Historical Audit", "Zero-Base Review"),
            ("Critical Point Control", "Focusing monitoring strictly on strategic bottlenecks where variance causes maximum damage", "Critical Point Control", "Blanket Micromanagement", "Sunk-Cost Tracking", "Annual Inventory Write-off"),
            ("Management Audit", "Systematic independent appraisal of the overall quality of managerial planning, organising, and control systems", "Management Audit", "Statutory Voucher Check", "Petty Cash Audit", "Bank Reconciliation"),
        ]),
    ]

    contexts = [
        "at a mid-sized Indian manufacturing enterprise",
        "inside a fast-scaling SaaS and fintech startup",
        "within a multi-plant automotive OEM",
        "in a pan-India retail banking network",
        "at a global FMCG consumer goods subsidiary",
        "during a post-merger organisational restructuring",
        "in a hospital operations and diagnostics chain",
        "at an export-oriented textile and apparel firm",
        "inside an e-commerce fulfilment hub",
        "during an annual corporate strategy review",
        "in a public-sector infrastructure PSU",
        "at a boutique management consulting practice",
    ]

    c_idx = 0
    while len(pool) < 400:
        for topic_code, items in scenario_templates:
            for label, desc, ans, d1, d2, d3 in items:
                if len(pool) >= 400:
                    break
                ctx = contexts[c_idx % len(contexts)]
                c_idx += 1
                stem = (
                    f"Case #{c_idx:03d} ({label}): While advising leadership {ctx}, a manager encounters the practice of "
                    f"{desc[0].lower() + desc[1:]}. Which management concept or principle accurately identifies this?"
                )
                pool.append(
                    mcq_single(
                        f"SC-PM-{c_idx}",
                        topic_code,
                        stem,
                        ans,
                        [d1, d2, d3],
                        f"In management theory, {desc[0].lower() + desc[1:]} directly defines **{ans}**.",
                    )
                )
            if len(pool) >= 400:
                break

    return build_20_sets_for_subject("BBA-PM", "principles_management", specs, pool[:400])


def _organisational_behaviour_sets() -> list[dict[str, Any]]:
    specs = [
        ("Perception & Attribution Errors", "Kelley's covariation, halo & projection", "perception_attitudes_and_personality"),
        ("Attitudes, Job Satisfaction & Dissonance", "Festinger dissonance & ABC model", "perception_attitudes_and_personality"),
        ("Personality Frameworks: Big Five & MBTI", "OCEAN traits, Locus of Control & Type A/B", "perception_attitudes_and_personality"),
        ("Content Theories of Motivation", "Maslow, Herzberg, Alderfer ERG & McClelland", "motivation_theories"),
        ("Process Theories: Expectancy & Equity", "Vroom VIE, Adams Equity & Porter-Lawler", "motivation_theories"),
        ("Goal-Setting & Reinforcement Theories", "Locke-Latham SMART & Skinner schedules", "motivation_theories"),
        ("Group Development & Social Loafing", "Tuckman 5 stages & Punctuated Equilibrium", "group_dynamics_and_teams"),
        ("Team Roles, Cohesiveness & Groupthink", "Belbin roles, Janis Groupthink & risky shift", "group_dynamics_and_teams"),
        ("Power Bases & Organisational Politics", "French & Raven 5/6 bases & impression mgmt", "group_dynamics_and_teams"),
        ("Conflict Resolution & Negotiation", "Thomas-Kilmann modes & integrative bargaining", "conflict_and_negotiation"),
        ("Distributive vs Integrative Negotiation", "BATNA, ZOPA & anchoring tactics", "conflict_and_negotiation"),
        ("Organisational Culture & Schein's Levels", "Artifacts, espoused values & assumptions", "organisational_culture_and_change"),
        ("Planned Change: Lewin & Kotter", "Unfreeze-change-refreeze & 8-step change", "organisational_culture_and_change"),
        ("Resistance to Change & OD Interventions", "Force-field analysis & sensitivity training", "organisational_culture_and_change"),
        ("Learning Theories & Operant Conditioning", "Classical, operant & Bandura social learning", "learning_and_stress"),
        ("Workplace Stress, Burnout & Eustress", "GAS model, Role conflict & coping strategies", "learning_and_stress"),
        ("Emotional Intelligence & Transactional Analysis", "Goleman EQ, Ego states & Johari Window", "perception_attitudes_and_personality"),
        ("Organisational Citizenship & Engagement", "OCB dimensions & psychological contracts", "motivation_theories"),
        ("Cross-Cultural OB & Hofstede Dimensions", "Power distance, uncertainty avoidance & Masculinity", "organisational_culture_and_change"),
        ("Comprehensive OB Synthesis Mock", "Hard integrative cases across all 6 topics", "organisational_behaviour" if False else "motivation_theories"),
    ]

    pool: list[dict[str, Any]] = []

    concept_bank = [
        ("perception_attitudes_and_personality", "In Harold Kelley's Attribution Theory, an observer attributes a colleague's mistake to an **INTERNAL** cause when:", "Distinctiveness is low, Consensus is low, and Consistency is high", ["Distinctiveness is high, Consensus is high, and Consistency is high", "Distinctiveness is high, Consensus is low, and Consistency is low", "Distinctiveness is low, Consensus is high, and Consistency is low"], "Low distinctiveness (makes mistakes on many tasks), low consensus (others don't make it), and high consistency (repeats over time) point to an internal attribution."),
        ("perception_attitudes_and_personality", "Fundamental Attribution Error refers to the systematic tendency to:", "Underestimate external situational factors and overestimate internal traits when judging others' behaviour", ["Overestimate external luck when judging others' failures", "Blame external markets for our own personal failures exclusively", "Rate all subordinates equally at the midpoint"], "Observers tend to over-attribute others' behaviour to personality/dispositions while discounting situational constraints."),
        ("perception_attitudes_and_personality", "In Leon Festinger's Cognitive Dissonance Theory, an employee experiencing conflict between attitudes and behaviour is LEAST motivated to reduce dissonance when:", "The discrepancy is trivial, they had no free choice, and rewards for the behaviour are very high", ["The issue is personally important and freely chosen", "High personal accountability is public", "No external justification exists for the act"], "When external rewards are huge or choice is absent, people rationalize ('I did it for the bonus/orders'), lowering dissonance pressure."),
        ("perception_attitudes_and_personality", "Which Big Five (OCEAN) personality dimension is the strongest consistent predictor of job performance across almost all occupational groups?", "Conscientiousness", ["Extraversion", "Agreeableness", "Neuroticism"], "Meta-analytic OB studies (Barrick & Mount) establish Conscientiousness (dependability, perseverance, organization) as the strongest universal predictor of job performance."),
        ("motivation_theories", "In Victor Vroom's Expectancy Theory ($M = E \\times I \\times V$), what is 'Instrumentality'?", "The perceived probability that achieving a performance target will actually lead to promised organisational rewards", ["The belief that effort will lead to higher performance", "The emotional attractiveness of the reward to the individual", "The fairness ratio compared to a peer's pay"], "Expectancy = Effort->Performance; Instrumentality = Performance->Outcome/Reward; Valence = Value of the Outcome."),
        ("motivation_theories", "How does Alderfer's ERG Theory critically differ from Maslow's Need Hierarchy?", "ERG allows multiple needs to operate simultaneously and includes a 'Frustration-Regression' mechanism", ["ERG adds two extra levels above Self-Actualisation", "ERG forbids moving upward until lower needs are 100% satisfied", "ERG ignores interpersonal relatedness needs"], "Alderfer's Existence, Relatedness, and Growth needs can be active together, and frustration at a higher level causes regression to a lower need."),
        ("motivation_theories", "In Adams' Equity Theory, when an employee perceives **Under-reward Inequity** ($O_p/I_p < O_r/I_r$), which behavioural response restores equity?", "Reducing personal work inputs (effort/hours) or seeking a raise", ["Voluntarily working unpaid overtime to match peers", "Increasing personal inputs while lowering outcomes", "Ignoring comparison ratios completely"], "Under-reward creates anger/tension; employees restore balance by cutting inputs, negotiating higher outcomes, distorting perceptions, or quitting."),
        ("motivation_theories", "Under McClelland's Theory of Needs, individuals with a VERY HIGH need for Achievement (nAch) strongly prefer:", "Moderately challenging tasks (50/50 success odds) with personal responsibility and rapid feedback", ["Extremely risky lottery-style gambles", "Trivial guaranteed tasks with zero feedback", "Purely political authority over large teams without feedback"], "High-nAch individuals avoid both overly easy tasks (no pride) and impossible luck-based tasks, preferring moderate calculated risks with direct feedback."),
        ("group_dynamics_and_teams", "In Tuckman's Five-Stage Group Model, during which stage do intragroup conflicts over leadership, roles, and hierarchy peak before norms crystallize?", "Storming", ["Forming", "Norming", "Adjourning"], "Forming = orientation; Storming = conflict over control/roles; Norming = cohesion & norms; Performing = task execution; Adjourning = wrap-up."),
        ("group_dynamics_and_teams", "Gersick's Punctuated Equilibrium Model applies to temporary project groups and asserts that:", "Groups experience long inertia in Phase 1, undergo a sharp mid-point transition at the halfway mark, then accelerate in Phase 2", ["Teams progress smoothly through 5 rigid linear stages", "Conflict only happens on the final day before submission", "Initial meetings immediately produce peak output"], "Gersick discovered temporary task forces stay locked in initial inertia until the exact temporal midpoint triggers a major re-orientation."),
        ("group_dynamics_and_teams", "Irving Janis identified 'Groupthink' as a pathology in highly cohesive teams. Which symptom characterizes Groupthink?", "Illusion of invulnerability, self-censorship of dissent, and pressure on devil's advocates", ["Structured devil's advocacy and rigorous outside expert review", "Low group cohesiveness and excessive conflict", "Blind reliance on individual algorithms"], "Groupthink prioritizes consensus over critical appraisal via self-censorship, mindguards, stereotyping outsiders, and illusion of unanimity."),
        ("group_dynamics_and_teams", "According to French and Raven's Bases of Power, 'Referent Power' stems from:", "Admiration, personal charisma, and followers' desire to identify with the leader", ["Formal title in the hierarchy", "Control over bonuses and promotions", "Possession of rare technical expertise"], "Legitimate = title; Reward/Coercive = incentives/punishments; Expert = skill; Referent = personal respect/charisma."),
        ("conflict_and_negotiation", "In the Thomas-Kilmann Conflict Mode Instrument, which style combines **High Assertiveness** and **High Cooperativeness**?", "Collaborating", ["Competing", "Compromising", "Accommodating"], "Collaborating seeks a win-win integrative outcome (high assertiveness + high cooperativeness); Compromising is moderate on both."),
        ("conflict_and_negotiation", "In Integrative vs Distributive bargaining, what does **ZOPA** represent?", "The Zone of Possible Agreement where the buyer's maximum willingness-to-pay exceeds the seller's reservation price", ["The zero-sum profit allocated to the mediator", "The legal penalty for breaking a contract", "The best alternative outside the current negotiation (BATNA)"], "ZOPA is the overlap range between Seller's minimum reservation price and Buyer's maximum ceiling; BATNA is the fallback option if no deal occurs."),
        ("organisational_culture_and_change", "In Edgar Schein's three-level model of Organisational Culture, what sits at the deepest, unconscious, taken-for-granted core?", "Basic Underlying Assumptions", ["Visible Artifacts and Dress Codes", "Espoused Values and Mission Statements", "Annual Newsletter Slogans"], "Schein's layers move from surface Artifacts -> Espoused Values -> deepest unconscious Basic Underlying Assumptions."),
        ("organisational_culture_and_change", "Kurt Lewin's Force-Field Analysis recommends overcoming resistance to change primarily by:", "Weakening restraining forces (fears, rigid rules) rather than only pushing driving forces harder", ["Increasing driving forces while ignoring restraining forces", "Bypassing middle management completely", "Threatening immediate layoffs for slow adopters"], "Pushing driving forces alone intensifies counter-resistance; reducing restraining forces lowers tension and moves equilibrium smoothly."),
        ("learning_and_stress", "In B.F. Skinner's Operant Conditioning, which reinforcement schedule produces the HIGHEST steady rate of response and greatest resistance to extinction?", "Variable-Ratio schedule", ["Fixed-Interval schedule", "Continuous reinforcement every time", "Fixed-Ratio schedule"], "Variable-Ratio schedules (unpredictable number of responses per reward, like sales commissions/bonuses) produce high, steady effort and slow extinction."),
        ("learning_and_stress", "In the Johari Window model, feedback from peers and superiors primarily shrinks which quadrant while expanding the Open (Arena) area?", "Blind Spot", ["Hidden (Facade)", "Unknown", "Closed Core"], "Soliciting feedback reveals things others see about us that we don't see ourselves (shrinking the Blind Spot); self-disclosure shrinks the Hidden area."),
        ("learning_and_stress", "In Eric Berne's Transactional Analysis, 'Crossed Transactions' occur when:", "The respondent replies from an unexpected ego state (e.g., Adult-to-Adult stimulus receives a Parent-to-Child reply), halting communication", ["Both speakers stay strictly in Parent-Parent mode", "A hidden psychological ulterior message agrees with the surface message", "Adult-to-Adult logic resolves a task issue"], "Crossed transactions break the parallel stimulus-response lines and derail productive dialogue until an ego state shifts."),
        ("organisational_culture_and_change", "In Geert Hofstede's cultural dimensions, a society scoring HIGH on 'Uncertainty Avoidance' tends to exhibit:", "Strong preference for formal rules, job security, and intolerance of ambiguous change", ["High comfort with unstructured startups and frequent job hopping", "Complete disregard for SOPs and written contracts", "Low power distance and extreme individualism"], "High Uncertainty Avoidance cultures reduce anxiety through strict rules, standardized procedures, and long-term employment."),
    ]
    for idx, (topic, stem, ans, dist, expl) in enumerate(concept_bank):
        pool.append(mcq_single(f"TMP-OB-{idx}", topic, stem, ans, dist, expl))

    # Vroom Expectancy (M = E * I * V) numericals!
    vie_cases = [
        (0.8, 0.75, 10), (0.9, 0.6, 8), (0.7, 0.8, 10), (0.85, 0.8, 5),
        (0.6, 0.9, 10), (0.75, 0.8, 12), (0.9, 0.7, 10), (0.65, 0.8, 10),
        (0.8, 0.85, 10), (0.5, 0.9, 12),
    ]
    for i, (e, inst, v) in enumerate(vie_cases):
        m = round(e * inst * v, 2)
        pool.append(numeric_q(
            f"NUM-VIE-{i}",
            "motivation_theories",
            f"Under Vroom's Expectancy Model ($M = E \\times I \\times V$), a manager estimates Expectancy $E = {e}$, Instrumentality $I = {inst}$, and Reward Valence $V = {v}$. Compute the resulting **Motivational Force ($M$)**.",
            m,
            f"$M = E \\times I \\times V = {e} \\times {inst} \\times {v} = {m}$.",
            tolerance=0.01,
        ))

    # Multi-select OB bank
    ob_multi = [
        ("motivation_theories", "Which factors are classified by Herzberg as **Motivators** (Satisfiers) rather than Hygiene factors?", ["Achievement and Recognition", "Responsibility and Advancement", "The Work Itself"], ["Company Policy and Base Salary"], "Achievement, Recognition, Responsibility, Advancement, and Work Itself are Motivators; Company Policy, Salary, and Supervision are Hygiene factors."),
        ("perception_attitudes_and_personality", "Which perceptual shortcuts frequently distort performance appraisals?", ["Halo Effect and Horns Effect", "Contrast Error and Stereotyping", "Selective Perception and Projection"], ["Zero-Base Variance Analysis"], "Halo/Horns, Contrast Error, Stereotyping, Selective Perception, and Projection are classic perceptual biases in appraisal."),
        ("group_dynamics_and_teams", "Which factors help mitigate 'Social Loafing' in large project teams?", ["Making individual contributions clearly identifiable", "Keeping team sizes compact and fostering shared accountability", "Linking a portion of rewards to individual output"], ["Eliminating all individual performance tracking"], "Identifiability, smaller team size, peer accountability, and individual-linked rewards curb social loafing (Ringelmann effect)."),
        ("organisational_culture_and_change", "Which steps appear in John Kotter's 8-Step Change Model?", ["Establish a sense of urgency and form a guiding coalition", "Generate short-term wins and anchor changes in culture"], ["Freeze operational communication until Phase 8", "Skip vision communication to avoid debate"], "Kotter's 8 steps include urgency, guiding coalition, vision, communicating vision, empowering action, short-term wins, consolidating gains, and anchoring in culture."),
    ]
    for i, (topic, stem, ok, bad, expl) in enumerate(ob_multi):
        pool.append(mcq_multi(f"MUL-OB-{i}", topic, stem, ok, bad, expl))

    scenarios = [
        ("perception_attitudes_and_personality", [
            ("Halo Effect", "Allowing a candidate's stellar communication skills to inflate ratings on analytical and technical criteria", "Halo Effect", "Contrast Effect", "Horn Effect", "Self-Serving Bias"),
            ("Self-Serving Bias", "Crediting personal brilliance for closing a deal while blaming market recession for missed quotas", "Self-Serving Bias", "Fundamental Attribution Error", "Selective Perception", "Central Tendency"),
            ("Locus of Control (Internal)", "Believing career outcomes depend on one's own effort and preparation rather than luck or fate", "Internal Locus of Control", "External Locus of Control", "High Machiavellianism", "Role Ambiguity"),
            ("Emotional Labour (Surface Acting)", "Displaying cheerful smiles to irate airline passengers while internally feeling frustrated", "Surface Acting (Emotional Dissonance)", "Deep Empathy", "Cognitive Reappraisal", "Intrinsic Motivation"),
            ("Pygmalion Effect", "High expectations set by a mentor causing trainees to rise and deliver superior performance", "Pygmalion Effect", "Golem Effect", "Social Loafing", "Groupthink"),
            ("Contrast Effect", "Evaluating an average interviewee unfairly low solely because they followed an extraordinary candidate", "Contrast Effect", "Halo Effect", "Recency Bias", "Projection"),
            ("Projection Bias", "An unethical manager assuming all peers are equally manipulative and untrustworthy", "Projection", "Stereotyping", "Pygmalion Effect", "Cognitive Consistency"),
        ]),
        ("motivation_theories", [
            ("Job Characteristics Model (Hackman-Oldham)", "Skill variety, task identity, and task significance jointly driving 'Experienced Meaningfulness of Work'", "Experienced Meaningfulness of Work", "Knowledge of Actual Results", "Pay-for-Presence", "Hygiene Maintenance"),
            ("Self-Determination Theory (Deci & Ryan)", "External cash bribes undermining pre-existing intrinsic enjoyment of a creative hobby (Cognitive Evaluation)", "Overjustification / Crowding-Out Effect", "Hawthorne Uplift", "Equity Restoration", "ERG Progression"),
            ("Negative Reinforcement", "Removing an annoying weekly status audit once a sales rep consistently meets targets", "Negative Reinforcement", "Punishment", "Extinction", "Positive Reinforcement"),
            ("Extinction (Operant)", "Withholding laughter and attention from a disruptive clowning employee until the behaviour stops", "Extinction", "Positive Reinforcement", "Continuous Reward", "Variable Interval"),
            ("Procedural Justice", "Employees accepting a modest bonus cut calmly because the allocation rules were transparent and unbiased", "Procedural Justice", "Distributive Injustice", "External Equity", "Machiavellianism"),
            ("Interactional Justice", "Treating a downsized employee with dignity, respect, and honest explanation during termination", "Interactional Justice", "Distributive Justice", "Retributive Sanction", "Instrumentality"),
        ]),
        ("group_dynamics_and_teams", [
            ("Risky Shift / Group Polarization", "A committee reaching a far more aggressive investment decision after discussion than individuals wanted alone", "Group Polarization (Risky Shift)", "Social Loafing", "Nominal Consensus", "De-individuation"),
            ("Cohesiveness + High Performance Norms", "High team spirit combined with ambitious quality norms yielding the highest possible productivity", "Maximum Productivity", "Minimum Productivity", "Severe Social Loafing", "Mandatory Conflict"),
            ("Belbin's Completer-Finisher", "The team member who obsessively checks deliverables for errors and ensures deadlines are met", "Completer-Finisher", "Plant", "Resource Investigator", "Shaper"),
            ("Impression Management (Ingratiation)", "Flattering a decision-maker and conforming to their opinions to gain favourable assignment", "Ingratiation", "Whistle-blowing", "Coercive Power", "Task Conflict"),
        ]),
        ("conflict_and_negotiation", [
            ("Task vs Relationship Conflict", "Low-to-moderate debate over product design ideas that sparks innovation without personal hostility", "Functional Task Conflict", "Dysfunctional Relationship Conflict", "Zero-Sum Bargaining", "Avoidance"),
            ("BATNA", "Having a competing firm's signed job offer in hand while negotiating salary with a prospective employer", "Strong BATNA", "Weak ZOPA", "Fixed-Pie Bias", "Arbitration Award"),
            ("Mediation vs Arbitration", "A neutral third party facilitating voluntary settlement without authority to impose a binding verdict", "Mediation", "Binding Arbitration", "Conciliatory Dictate", "Distributive Ultimatum"),
            ("Avoiding Style", "Stepping back temporarily when tempers are hot and the issue is trivial compared to core goals", "Avoiding", "Competing", "Collaborating", "Forcing"),
        ]),
        ("organisational_culture_and_change", [
            ("Strong vs Weak Culture", "High consensus and intensity around core values reducing formal rulebooks and lowering turnover", "Strong Organisational Culture", "Cultural Vacuum", "Subculture Fragmentation", "Organic Decay"),
            ("Action Research Model", "Iterative diagnosis, data feedback to employees, action planning, and re-evaluation in OD", "Action Research", "Appreciative Inquiry", "Unilateral Restructuring", "T-Group Isolation"),
            ("Appreciative Inquiry", "Discovering what an organisation already does best (4-D cycle: Discovery, Dream, Design, Destiny) instead of fixing deficits", "Appreciative Inquiry", "Force-Field Freezing", "Zero-Base Budgeting", "Distributive Auditing"),
            ("Socialisation (Metamorphosis)", "A new hire internalizing company norms and performing smoothly after orientation and encounter stages", "Metamorphosis Stage", "Pre-arrival Stage", "Encounter Shock", "Exit Stage"),
        ]),
        ("learning_and_stress", [
            ("General Adaptation Syndrome (Selye)", "Progressing through Alarm, Resistance, and Exhaustion under prolonged unmitigated workplace pressure", "General Adaptation Syndrome", "Cognitive Dissonance", "Social Learning Cycle", "Operant Extinction"),
            ("Role Conflict vs Role Ambiguity", "Receiving contradictory demands simultaneously from a client manager and an internal compliance head", "Role Conflict", "Role Ambiguity", "Role Overload", "Eustress"),
            ("Self-Efficacy (Bandura)", "An employee's strong task-specific belief in their capability to execute a challenging sales pitch", "High Self-Efficacy", "External Locus", "Learned Helplessness", "Type-A Hostility"),
            ("Challenge vs Hindrance Stressors", "Tight project scope that energizes growth (Challenge) vs red-tape office politics that drain morale (Hindrance)", "Challenge vs Hindrance Stressors", "Eustress Extinction", "Surface Acting", "Positive Punishment"),
        ]),
    ]
    ctxs = [
        "in a fast-paced software engineering team",
        "within a regional FMCG sales division",
        "at a multi-specialty hospital",
        "in a global shared-services centre",
        "during an agile product launch",
        "inside a commercial bank branch network",
        "at an automotive R&D studio",
        "in an airline cabin-crew unit",
        "within an e-commerce customer support hub",
        "at a mid-tier consulting firm",
        "during a union-management settlement",
        "in a university placement cell",
    ]
    c_idx = 0
    while len(pool) < 400:
        for topic_code, items in scenarios:
            for label, desc, ans, d1, d2, d3 in items:
                if len(pool) >= 400:
                    break
                ctx = ctxs[c_idx % len(ctxs)]
                c_idx += 1
                stem = f"OB Case #{c_idx:03d} ({label}): Observed {ctx} — {desc[0].lower() + desc[1:]}. Which OB construct explains this phenomenon?"
                pool.append(mcq_single(f"SC-OB-{c_idx}", topic_code, stem, ans, [d1, d2, d3], f"In Organisational Behaviour, {desc[0].lower() + desc[1:]} illustrates **{ans}**."))
            if len(pool) >= 400:
                break

    return build_20_sets_for_subject("BBA-OB", "organisational_behaviour", specs, pool[:400])


def _business_economics_sets() -> list[dict[str, Any]]:
    specs = [
        ("Demand, Supply & Market Equilibrium", "Shifts, price ceilings/floors & deadweight loss", "demand_supply_and_elasticity"),
        ("Price, Income & Cross Elasticity", "Arc/point elasticity & total revenue test", "demand_supply_and_elasticity"),
        ("Cardinal vs Ordinal Utility & Indifference", "MRS, budget constraint & Slutsky/Hicks", "demand_supply_and_elasticity"),
        ("Production Functions & Returns to Scale", "Law of variable proportions & isoquants", "production_and_cost"),
        ("Short-Run & Long-Run Cost Curves", "MC, AC, AVC, shut-down & envelope curve", "production_and_cost"),
        ("Break-Even & Cost-Output Relations", "BEP, margin of safety & economies of scope", "production_and_cost"),
        ("Perfect Competition Pricing & Equilibrium", "P=MR=MC & zero economic profit", "market_structures"),
        ("Monopoly, Lerner Index & Price Discrimination", "Degrees 1, 2, 3 & deadweight welfare loss", "market_structures"),
        ("Monopolistic Competition & Excess Capacity", "Chamberlin model & non-price competition", "market_structures"),
        ("Oligopoly: Kinked Demand, Cournot & Cartels", "Sweezy model, prisoner's dilemma & Nash", "market_structures"),
        ("National Income Accounting (GDP/GNP/NNP)", "Factor cost vs market price & GDP deflator", "national_income_and_growth"),
        ("Keynesian Multiplier & Consumption Function", "MPC, MPS, balanced budget & tax multipliers", "national_income_and_growth"),
        ("Economic Growth Models & Development", "Solow, Harrod-Domar & human capital", "national_income_and_growth"),
        ("Money Supply, High-Powered Money & Multiplier", "M1/M3, CRR & credit creation", "money_banking_and_inflation"),
        ("Central Banking & Monetary Policy Tools", "Repo, OMO, SDF, MSF & liquidity trap", "money_banking_and_inflation"),
        ("Inflation: Demand-Pull, Cost-Push & Phillips", "Stagflation, core CPI & Fisher equation", "money_banking_and_inflation"),
        ("IS-LM Framework & Fiscal-Monetary Mix", "Crowding out & monetary effectiveness", "business_cycles_and_policy"),
        ("Business Cycles & Leading Indicators", "Expansion, peak, recession, trough & Kondratieff", "business_cycles_and_policy"),
        ("Open-Economy Macro & Mundell-Fleming", "Exchange regimes, trilemma & BoP parity", "business_cycles_and_policy"),
        ("Comprehensive Business Economics Mock", "Hard numericals & micro-macro synthesis", "demand_supply_and_elasticity"),
    ]

    pool: list[dict[str, Any]] = []

    # 1. Exact Elasticity & Revenue numericals
    for p1, q1, p2, q2 in [
        (100, 500, 120, 420), (80, 400, 60, 540), (50, 1000, 55, 850), (200, 300, 180, 345),
        (40, 800, 50, 560), (150, 200, 120, 260), (60, 600, 75, 420), (120, 500, 90, 700),
        (25, 400, 30, 300), (90, 300, 108, 225), (250, 160, 200, 220), (400, 100, 440, 85),
    ]:
        # Point elasticity at (p1, q1): |((q2-q1)/q1) / ((p2-p1)/p1)|
        ed = round(abs(((q2 - q1) / q1) / ((p2 - p1) / p1)), 2)
        pool.append(numeric_q(
            f"NUM-BE-ED-{p1}-{q1}",
            "demand_supply_and_elasticity",
            f"When a firm changes its price from ₹{p1} to ₹{p2}, quantity demanded moves from {q1} units to {q2} units. Compute the absolute **point price elasticity of demand ($|E_d|$)** at the initial price ₹{p1} (rounded to 2 decimal places).",
            ed,
            f"$|E_d| = \\left|\\frac{{\\Delta Q / Q_1}}{{\\Delta P / P_1}}\\right| = \\left|\\frac{{({q2}-{q1})/{q1}}}{{({p2}-{p1})/{p1}}}\\right| = {ed}$.",
            tolerance=0.02,
        ))

    # 2. Monopoly MR = P(1 - 1/|e|) and Lerner Index = 1/|e|
    for p, ed in [(100, 2.0), (120, 3.0), (150, 2.5), (200, 4.0), (90, 1.5), (240, 3.0), (180, 2.0), (300, 5.0), (160, 4.0), (210, 3.0)]:
        mr = round(p * (1 - 1.0 / ed), 2)
        lerner = round(1.0 / ed, 3)
        pool.append(numeric_q(
            f"NUM-BE-MR-{p}-{ed}",
            "market_structures",
            f"A profit-maximising monopolist charges price $P = ₹{p}$ where the point price elasticity of demand is $|E_d| = {ed}$. What is the monopolist's **Marginal Revenue (MR)** in ₹?",
            mr,
            f"Using Amoroso-Robinson relation $MR = P\\left(1 - \\frac{{1}}{{|E_d|}}\\right) = {p}(1 - 1/{ed}) = ₹{mr}$.",
            tolerance=0.05,
            unit="₹",
        ))
        pool.append(numeric_q(
            f"NUM-BE-LERNER-{p}-{ed}",
            "market_structures",
            f"At the profit-maximising equilibrium of a monopoly charging $P = ₹{p}$ with demand elasticity $|E_d| = {ed}$, what is the **Lerner Index of Monopoly Power** $(P - MC)/P$?",
            lerner,
            f"At $MR = MC$, Lerner Index $L = \\frac{{P - MC}}{{P}} = \\frac{{1}}{{|E_d|}} = \\frac{{1}}{{{ed}}} = {lerner}$.",
            tolerance=0.005,
        ))

    # 3. Keynesian Multiplier, Tax Multiplier, Balanced Budget Multiplier
    for mpc in [0.5, 0.6, 0.75, 0.8, 0.85, 0.9, 0.65, 0.7]:
        k_inv = round(1.0 / (1.0 - mpc), 2)
        k_tax = round(-mpc / (1.0 - mpc), 2)
        pool.append(numeric_q(
            f"NUM-BE-KM-{mpc}",
            "national_income_and_growth",
            f"In a closed two-sector Keynesian economy with Marginal Propensity to Consume ($MPC$) = {mpc}, calculate the **Investment (Spending) Multiplier**.",
            k_inv,
            f"Investment Multiplier $k = \\frac{{1}}{{1 - MPC}} = \\frac{{1}}{{1 - {mpc}}} = {k_inv}$.",
            tolerance=0.02,
        ))
        pool.append(numeric_q(
            f"NUM-BE-KT-{mpc}",
            "national_income_and_growth",
            f"If an economy has $MPC = {mpc}$ and lump-sum taxes increase by ₹100 Crore (holding government spending constant), by how many ₹ Crores does equilibrium income fall (enter magnitude as a positive number)?",
            round(abs(k_tax) * 100, 2),
            f"Tax Multiplier $k_T = \\frac{{-MPC}}{{1 - MPC}} = {k_tax}$. Income change = ${abs(k_tax)} \\times 100 = ₹{round(abs(k_tax)*100, 2)}$ Crore.",
            tolerance=0.5,
            unit="₹ Cr",
        ))

    # 4. Break-even & Cost numericals: TC = FC + aQ + bQ^2 or FC/(P-VC)
    for fc, p, vc in [
        (50000, 120, 70), (120000, 250, 150), (80000, 90, 50), (200000, 500, 300),
        (90000, 150, 90), (150000, 300, 180), (60000, 80, 50), (240000, 400, 240),
    ]:
        bep = round(fc / (p - vc), 2)
        pool.append(numeric_q(
            f"NUM-BE-BEP-{fc}-{p}",
            "production_and_cost",
            f"A manufacturing unit incurs Fixed Cost = ₹{fc:,}, Variable Cost = ₹{vc}/unit, and sells at ₹{p}/unit. Compute the **Break-Even Quantity (units)**.",
            bep,
            f"$BEP = \\frac{{FC}}{{P - VC}} = \\frac{{{fc}}}{{{p} - {vc}}} = {bep}$ units.",
            tolerance=0.05,
            unit="units",
        ))

    # 5. Cournot Duopoly numericals: P = a - bQ, MC = c => q* = (a-c)/(3b), Q* = 2(a-c)/(3b)
    for a, b, c in [(120, 1, 30), (150, 2, 30), (180, 1, 60), (210, 3, 30), (100, 1, 10), (240, 2, 60)]:
        q_each = round((a - c) / (3 * b), 2)
        p_cournot = round(a - b * (2 * q_each), 2)
        pool.append(numeric_q(
            f"NUM-BE-COUR-{a}-{b}-{c}",
            "market_structures",
            f"Two symmetric Cournot duopolists face market demand $P = {a} - {b}(q_1 + q_2)$ with identical constant marginal cost $MC = ₹{c}$. Compute each firm's equilibrium output $q_1^* = q_2^*$ (units).",
            q_each,
            f"In symmetric Cournot duopoly, $q^* = \\frac{{a - c}}{{3b}} = \\frac{{{a} - {c}}}{{3({b})}} = {q_each}$ units (market price $P^* = ₹{p_cournot}$).",
            tolerance=0.05,
            unit="units",
        ))

    # 6. Money Multiplier: (1 + c) / (c + r) or 1 / CRR
    for crr in [4, 5, 8, 10, 12.5, 20]:
        mm = round(100.0 / crr, 2)
        pool.append(numeric_q(
            f"NUM-BE-MM-{crr}",
            "money_banking_and_inflation",
            f"Assuming zero excess reserves and zero currency drain ($c = 0$), if the Central Bank fixes Cash Reserve Ratio ($CRR$) at {crr}%, what is the simple **Money Multiplier**?",
            mm,
            f"Simple Deposit/Money Multiplier $= \\frac{{1}}{{CRR}} = \\frac{{1}}{{{crr}/100}} = {mm}$.",
            tolerance=0.02,
        ))

    # 7. Conceptual & Micro/Macro hard MCQs
    econ_concepts = [
        ("demand_supply_and_elasticity", "For a Giffen Good, which combination of Income Effect and Substitution Effect explains an upward-sloping demand curve?", "Negative Income Effect outweighs the negative Substitution Effect", ["Positive Income Effect outweighs Substitution Effect", "Substitution Effect is positive while Income Effect is zero", "Both Income and Substitution Effects are zero"], "For a Giffen good (strongly inferior), a price drop raises real income so much that consumers buy less of it, outweighing the substitution toward it."),
        ("demand_supply_and_elasticity", "At the midpoint of a linear downward-sloping demand curve $P = a - bQ$, the Price Elasticity of Demand ($|E_d|$) is:", "Exactly 1 (Unitary Elastic), where Total Revenue is maximized", ["Zero (Perfectly Inelastic)", "Infinity (Perfectly Elastic)", "Less than 1 (Inelastic)"], "Along a linear demand curve, $|E_d| > 1$ above the midpoint, $|E_d| = 1$ at the exact midpoint (max TR), and $|E_d| < 1$ below."),
        ("production_and_cost", "Which statement accurately describes the relationship between Marginal Cost (MC) and Average Total Cost (ATC)?", "MC intersects ATC from below at the exact minimum point of ATC", ["ATC reaches its minimum when MC is at its maximum", "MC always lies above ATC whenever ATC is falling", "AFC increases steadily as output expands"], "When $MC < ATC$, ATC falls; when $MC > ATC$, ATC rises; thus MC cuts ATC at ATC's minimum."),
        ("production_and_cost", "In the Law of Variable Proportions, why does a rational producer operate strictly in **Stage II (Diminishing Returns)**?", "In Stage I AP is rising (underutilized fixed input) and in Stage III MP is negative (overcrowding)", ["In Stage II Marginal Product is negative", "Stage I maximizes total output at zero labour", "Stage III yields increasing returns to scale"], "Stage I has rising AP (worth adding variable inputs); Stage III has negative MP; Stage II (between max AP and MP=0) is the economic stage."),
        ("market_structures", "In Paul Sweezy's Kinked Demand Curve model of Oligopoly, why do prices stay rigid even under moderate MC shifts?", "Rivals match price cuts (inelastic lower segment) but ignore price hikes (elastic upper segment), creating a vertical gap in MR", ["Firms operate under strict government price ceilings", "Demand is perfectly vertical everywhere", "Oligopolists never experience marginal cost changes"], "The kink at current price creates a discontinuity (vertical gap) in the MR curve; MC shifts within that gap leave optimal P and Q unchanged."),
        ("market_structures", "Third-Degree Price Discrimination is profitable ONLY when a monopolist can:", "Segment buyers with different price elasticities and prevent arbitrage/resale, charging higher price to the less elastic group", ["Charge identical prices across all segments", "Sell to perfectly competitive buyers with infinite elasticity", "Allow frictionless resale between segments"], "Third-degree discrimination requires market segmentation, no arbitrage, and distinct elasticities (charging higher P where $|E_d|$ is lower)."),
        ("national_income_and_growth", "To convert Gross Domestic Product at Market Price ($GDP_{MP}$) to Net National Product at Factor Cost ($NNP_{FC}$, National Income), one must:", "Add Net Factor Income from Abroad (NFIA), subtract Depreciation, and subtract Net Indirect Taxes", ["Subtract NFIA, add Depreciation, and add Indirect Taxes", "Add Subsidies and add Depreciation", "Subtract Exports and add Imports"], "$NNP_{FC} = GDP_{MP} + NFIA - \\text{Depreciation} - (\\text{Indirect Taxes} - \\text{Subsidies})$."),
        ("national_income_and_growth", "Which transaction IS included in India's current-year GDP calculation?", "Brokerage commission earned by a dealer on selling a pre-owned apartment", ["Sale proceeds of a 5-year-old second-hand car", "Transfer pension paid to a retired citizen", "Purchase of secondary-market equity shares on NSE"], "Only current-year value-added services (like broker commissions) count in GDP; second-hand goods, transfers, and pure financial asset trades are excluded."),
        ("money_banking_and_inflation", "In Keynes's Liquidity Trap, the LM curve becomes horizontal because:", "Interest rates are so low that everyone expects bond prices to fall, making speculative money demand infinitely elastic", ["Investment is infinitely sensitive to interest rates", "Central banks enforce 100% CRR", "Velocity of money approaches infinity"], "At rock-bottom interest rates in a liquidity trap, expansionary monetary policy fails to lower rates further because the public hoards cash."),
        ("money_banking_and_inflation", "Under the Fisher Equation ($i \\approx r + \\pi^e$), if nominal interest rate is 9% and expected inflation rises from 4% to 6% while real rate stays constant, nominal rate adjusts to:", "11%", ["7%", "15%", "5%"], "Real rate $r = 9\\% - 4\\% = 5\\%$. With $\\pi^e = 6\\%$, nominal rate $i = 5\\% + 6\\% = 11\\%$."),
        ("business_cycles_and_policy", "'Crowding Out' occurs when:", "Expansionary deficit-financed government borrowing drives up real interest rates and reduces private investment", ["Lower taxes stimulate private R&D spending", "Central bank OMO purchases crash bond yields", "Higher exports appreciate the domestic currency during a surplus"], "Heavy fiscal borrowing raises money demand and interest rates, partially crowding out interest-sensitive private capital formation."),
        ("business_cycles_and_policy", "In the Mundell-Fleming model under **Floating Exchange Rates and Perfect Capital Mobility**, which policy is MOST powerful for raising output?", "Monetary policy (via interest-rate cut -> capital outflow -> currency depreciation -> higher net exports)", ["Fiscal policy alone without monetary accommodation", "Raising tariffs indefinitely", "Fixing CRR at 50%"], "Under floating rates and high capital mobility, fiscal expansion appreciates the currency and crowds out net exports, whereas monetary expansion depreciates the currency and boosts net exports."),
    ]
    for idx, (topic, stem, ans, dist, expl) in enumerate(econ_concepts):
        pool.append(mcq_single(f"TMP-BE-{idx}", topic, stem, ans, dist, expl))

    econ_multi = [
        ("demand_supply_and_elasticity", "Which statements accurately characterize **Indifference Curves** for normal two-good preferences?", ["They slope downward left-to-right and are convex to the origin", "Two indifference curves can never intersect"], ["Higher indifference curves represent lower utility", "MRS increases steadily as we move down along a convex curve"], "Indifference curves slope downward, are convex (diminishing MRS), never intersect, and higher curves yield higher utility."),
        ("market_structures", "Which conditions define **Perfect Competition** in the long run?", ["All firms earn zero economic (normal) profit at $P = \\min LAC$", "Firms are price-takers facing a horizontal demand curve ($P = AR = MR$)"], ["Each firm advertises aggressively to differentiate its product", "Significant entry barriers block new entrants permanently"], "Perfect competition has homogeneous products, free entry/exit, horizontal firm demand, and zero long-run economic profit."),
        ("money_banking_and_inflation", "Which tools represent **Qualitative (Selective) Credit Controls** of a Central Bank rather than Quantitative tools?", ["Margin requirements and Consumer credit regulation", "Moral suasion and Direct credit rationing"], ["Bank Rate and Cash Reserve Ratio (CRR)", "Open Market Operations (OMO)"], "Quantitative tools (CRR, SLR, Repo, OMO) affect overall credit volume; Qualitative tools (margins, moral suasion, rationing) channel credit direction."),
        ("business_cycles_and_policy", "Which indicators typically serve as **Leading Indicators** of a business cycle turning point?", ["Stock market equity indices and new building permits", "Average weekly manufacturing hours and new capital-goods orders"], ["Unemployment rate (which lags recovery)", "Historical corporate tax collections"], "Stock prices, building permits, new orders, and weekly hours lead cycles; unemployment rate is a classic lagging indicator."),
    ]
    for idx, (topic, stem, ok, bad, expl) in enumerate(econ_multi):
        pool.append(mcq_multi(f"MUL-BE-{idx}", topic, stem, ok, bad, expl))

    # Fill to 400 with distinct applied micro/macro scenarios
    econ_scenarios = [
        ("demand_supply_and_elasticity", "Cross-Price Elasticity > 0", "A 10% hike in coffee prices triggers a 6% surge in tea demand ($E_{xy} = +0.6$)", "Substitute Goods", "Complementary Goods", "Giffen Goods", "Veblen Prestige Goods"),
        ("demand_supply_and_elasticity", "Cross-Price Elasticity < 0", "A 15% rise in printer prices reduces ink-cartridge demand by 9% ($E_{xy} = -0.6$)", "Complementary Goods", "Substitute Goods", "Inferior Goods", "Unrelated Goods"),
        ("demand_supply_and_elasticity", "Income Elasticity > 1", "A 10% rise in household income leads to a 18% jump in luxury wellness spending ($E_y = +1.8$)", "Luxury (Superior) Good", "Necessity Good", "Inferior Good", "Giffen Good"),
        ("demand_supply_and_elasticity", "Binding Price Ceiling", "Setting a maximum rent cap strictly below equilibrium rent causing persistent housing shortages and queues", "Binding Price Ceiling", "Binding Price Floor", "Pareto Equilibrium", "Consumer Surplus Tax"),
        ("production_and_cost", "Economies of Scope", "Producing laptops and tablets jointly on shared R&D and logistics at lower cost than two standalone firms", "Economies of Scope", "Diseconomies of Scale", "Sunk Cost Fallacy", "Diminishing Marginal Utility"),
        ("production_and_cost", "Shut-Down Rule (Short Run)", "A firm temporarily continuing production even at a net accounting loss because $P > AVC$, covering part of fixed cost", "Continue operating in short run ($P > AVC$)", "Shut down immediately whenever $P < ATC$", "Declare permanent bankruptcy", "Raise fixed costs"),
        ("production_and_cost", "Increasing Returns to Scale", "Doubling all capital and labour inputs causes physical output to grow by 140% (sum of Cobb-Douglas exponents > 1)", "Increasing Returns to Scale", "Decreasing Returns to Scale", "Constant Returns to Scale", "Negative Marginal Product"),
        ("market_structures", "First-Degree Price Discrimination", "Charging each individual buyer their exact maximum reservation price, capturing 100% of consumer surplus", "First-Degree (Perfect) Discrimination", "Second-Degree Block Pricing", "Third-Degree Segmentation", "Predatory Dumping"),
        ("market_structures", "Second-Degree Price Discrimination", "Offering electricity slabs or bulk-pack discounts based on quantity consumed rather than buyer identity", "Second-Degree Price Discrimination", "First-Degree Discrimination", "Monopsony Exploitation", "Limit Pricing"),
        ("market_structures", "Monopsony Power", "A single dominant factory in a remote town depressing local wages below workers' marginal revenue product", "Monopsony", "Pure Monopoly", "Bertrand Equilibrium", "Perfect Mobility"),
        ("national_income_and_growth", "Okun's Law", "Empirical inverse link showing a 1% rise in cyclical unemployment associates with ~2% shortfall in GDP below potential", "Okun's Law", "Say's Law", "Gresham's Law", "Engel's Law"),
        ("national_income_and_growth", "Paradox of Thrift", "Simultaneous surge in household saving during a slump reducing aggregate demand and shrinking total equilibrium income", "Paradox of Thrift", "Ricardian Equivalence", "Crowding-In Effect", "Quantity Theory"),
        ("money_banking_and_inflation", "Gresham's Law", "Overvalued 'bad' money driving undervalued 'good' commodity money out of circulation into hoarding", "Gresham's Law", "Fisher Effect", "Phillips Trade-off", "Okun's Law"),
        ("money_banking_and_inflation", "Cost-Push Stagflation", "An oil supply shock simultaneously raising headline inflation and contracting real GDP alongside higher unemployment", "Cost-Push Stagflation", "Demand-Pull Boom", "Deflationary Spiral", "Liquidity Surplus"),
        ("business_cycles_and_policy", "Automatic Stabilizers", "Progressive income taxes and unemployment benefits dampening recessions without needing new parliamentary legislation", "Automatic Fiscal Stabilizers", "Discretionary Monetary Lags", "Balanced Budget Multiplier", "Quantitative Tightening"),
        ("business_cycles_and_policy", "Phillips Curve (Long Run)", "Vertical LRPC at NAIRU implying monetary inflation cannot permanently keep unemployment below the natural rate", "Vertical Long-Run Phillips Curve (NAIRU)", "Permanent Inflation-Jobs Tradeoff", "Keynesian Liquidity Trap", "Cournot Duopoly"),
    ]
    ctxs = [
        "in India's urban consumer goods market",
        "across an industrial manufacturing cluster",
        "in a fast-growing digital services economy",
        "during a quarterly RBI macro policy briefing",
        "in an airline and telecom duopoly analysis",
        "within an export-led manufacturing corridor",
        "in a commercial real-estate and credit cycle",
        "during a post-pandemic demand recovery",
        "in an agricultural commodities market",
        "within a fintech lending ecosystem",
        "in an electricity and utilities market",
        "during a fiscal budget impact study",
        "in a smartphone hardware supply chain",
        "within an emerging-market currency shock",
        "in a B2B industrial chemicals segment",
        "during a retail pricing elasticity audit",
        "in a commercial banking liquidity stress test",
        "within a pharmaceutical patent market",
    ]
    c_idx = 0
    while len(pool) < 400:
        for topic_code, label, desc, ans, d1, d2, d3 in econ_scenarios:
            if len(pool) >= 400:
                break
            ctx = ctxs[c_idx % len(ctxs)]
            c_idx += 1
            stem = f"Economics Case #{c_idx:03d} ({label}): Observed {ctx} — {desc[0].lower() + desc[1:]}. Which economic principle or outcome applies?"
            pool.append(mcq_single(f"SC-BE-{c_idx}", topic_code, stem, ans, [d1, d2, d3], f"In Business Economics, {desc[0].lower() + desc[1:]} corresponds to **{ans}**."))

    return build_20_sets_for_subject("BBA-BE", "business_economics", specs, pool[:400])


def _financial_accounting_sets() -> list[dict[str, Any]]:
    specs = [
        ("Accounting Concepts, Conventions & Ind AS", "Going concern, accrual, conservatism & GAAP", "accounting_principles_and_standards"),
        ("Double-Entry Rules & Golden Principles", "Personal, real, nominal & modern classification", "accounting_principles_and_standards"),
        ("Journalising & Subsidiary Day Books", "Purchase, sales, return books & cash book", "journal_ledger_and_trial_balance"),
        ("Ledger Posting & Trial Balance Extraction", "Dr/Cr balances & limitations of trial balance", "journal_ledger_and_trial_balance"),
        ("Final Accounts: Trading & P&L Adjustments", "Gross profit, COGS & operating profit", "final_accounts_and_adjustments"),
        ("Balance Sheet & Provision Adjustments", "Bad debts, provision for doubtful debts & prepaid", "final_accounts_and_adjustments"),
        ("Depreciation: Straight-Line vs WDV", "Disposal profit/loss & retrospective changes", "depreciation_and_inventory_valuation"),
        ("Inventory Valuation: FIFO, LIFO & Weighted Avg", "NRV vs cost (AS 2 / Ind AS 2) & inflation", "depreciation_and_inventory_valuation"),
        ("Rectification of Accounting Errors", "One-sided, two-sided & suspense account", "rectification_and_reconciliation"),
        ("Bank Reconciliation Statement (BRS)", "Unpresented cheques, overdrafts & passbook", "rectification_and_reconciliation"),
        ("Bills of Exchange & Promissory Notes", "Discounting, endorsement & dishonour", "rectification_and_reconciliation"),
        ("Partnership: Profit Sharing & Goodwill", "Super-profit, capitalisation & sacrificing ratio", "partnership_and_company_accounts_basics"),
        ("Partnership: Admission, Retirement & Death", "Revaluation A/c & hidden goodwill", "partnership_and_company_accounts_basics"),
        ("Company Accounts: Issue & Forfeiture of Shares", "Pro-rata allotment, calls-in-arrears & reissue", "partnership_and_company_accounts_basics"),
        ("Capital Reserve on Reissue of Forfeited Shares", "Exact transfer computations & securities premium", "partnership_and_company_accounts_basics"),
        ("Debentures & Redemption Basics", "Discount/premium on issue & DRR", "partnership_and_company_accounts_basics"),
        ("Cash Flow vs Fund Flow Fundamentals", "Operating, investing & financing activities", "final_accounts_and_adjustments"),
        ("Accounting Ratios & Financial Statements", "Current ratio, quick ratio & inventory turnover", "final_accounts_and_adjustments"),
        ("Non-Profit & Incomplete Records Basics", "Receipts & payments vs income & expenditure", "final_accounts_and_adjustments"),
        ("Comprehensive Financial Accounting Mock", "Hard numericals & GAAP synthesis", "accounting_principles_and_standards"),
    ]

    pool: list[dict[str, Any]] = []

    # 1. Exact Depreciation numericals (SLM & WDV)
    for cost, rate, yrs in [
        (100000, 10, 3), (200000, 20, 2), (250000, 10, 3), (500000, 20, 3),
        (150000, 10, 4), (400000, 15, 2), (300000, 20, 3), (120000, 10, 3),
        (600000, 10, 2), (80000, 25, 2),
    ]:
        wdv = round(cost * ((1 - rate / 100.0) ** yrs), 2)
        slm_bv = round(cost - cost * (rate / 100.0) * yrs, 2)
        pool.append(numeric_q(
            f"NUM-FA-WDV-{cost}-{rate}-{yrs}",
            "depreciation_and_inventory_valuation",
            f"Machinery costing ₹{cost:,} is depreciated at {rate}% p.a. under the **Written-Down Value (Diminishing Balance) method** for {yrs} full years. What is its closing book value (₹) at the end of Year {yrs}?",
            wdv,
            f"Closing WDV $= {cost:,} \\times (1 - {rate}/100)^{yrs} = ₹{wdv:,.2f}$.",
            tolerance=1.0,
            unit="₹",
        ))
        pool.append(numeric_q(
            f"NUM-FA-DIFF-{cost}-{rate}-{yrs}",
            "depreciation_and_inventory_valuation",
            f"Compare Straight-Line Method ({rate}% p.a. on original cost) vs WDV ({rate}% p.a. on reducing balance) for an asset costing ₹{cost:,} after {yrs} full years. By how much (₹) does WDV closing book value exceed SLM closing book value?",
            round(wdv - slm_bv, 2),
            f"WDV closing = ₹{wdv:,.2f}; SLM closing = ₹{slm_bv:,.2f}. Difference = ₹{round(wdv - slm_bv, 2):,.2f}.",
            tolerance=1.0,
            unit="₹",
        ))

    # 2. COGS & Gross Profit numericals: COGS = Opening + Net Purchases + Direct Exp - Closing Stock
    for op, pur, pr, fr, cl in [
        (40000, 200000, 10000, 15000, 55000),
        (60000, 320000, 20000, 25000, 75000),
        (30000, 180000, 5000, 12000, 42000),
        (85000, 450000, 15000, 30000, 95000),
        (50000, 260000, 12000, 18000, 66000),
        (75000, 380000, 10000, 22000, 82000),
        (45000, 215000, 8000, 14000, 51000),
        (90000, 520000, 25000, 35000, 110000),
    ]:
        cogs = op + (pur - pr) + fr - cl
        pool.append(numeric_q(
            f"NUM-FA-COGS-{op}-{pur}",
            "final_accounts_and_adjustments",
            f"From the following ledger balances: Opening Stock = ₹{op:,}, Gross Purchases = ₹{pur:,}, Purchase Returns = ₹{pr:,}, Carriage Inwards = ₹{fr:,}, Closing Stock = ₹{cl:,}. Compute **Cost of Goods Sold (COGS)** in ₹.",
            float(cogs),
            f"$COGS = {op:,} + ({pur:,} - {pr:,}) + {fr:,} - {cl:,} = ₹{cogs:,}$.",
            unit="₹",
        ))

    # 3. Provision for Doubtful Debts numericals
    for debtors, bad_add, pct, old_prov in [
        (100000, 4000, 5, 3000),
        (250000, 10000, 5, 8000),
        (180000, 5000, 10, 12000),
        (320000, 20000, 5, 10000),
        (150000, 6000, 4, 4500),
        (210000, 10000, 6, 9000),
        (400000, 15000, 5, 14000),
        (125000, 5000, 5, 2500),
    ]:
        net_debtors = debtors - bad_add
        new_prov = round(net_debtors * pct / 100.0, 2)
        pnl_debit = round(bad_add + new_prov - old_prov, 2)
        pool.append(numeric_q(
            f"NUM-FA-PROV-{debtors}-{bad_add}",
            "final_accounts_and_adjustments",
            f"Sundry Debtors before adjustments stand at ₹{debtors:,}. Further Bad Debts to be written off = ₹{bad_add:,}. Maintain a New Provision for Doubtful Debts at {pct}% on good debtors. Existing Old Provision = ₹{old_prov:,}. What net amount (₹) is debited to the Profit & Loss Account?",
            pnl_debit,
            f"Net Debtors = {debtors:,} - {bad_add:,} = {net_debtors:,}. New Provision ({pct}%) = {new_prov:,.2f}. Net P&L Debit = Bad Debts ({bad_add:,}) + New Prov ({new_prov:,.2f}) - Old Prov ({old_prov:,}) = ₹{pnl_debit:,.2f}.",
            tolerance=0.5,
            unit="₹",
        ))

    # 4. Capital Reserve on Forfeited Shares Reissue (exact company accounts math!)
    for face, paid_per_share, forfeited_n, reissued_n, reissue_price in [
        (10, 7, 1000, 600, 8),
        (10, 6, 500, 300, 7),
        (10, 8, 800, 500, 9),
        (100, 70, 200, 150, 80),
        (10, 5, 1200, 800, 6),
        (10, 6, 1000, 400, 8),
        (100, 60, 300, 200, 75),
        (10, 7, 2000, 1500, 8),
        (10, 8, 1500, 900, 8),
        (10, 4, 1000, 500, 7),
    ]:
        discount_reissue = face - reissue_price
        cap_res = (paid_per_share - discount_reissue) * reissued_n
        pool.append(numeric_q(
            f"NUM-FA-FORF-{face}-{paid_per_share}-{reissued_n}",
            "partnership_and_company_accounts_basics",
            f"A company forfeited {forfeited_n} equity shares of ₹{face} each (on which ₹{paid_per_share} per share was paid) for non-payment of final call. Out of these, {reissued_n} shares were reissued as fully paid-up at ₹{reissue_price} per share. Compute the amount transferred to **Capital Reserve (₹)**.",
            float(cap_res),
            f"Forfeited amount per share = ₹{paid_per_share}; Reissue discount = ₹{face} - ₹{reissue_price} = ₹{discount_reissue}. Net gain per reissued share = ₹{paid_per_share - discount_reissue}. Capital Reserve = {reissued_n} × {paid_per_share - discount_reissue} = ₹{cap_res:,}.",
            unit="₹",
        ))

    # 5. Partnership Goodwill (Super Profit Method) & Sacrificing Ratio
    for cap_emp, nrr, avg_profit, yrs_pur in [
        (500000, 10, 80000, 3), (800000, 12, 140000, 2), (1000000, 10, 160000, 4),
        (400000, 15, 95000, 3), (600000, 10, 110000, 3), (1200000, 12, 200000, 2),
    ]:
        normal_profit = cap_emp * nrr / 100.0
        super_profit = avg_profit - normal_profit
        gw = round(super_profit * yrs_pur, 2)
        pool.append(numeric_q(
            f"NUM-FA-GW-{cap_emp}-{avg_profit}",
            "partnership_and_company_accounts_basics",
            f"A firm has Capital Employed = ₹{cap_emp:,}, Normal Rate of Return = {nrr}%, and Average Maintainable Profit = ₹{avg_profit:,}. Value the firm's **Goodwill (₹)** at {yrs_pur} years' purchase of Super Profits.",
            gw,
            f"Normal Profit = {nrr}% of {cap_emp:,} = ₹{normal_profit:,.0f}. Super Profit = {avg_profit:,} - {normal_profit:,.0f} = ₹{super_profit:,.0f}. Goodwill = {yrs_pur} × {super_profit:,.0f} = ₹{gw:,.0f}.",
            unit="₹",
        ))

    # 6. BRS numericals
    for cb_bal, chq_issued_not_pres, chq_dep_not_clrd, bank_chg in [
        (25000, 8000, 5000, 500), (42000, 12000, 9000, 800), (60000, 15000, 10000, 1200),
        (18000, 7000, 4000, 300), (50000, 20000, 12000, 1000), (75000, 14000, 18000, 600),
    ]:
        pb_bal = cb_bal + chq_issued_not_pres - chq_dep_not_clrd - bank_chg
        pool.append(numeric_q(
            f"NUM-FA-BRS-{cb_bal}-{chq_issued_not_pres}",
            "rectification_and_reconciliation",
            f"Cash Book (bank column) shows a favourable debit balance of ₹{cb_bal:,}. Cheques issued but not yet presented = ₹{chq_issued_not_pres:,}; cheques deposited but not yet cleared = ₹{chq_dep_not_clrd:,}; bank charges debited by bank = ₹{bank_chg:,}. What is the **Pass Book balance (₹)**?",
            float(pb_bal),
            f"Pass Book Balance = {cb_bal:,} + {chq_issued_not_pres:,} - {chq_dep_not_clrd:,} - {bank_chg:,} = ₹{pb_bal:,}.",
            unit="₹",
        ))

    # 7. Conceptual, GAAP, Errors & Multi-select
    fa_concepts = [
        ("accounting_principles_and_standards", "Under the **Conservatism (Prudence) Convention** and Ind AS 2, inventories are valued at:", "Lower of Cost and Net Realisable Value (NRV)", ["Higher of Cost and Market Value", "Original Historical Cost regardless of obsolescence", "Estimated Selling Price plus profit margin"], "Prudence requires anticipating no unrealised profits while providing for all known losses — hence Cost or NRV, whichever is lower."),
        ("accounting_principles_and_standards", "Recording an employee's salary due for March (paid in April) as an expense in March's Income Statement follows which accounting principle?", "Accrual & Matching Concept", ["Cash Basis Convention", "Money Measurement Only", "Dual Aspect Entity Error"], "Accrual recognizes expenses when incurred, and Matching pairs them against the revenues of the same period."),
        ("accounting_principles_and_standards", "Treating a ₹200 plastic wastebasket as a revenue expense rather than capitalising and depreciating it over 5 years is justified by:", "Materiality Convention", ["Going Concern Concept", "Historical Cost Principle", "Conservatism Violation"], "Materiality allows immaterial low-value items to be expensed immediately rather than tracked as fixed assets."),
        ("rectification_and_reconciliation", "Which error will **NOT** be disclosed by a Trial Balance (agreement still holds)?", "Purchasing machinery for ₹50,000 debited to Purchases Account instead of Machinery Account (Error of Principle)", ["Casting the Sales Book short by ₹1,000", "Posting ₹500 received from Mohan to his Debit side instead of Credit side", "Omitting to post a journal entry to one side of the ledger"], "Errors of Principle, Complete Omission, and Compensating Errors preserve equal total debits and credits, so the Trial Balance still tallies."),
        ("rectification_and_reconciliation", "A credit sale of ₹4,500 to Ravi was recorded as ₹5,400 in the Sales Book and posted correctly from there. What rectifying entry clears this error?", "Sales A/c Dr. ₹900; To Ravi's A/c Cr. ₹900", ["Ravi A/c Dr. ₹900; To Sales A/c Cr. ₹900", "Suspense A/c Dr. ₹900; To Sales A/c Cr. ₹900", "Sales A/c Dr. ₹4,500; To Ravi's A/c Cr. ₹5,400"], "Overcasting Sales Book by ₹900 inflated both Ravi (Dr.) and Sales (Cr.); reversing ₹900 (Sales Dr., Ravi Cr.) fixes it."),
        ("depreciation_and_inventory_valuation", "During periods of steadily **rising prices (inflation)**, which inventory valuation method reports the HIGHEST Closing Inventory and HIGHEST Net Income?", "FIFO (First-In, First-Out)", ["LIFO (Last-In, First-Out)", "Simple Average below market", "Base Stock at historical floor"], "Under FIFO during inflation, older cheaper units enter COGS while latest higher-cost units stay in Closing Stock, inflating profit."),
        ("partnership_and_company_accounts_basics", "Under Section 52 of the Companies Act, 2013, **Securities Premium Reserve** CANNOT be utilised for:", "Paying cash dividends to equity shareholders", ["Issuing fully paid bonus shares to members", "Writing off preliminary expenses or share issue expenses", "Providing for premium payable on redemption of preference shares"], "Section 52 restricts Securities Premium to specific capital purposes (bonus issue, buy-back, writing off issue expenses/discount); cash dividends are strictly prohibited."),
        ("final_accounts_and_adjustments", "On a Cash Flow Statement (AS 3 / Ind AS 7), **Dividend Paid** by a non-financial manufacturing company is classified under:", "Cash Flows from Financing Activities", ["Cash Flows from Operating Activities", "Cash Flows from Investing Activities", "Cash and Cash Equivalents"], "Dividends paid represent a return on capital providers' funding, so AS 3 / Ind AS 7 classifies them under Financing Activities."),
    ]
    for idx, (topic, stem, ans, dist, expl) in enumerate(fa_concepts):
        pool.append(mcq_single(f"TMP-FA-{idx}", topic, stem, ans, dist, expl))

    fa_multi = [
        ("accounting_principles_and_standards", "Which statements about the **Business Entity Concept** are true?", ["Owner's personal drawings reduce Capital rather than appearing as business P&L expenses", "Financial statements reflect the enterprise separately from its proprietor's private assets"], ["Personal household rent paid from business cash is a deductible office expense", "Proprietor's personal car must be recorded on the firm's Balance Sheet"], "Business Entity separates enterprise transactions from personal finances; drawings reduce capital and never hit P&L."),
        ("rectification_and_reconciliation", "Which errors require using a **Suspense Account** for rectification after Trial Balance preparation?", ["One-sided overcasting of the Purchases Day Book by ₹2,000", "Posting ₹1,200 cash received to the Debit side of Debtor's account instead of Credit"], ["Complete omission of a ₹5,000 credit sale from the Sales Day Book", "Debiting Repairs A/c instead of Building A/c for major extension"], "Only one-sided errors affecting Trial Balance agreement use Suspense Account; two-sided omissions and Errors of Principle do not."),
        ("final_accounts_and_adjustments", "Which items represent **Non-Cash Operating Adjustments** added back to Net Profit under the Indirect Cash Flow Method?", ["Depreciation and Amortisation", "Loss on Sale of Fixed Assets and Provision for Doubtful Debts"], ["Cash proceeds from issuing equity shares", "Cash paid to purchase new machinery"], "Depreciation, amortisation, and non-cash losses/provisions are added back in Operating Cash Flow; share issue (Financing) and asset purchase (Investing) are separate sections."),
    ]
    for idx, (topic, stem, ok, bad, expl) in enumerate(fa_multi):
        pool.append(mcq_multi(f"MUL-FA-{idx}", topic, stem, ok, bad, expl))

    # Rich scenarios to fill 400
    fa_scenarios = [
        ("accounting_principles_and_standards", "Consistency Convention", "Switching depreciation methods arbitrarily every year solely to inflate net profit violates:", "Consistency Convention", "Materiality", "Dual Aspect", "Realisation"),
        ("accounting_principles_and_standards", "Revenue Recognition (Ind AS 115)", "Booking advance customer deposits as Unearned Revenue Liability until goods are actually delivered follows:", "Realisation / Revenue Recognition Principle", "Cash Basis", "Conservatism Violation", "Secret Reserve"),
        ("journal_ledger_and_trial_balance", "Contra Entry in Cash Book", "Depositing ₹20,000 office cash into the company's bank account is recorded in a Triple-Column Cash Book as:", "Contra Entry (C) on both Debit (Bank) and Credit (Cash) sides", "Purchases Day Book entry", "Petty Cash voucher only", "Suspense adjustment"),
        ("journal_ledger_and_trial_balance", "Nominal Account Rule", "Rent Paid, Salaries, and Discount Allowed are classified under Traditional Rules as:", "Nominal Accounts (Debit expenses/losses, Credit incomes/gains)", "Real Accounts", "Personal Representative Accounts", "Capital Reserves"),
        ("final_accounts_and_adjustments", "Accrued Income", "Interest earned on bonds by 31 March but received on 15 April appears on the Balance Sheet as:", "Current Asset (Accrued Interest)", "Current Liability", "Capital Reserve", "Deferred Revenue"),
        ("final_accounts_and_adjustments", "Prepaid Expense Adjustment", "Insurance paid in advance for next year is deducted from P&L Insurance Expense and shown on the Balance Sheet as:", "Current Asset (Prepaid Insurance)", "Current Liability", "Contingent Liability", "Revenue Reserve"),
        ("depreciation_and_inventory_valuation", "Obsolescence Write-Down", "Writing down obsolete electronics stock from cost ₹90,000 to NRV ₹62,000 implements:", "Lower of Cost or NRV (AS 2 / Ind AS 2)", "Replacement Cost Inflation", "FIFO Markup", "Capitalisation"),
        ("rectification_and_reconciliation", "Cheque Dishonour in BRS", "A customer's cheque deposited earlier is dishonoured by the bank without intimation yet in Cash Book; starting from Cash Book balance, you:", "Deduct the dishonoured cheque amount", "Add it twice", "Ignore until next fiscal year", "Credit Capital Account"),
        ("partnership_and_company_accounts_basics", "Interest on Drawings (Middle of Month)", "When a partner withdraws a fixed sum at the middle of every month for 12 months, interest is calculated for an average period of:", "6 months", "6.5 months", "5.5 months", "12 months"),
        ("partnership_and_company_accounts_basics", "Calls in Advance", "Under Table F of the Companies Act, 2013, the maximum interest payable on Calls-in-Advance (if Articles are silent) is:", "12% p.a.", "10% p.a.", "6% p.a.", "18% p.a."),
    ]
    ctxs = [
        "at a listed FMCG enterprise", "in a statutory year-end audit", "for a multi-branch retail chain",
        "in a manufacturing partnership firm", "during quarterly Ind AS closing", "at a mid-cap pharma company",
        "in a SaaS subscription startup", "for an export trading house", "at a regional auto dealership",
        "during a bank credit-appraisal review", "in a logistics & warehousing company", "at a construction EPC firm",
        "in a consumer electronics distributor", "for a private limited tech company", "at a textiles exporter",
        "during an internal controls audit", "in a hospitality chain", "at a healthcare diagnostics firm",
        "in a food-processing unit", "at a media & publishing house", "during a tax & compliance filing",
        "at an e-commerce marketplace seller", "in an industrial machinery supplier", "at a clean-energy firm",
        "in a telecom tower vendor", "at a dairy cooperative", "in a financial advisory firm",
        "at a packaging & paper mill", "in a specialty chemicals firm", "at a jewellery retail group",
    ]
    c_idx = 0
    while len(pool) < 400:
        for topic_code, label, desc, ans, d1, d2, d3 in fa_scenarios:
            if len(pool) >= 400:
                break
            ctx = ctxs[c_idx % len(ctxs)]
            c_idx += 1
            stem = f"Accounting Case #{c_idx:03d} ({label}): While closing books {ctx}, {desc[0].lower() + desc[1:]}"
            pool.append(mcq_single(f"SC-FA-{c_idx}", topic_code, stem, ans, [d1, d2, d3], f"Under Indian Accounting Standards & GAAP, the correct treatment is **{ans}**."))

    return build_20_sets_for_subject("BBA-FA", "financial_accounting", specs, pool[:400])


def _business_maths_stats_sets() -> list[dict[str, Any]]:
    specs = [
        ("Percentages, Ratios & Partnership Proportions", "Successive changes, mixtures & markup/margin", "percentages_ratios_and_interest"),
        ("Simple, Compound Interest & Effective Rates", "Nominal vs EAR & continuous compounding", "percentages_ratios_and_interest"),
        ("Annuities, Sinking Funds & Loan Amortisation", "EMI, PV/FV of ordinary & annuity due", "percentages_ratios_and_interest"),
        ("Measures of Central Tendency & Empirical Link", "AM, GM, HM, weighted averages & Mode=3Med-2Mean", "averages_and_dispersion"),
        ("Dispersion: Variance, SD & Coefficient of Variation", "Combined variance & risk-return comparison", "averages_and_dispersion"),
        ("Skewness, Kurtosis & Moments", "Bowley/Pearson skewness & leptokurtic", "averages_and_dispersion"),
        ("Karl Pearson Correlation & Covariance", "Properties, scale invariance & r bounds", "correlation_and_regression"),
        ("Linear Regression Lines & Predictions", "b_yx, b_xy, intersection & r^2", "correlation_and_regression"),
        ("Spearman Rank Correlation & Ties", "Tied ranks & rank inversions", "correlation_and_regression"),
        ("Classical, Conditional Probability & Independence", "Addition/multiplication theorems", "probability"),
        ("Bayes' Theorem & Posterior Updating", "Quality defects, medical & fraud priors", "probability"),
        ("Binomial, Poisson & Normal Distributions", "Mean/variance & z-score regions", "probability"),
        ("Index Numbers: Laspeyres, Paasche & Fisher", "Time reversal & factor reversal tests", "index_numbers_and_time_series"),
        ("Consumer Price Index & Deflation of Wages", "Real vs nominal income adjustments", "index_numbers_and_time_series"),
        ("Time Series Components & Moving Averages", "Trend, seasonal, cyclical & irregular", "index_numbers_and_time_series"),
        ("Sets, Venn Diagrams & Permutations/Combinations", "Inclusion-exclusion & committee counts", "sets_matrices_and_linear_programming_basics"),
        ("Matrices, Determinants & Leontief Input-Output", "Inverse, Cramer's rule & Hawkin-Simon", "sets_matrices_and_linear_programming_basics"),
        ("Linear Programming: Formulation & Feasible Region", "Corner points, slack & surplus variables", "sets_matrices_and_linear_programming_basics"),
        ("Simplex Shadow Prices & Sensitivity Analysis", "Dual values & multiple/unbounded optima", "sets_matrices_and_linear_programming_basics"),
        ("Comprehensive Business Maths & Stats Mock", "Hard quantitative & statistical synthesis", "probability"),
    ]

    pool: list[dict[str, Any]] = []

    # 1. Markup vs Margin & Successive Percentage Changes
    for cost, sp in [(400, 500), (600, 800), (750, 1000), (320, 400), (450, 600), (800, 1200), (500, 625), (900, 1125)]:
        markup = round((sp - cost) / cost * 100, 2)
        margin = round((sp - cost) / sp * 100, 2)
        pool.append(numeric_q(
            f"NUM-BMS-MGN-{cost}-{sp}",
            "percentages_ratios_and_interest",
            f"A product costs ₹{cost} and sells for ₹{sp}. Calculate the difference (in percentage points) between **Markup % on Cost** and **Gross Margin % on Selling Price**.",
            round(markup - margin, 2),
            f"Markup = ({sp}-{cost})/{cost} = {markup}%. Margin = ({sp}-{cost})/{sp} = {margin}%. Difference = {round(markup - margin, 2)} percentage points.",
            tolerance=0.05,
            unit="% pts",
        ))

    # 2. Compound Interest & Effective Annual Rate (EAR)
    for r, m in [(12, 4), (10, 2), (8, 4), (16, 4), (12, 2), (12, 12), (20, 4), (14, 2)]:
        ear = round((((1 + (r / 100.0) / m) ** m) - 1) * 100, 2)
        pool.append(numeric_q(
            f"NUM-BMS-EAR-{r}-{m}",
            "percentages_ratios_and_interest",
            f"A corporate bond advertises a nominal annual rate of {r}% compounded {m} times per year. Compute the **Effective Annual Rate (EAR)** in % (rounded to 2 decimal places).",
            ear,
            f"$EAR = (1 + {r/100}/{m})^{m} - 1 = {ear}\\%$.",
            tolerance=0.03,
            unit="%",
        ))

    # 3. Regression slopes & r: b_yx * b_xy = r^2
    for byx, bxy in [(-0.8, -0.45), (0.9, 0.4), (-1.2, -0.3), (0.64, 0.25), (-0.5, -0.5), (1.6, 0.4), (-0.75, -0.48), (0.81, 0.49)]:
        r_val = round(math.sqrt(byx * bxy) * (-1 if byx < 0 else 1), 2)
        pool.append(numeric_q(
            f"NUM-BMS-REG-{byx}-{bxy}",
            "correlation_and_regression",
            f"For a bivariate distribution, the regression coefficient of Y on X is $b_{{yx}} = {byx}$ and of X on Y is $b_{{xy}} = {bxy}$. Compute the **Karl Pearson correlation coefficient ($r$)** (retain correct sign).",
            r_val,
            f"$r = \\pm\\sqrt{{b_{{yx}} \\cdot b_{{xy}}}}$ with the same sign as both slopes: $r = {r_val}$.",
            tolerance=0.02,
        ))

    # 4. Coefficient of Variation (CV = SD / Mean * 100) & Combined Mean
    for mean, var in [(50, 100), (80, 144), (40, 64), (120, 225), (60, 81), (75, 225), (200, 400), (90, 81)]:
        sd = math.sqrt(var)
        cv = round((sd / mean) * 100, 2)
        pool.append(numeric_q(
            f"NUM-BMS-CV-{mean}-{var}",
            "averages_and_dispersion",
            f"A stock portfolio exhibits mean annual return {mean}% with variance {var} $(\\%)^2$. Compute its **Coefficient of Variation (CV)** in %.",
            cv,
            f"$SD = \\sqrt{{{var}}} = {sd}$. $CV = \\frac{{SD}}{{\\text{{Mean}}}} \\times 100 = \\frac{{{sd}}}{{{mean}}} \\times 100 = {cv}\\%$.",
            tolerance=0.05,
            unit="%",
        ))

    # 5. Bayes' Theorem numericals (2 machines producing items)
    for p1, d1, p2, d2 in [
        (0.6, 0.02, 0.4, 0.05),
        (0.7, 0.03, 0.3, 0.07),
        (0.5, 0.04, 0.5, 0.06),
        (0.65, 0.02, 0.35, 0.06),
        (0.8, 0.01, 0.2, 0.04),
        (0.55, 0.02, 0.45, 0.05),
    ]:
        total_def = p1 * d1 + p2 * d2
        post_m2 = round((p2 * d2) / total_def, 4)
        pool.append(numeric_q(
            f"NUM-BMS-BAY-{p1}-{d1}",
            "probability",
            f"Machine A produces {int(p1*100)}% of output (defect rate {int(d1*100)}%) and Machine B produces {int(p2*100)}% (defect rate {int(d2*100)}%). A randomly drawn item is defective. What is the **Bayes posterior probability** (to 4 decimal places) that it came from Machine B?",
            post_m2,
            f"$P(B|D) = \\frac{{{p2} \\times {d2}}}{{{p1} \\times {d1} + {p2} \\times {d2}}} = \\frac{{{p2*d2:.4f}}}{{{total_def:.4f}}} = {post_m2}$.",
            tolerance=0.002,
        ))

    # 6. Fisher Ideal Index = sqrt(L * P)
    for L, P in [(121, 100), (144, 121), (160, 140), (125, 120), (150, 135), (110, 105)]:
        fisher = round(math.sqrt(L * P), 2)
        pool.append(numeric_q(
            f"NUM-BMS-FISH-{L}-{P}",
            "index_numbers_and_time_series",
            f"If Laspeyres Price Index = {L} and Paasche Price Index = {P}, compute **Fisher's Ideal Price Index** (to 2 decimal places).",
            fisher,
            f"$F = \\sqrt{{L \\times P}} = \\sqrt{{{L} \\times {P}}} = {fisher}$.",
            tolerance=0.05,
        ))

    # 7. Linear Programming optimal profit numericals
    lp_cases = [
        (50, 40, 2, 3, 120, 4, 2, 160),
        (60, 50, 1, 2, 100, 3, 2, 180),
        (40, 30, 2, 1, 100, 1, 2, 110),
        (80, 60, 3, 2, 180, 1, 2, 100),
    ]
    for i, (c1, c2, a11, a12, b1, a21, a22, b2) in enumerate(lp_cases):
        det = a11 * a22 - a12 * a21
        x_int = (b1 * a22 - a12 * b2) / det
        y_int = (a11 * b2 - b1 * a21) / det
        corners = [(0, 0), (min(b1 / a11, b2 / a21), 0), (0, min(b1 / a12, b2 / a22))]
        if x_int >= 0 and y_int >= 0:
            corners.append((x_int, y_int))
        z_opt = round(max(c1 * x + c2 * y for x, y in corners), 2)
        pool.append(numeric_q(
            f"NUM-BMS-LP-{i}",
            "sets_matrices_and_linear_programming_basics",
            f"Maximize $Z = {c1}x + {c2}y$ subject to ${a11}x + {a12}y \\le {b1}$, ${a21}x + {a22}y \\le {b2}$, and $x, y \\ge 0$. Find the optimal value **$Z^*$**.",
            z_opt,
            f"Evaluating feasible corner points {[(round(x,2), round(y,2)) for x,y in corners]} gives maximum $Z^* = {z_opt}$.",
            tolerance=0.5,
        ))

    # 8. Empirical Mode = 3 Median - 2 Mean & Determinant 2x2 / 3x3
    for mean, med in [(60, 62), (72, 70), (45, 48), (85, 82), (54, 56), (110, 105)]:
        mode = 3 * med - 2 * mean
        pool.append(numeric_q(
            f"NUM-BMS-MOD-{mean}-{med}",
            "averages_and_dispersion",
            f"In a moderately asymmetrical distribution, Arithmetic Mean = {mean} and Median = {med}. Estimate the **Mode** using Karl Pearson's empirical formula.",
            float(mode),
            f"$\\text{{Mode}} = 3(\\text{{Median}}) - 2(\\text{{Mean}}) = 3({med}) - 2({mean}) = {mode}$.",
        ))

    bms_concepts = [
        ("index_numbers_and_time_series", "Which Index Number uniquely satisfies BOTH the **Time Reversal Test** ($P_{01} \\times P_{10} = 1$) AND the **Factor Reversal Test** ($P_{01} \\times Q_{01} = V_{01}$)?", "Fisher's Ideal Index", ["Laspeyres Index", "Paasche Index", "Marshall-Edgeworth Index"], "Fisher's Ideal Index is the geometric mean of Laspeyres and Paasche and satisfies both Time and Factor Reversal tests."),
        ("averages_and_dispersion", "Which measure of central tendency is MOST appropriate when computing average percentage growth rates or compound ratios across years?", "Geometric Mean", ["Arithmetic Mean", "Mode", "Range"], "Geometric Mean $(x_1 x_2 \\cdots x_n)^{1/n}$ handles multiplicative growth factors and ratios accurately."),
        ("averages_and_dispersion", "Which measure of central tendency is LEAST affected by extreme outlier values and can be computed even on open-ended class intervals?", "Median", ["Arithmetic Mean", "Geometric Mean", "Standard Deviation"], "Median is a positional average unaffected by open-ended tails or extreme outliers."),
        ("correlation_and_regression", "If every X observation is multiplied by 2 and increased by 5, and every Y observation is multiplied by -3 and decreased by 10, how does Karl Pearson's $r$ change?", "Its magnitude stays identical, and its sign reverses (becomes $-r$)", ["It multiplies by -6", "It stays completely unchanged in sign too", "It increases by 5/10"], "Correlation coefficient $r$ is independent of change of origin and scale magnitude, only flipping sign if one variable's scale factor is negative."),
        ("probability", "Under a **Poisson Distribution** with parameter $\\lambda = 4$, what are its Mean and Variance respectively?", "Mean = 4 and Variance = 4", ["Mean = 4 and Variance = 2", "Mean = 2 and Variance = 4", "Mean = 16 and Variance = 4"], "For a Poisson($\\lambda$) distribution, both Mean and Variance equal $\\lambda$."),
        ("sets_matrices_and_linear_programming_basics", "In Linear Programming, what happens geometrically when the objective function line is **parallel** to a binding constraint boundary?", "Multiple (infinite) optimal solutions exist along that edge", ["The problem becomes immediately infeasible", "The feasible region becomes unbounded", "Shadow price turns negative"], "When the iso-profit line matches a binding constraint slope, every point along that segment achieves the identical optimal $Z^*$."),
    ]
    for idx, (topic, stem, ans, dist, expl) in enumerate(bms_concepts):
        pool.append(mcq_single(f"TMP-BMS-{idx}", topic, stem, ans, dist, expl))

    bms_multi = [
        ("averages_and_dispersion", "Which statements about **Standard Deviation ($\\sigma$)** are mathematically true?", ["Adding a constant $+50$ to every observation leaves $\\sigma$ unchanged", "Multiplying every observation by $k$ scales $\\sigma$ by $|k|$"], ["$\sigma$ is unaffected by multiplying every value by 10", "$\sigma$ can be negative for skewed data"], "SD is invariant to origin shifts (+c) and scales linearly with $|k|$; SD is always $\\ge 0$."),
        ("probability", "For two events $A$ and $B$ with $P(A) > 0, P(B) > 0$, which statements are always true?", ["If $A$ and $B$ are independent, $P(A \\cap B) = P(A)P(B)$", "If $A$ and $B$ are mutually exclusive, $P(A \\cap B) = 0$"], ["Mutually exclusive positive-probability events are always independent", "$P(A|B) = P(B|A)$ in all cases"], "Mutually exclusive positive-probability events are strongly dependent ($P(A|B)=0 \\ne P(A)$)."),
    ]
    for idx, (topic, stem, ok, bad, expl) in enumerate(bms_multi):
        pool.append(mcq_multi(f"MUL-BMS-{idx}", topic, stem, ok, bad, expl))

    # Fill to 400 with distinct generated quantitative & analytical items (unique parameters per question!)
    seed_n = 1
    while len(pool) < 400:
        topic_cycle = [
            "percentages_ratios_and_interest",
            "averages_and_dispersion",
            "correlation_and_regression",
            "probability",
            "index_numbers_and_time_series",
            "sets_matrices_and_linear_programming_basics",
        ]
        t = topic_cycle[seed_n % len(topic_cycle)]
        if t == "percentages_ratios_and_interest":
            p = 10000 + (seed_n * 500) % 40000
            r = 6 + (seed_n % 9)
            n = 2 + (seed_n % 3)
            ci = round(p * ((1 + r / 100.0) ** n - 1), 2)
            si = round(p * r * n / 100.0, 2)
            diff = round(ci - si, 2)
            pool.append(numeric_q(
                f"GEN-BMS-{seed_n}", t,
                f"Case #{seed_n:03d}: Principal ₹{p:,} is invested for {n} years at {r}% p.a. Find the exact difference (**CI - SI**) in ₹ when compounded annually.",
                diff, f"CI = ₹{ci:,.2f}, SI = ₹{si:,.2f}, CI - SI = ₹{diff:,.2f}.", tolerance=0.5, unit="₹"
            ))
        elif t == "averages_and_dispersion":
            n1, m1 = 10 + (seed_n % 15), 50 + (seed_n % 20)
            n2, m2 = 15 + (seed_n % 10), 70 + (seed_n % 25)
            comb = round((n1 * m1 + n2 * m2) / (n1 + n2), 2)
            pool.append(numeric_q(
                f"GEN-BMS-{seed_n}", t,
                f"Case #{seed_n:03d}: Batch A has {n1} students with mean score {m1}, and Batch B has {n2} students with mean score {m2}. Compute the **combined weighted mean**.",
                comb, f"Combined Mean $= \\frac{{{n1}({m1}) + {n2}({m2})}}{{{n1} + {n2}}} = {comb}$.", tolerance=0.05
            ))
        elif t == "correlation_and_regression":
            x_bar = 20 + (seed_n % 15)
            y_bar = 40 + (seed_n % 20)
            slope = round(0.4 + (seed_n % 7) * 0.1, 1)
            x_pred = x_bar + 5 + (seed_n % 6)
            y_pred = round(y_bar + slope * (x_pred - x_bar), 2)
            pool.append(numeric_q(
                f"GEN-BMS-{seed_n}", t,
                f"Case #{seed_n:03d}: Regression line of $Y$ on $X$ has means $\\bar{{X}} = {x_bar}$, $\\bar{{Y}} = {y_bar}$, and slope $b_{{yx}} = {slope}$. Predict $Y$ when $X = {x_pred}$.",
                y_pred, f"$Y - {y_bar} = {slope}(X - {x_bar}) \\implies Y({x_pred}) = {y_pred}$.", tolerance=0.05
            ))
        elif t == "probability":
            pa = round(0.3 + (seed_n % 4) * 0.1, 2)
            pb = round(0.2 + (seed_n % 5) * 0.1, 2)
            p_union = round(pa + pb - pa * pb, 4)
            pool.append(numeric_q(
                f"GEN-BMS-{seed_n}", t,
                f"Case #{seed_n:03d}: Two independent project milestones succeed with probabilities $P(A) = {pa}$ and $P(B) = {pb}$. Find $P(A \\cup B)$ (at least one succeeds).",
                p_union, f"$P(A \\cup B) = P(A) + P(B) - P(A)P(B) = {pa} + {pb} - {round(pa*pb, 4)} = {p_union}$.", tolerance=0.002
            ))
        elif t == "index_numbers_and_time_series":
            base_wage = 30000 + (seed_n % 10) * 2000
            cpi = 120 + (seed_n % 9) * 10
            real_wage = round(base_wage * 100.0 / cpi, 2)
            pool.append(numeric_q(
                f"GEN-BMS-{seed_n}", t,
                f"Case #{seed_n:03d}: An employee's nominal monthly salary is ₹{base_wage:,} when the Consumer Price Index (CPI, base=100) stands at {cpi}. Compute their **real purchasing-power salary (₹)**.",
                real_wage, f"Real Wage $= \\frac{{\\text{{Nominal}}}}{{\\text{{CPI}}}} \\times 100 = \\frac{{{base_wage}}}{{{cpi}}} \\times 100 = ₹{real_wage:,.2f}$.", tolerance=1.0, unit="₹"
            ))
        else:
            a = 2 + (seed_n % 5)
            b = 1 + (seed_n % 4)
            c = 3 + (seed_n % 3)
            d = 4 + (seed_n % 6)
            det = a * d - b * c
            pool.append(numeric_q(
                f"GEN-BMS-{seed_n}", t,
                f"Case #{seed_n:03d}: Compute the determinant $\\det(M)$ of the $2 \\times 2$ matrix $M = \\begin{{pmatrix}} {a} & {b} \\\\ {c} & {d} \\end{{pmatrix}}$.",
                float(det), f"$\\det(M) = ({a})({d}) - ({b})({c}) = {det}$.",
            ))
        seed_n += 1

    return build_20_sets_for_subject("BBA-BMS", "business_maths_stats", specs, pool[:400])


def get_core_mgmt_1_sets() -> list[dict[str, Any]]:
    return (
        _principles_management_sets()
        + _organisational_behaviour_sets()
        + _business_economics_sets()
        + _financial_accounting_sets()
        + _business_maths_stats_sets()
    )
