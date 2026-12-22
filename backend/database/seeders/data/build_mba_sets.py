import json
import sys
from pathlib import Path

from mba_gen.core_mba_1 import get_core_mba_1_sets
from mba_gen.core_mba_2 import get_core_mba_2_sets
from mba_gen.spec_mba_1 import get_spec_mba_1_sets
from mba_gen.spec_mba_2 import get_spec_mba_2_sets

VALID_TOPICS = {
    "managerial_economics": {
        "demand_analysis_and_forecasting",
        "production_cost_and_break_even",
        "pricing_and_market_structures",
        "game_theory_and_oligopoly",
        "macroeconomic_environment_for_managers",
    },
    "accounting_for_managers": {
        "financial_statements_and_analysis",
        "ratio_analysis",
        "cash_flow_and_fund_flow",
        "cost_volume_profit",
        "budgeting_and_variance_analysis",
        "ind_as_fundamentals",
    },
    "quantitative_methods": {
        "probability_and_distributions",
        "sampling_and_hypothesis_testing",
        "regression_and_correlation",
        "linear_programming_and_decision_theory",
        "quantitative_aptitude_catcmat_style",
        "data_interpretation_and_logical_reasoning",
    },
    "organisational_behaviour_hr": {
        "motivation_and_leadership",
        "group_behaviour_and_conflict",
        "organisation_design_and_change",
        "recruitment_appraisal_and_compensation",
        "training_and_talent_development",
    },
    "marketing_management": {
        "stp_and_positioning",
        "product_brand_and_pricing_strategy",
        "distribution_and_integrated_marketing_communication",
        "services_and_relationship_marketing",
        "marketing_metrics",
    },
    "financial_management": {
        "capital_budgeting_under_risk",
        "cost_of_capital_and_valuation",
        "capital_structure_theories_mm_trade_off",
        "working_capital_and_dividend_policy",
        "mergers_acquisitions_and_restructuring",
    },
    "operations_management": {
        "process_analysis_and_capacity",
        "inventory_and_aggregate_planning",
        "quality_management_and_six_sigma",
        "project_management_pertcpm",
        "lean_and_theory_of_constraints",
    },
    "strategic_management": {
        "vision_mission_and_environmental_scanning",
        "porters_five_forces_and_value_chain",
        "corporate_strategy_bcg_ge_ansoff",
        "competitive_advantage_and_resource_based_view",
        "strategy_implementation_and_balanced_scorecard",
    },
    "business_law_ethics": {
        "contract_and_sale_of_goods_acts",
        "companies_act_2013_and_sebi_lodr",
        "ibc_fema_and_competition_law",
        "corporate_governance_and_csr",
        "business_ethics_and_whistle_blowing",
    },
    "research_methodology": {
        "research_design_and_hypotheses",
        "sampling_and_data_collection",
        "scaling_and_questionnaire_design",
        "multivariate_techniques",
        "report_writing_and_ethics",
    },
    "consumer_brand": {
        "consumer_decision_process",
        "motivation_perception_and_learning",
        "brand_equity_and_architecture",
        "pricing_psychology",
        "digital_marketing_and_analytics",
        "sales_and_distribution_management",
    },
    "investment_markets": {
        "equity_and_bond_valuation",
        "capm_beta_and_portfolio_theory",
        "derivatives_futures_and_options",
        "mutual_funds_and_market_microstructure",
        "financial_markets_and_sebi",
        "risk_management_and_var",
    },
    "talent_industrial_relations": {
        "talent_acquisition_and_succession",
        "compensation_design_and_benchmarking",
        "performance_management_systems",
        "labour_codes_and_industrial_relations",
        "organisation_development_and_hr_analytics",
        "employer_branding",
    },
    "supply_chain_quality": {
        "supply_chain_strategy_and_the_bullwhip_effect",
        "sourcing_and_vendor_evaluation",
        "warehousing_and_transportation",
        "demand_forecasting",
        "tqm_iso_9001_and_six_sigma",
        "project_and_service_operations",
    },
    "analytics_data_mining": {
        "descriptive_predictive_and_prescriptive_analytics",
        "regression_and_classification",
        "clustering_and_association_rules",
        "time_series_forecasting",
        "data_visualisation_and_dashboards",
        "sql_python_and_excel_for_analytics",
    },
    "global_trade_forex": {
        "international_trade_theories",
        "exchange_rate_determination_and_forex_markets",
        "balance_of_payments",
        "foreign_trade_policy_and_export_finance",
        "incoterms_and_letters_of_credit",
        "wto_and_regional_trade_agreements",
    },
    "it_systems_management": {
        "mis_erp_and_crm",
        "database_design_and_sql",
        "systems_analysis_and_design",
        "it_governance_and_cybersecurity",
        "digital_transformation_and_cloud",
        "it_project_management",
    },
    "healthcare_management": {
        "health_systems_and_policy_in_india",
        "hospital_planning_and_operations",
        "healthcare_quality_nabh_and_jci",
        "health_insurance_and_pm_jay",
        "medical_ethics_and_law",
        "epidemiology_basics_for_managers",
    },
    "entrepreneurship_innovation": {
        "opportunity_recognition_and_business_models",
        "lean_start_up_and_design_thinking",
        "venture_funding_and_valuation",
        "intellectual_property_rights",
        "scaling_and_exit_strategies",
        "social_entrepreneurship",
    },
    "agribusiness_rural": {
        "indian_agriculture_and_agri_value_chains",
        "agricultural_marketing_msp_and_apmc",
        "rural_marketing_and_cooperatives",
        "food_processing_and_agri_exports",
        "rural_development_schemes",
        "agri_finance_and_nabard",
    },
}


def validate_and_write() -> None:
    all_sets = (
        get_core_mba_1_sets()
        + get_core_mba_2_sets()
        + get_spec_mba_1_sets()
        + get_spec_mba_2_sets()
    )

    errors: list[str] = []
    seen_ext_ids: set[str] = set()
    seen_stems: dict[str, str] = {}
    subject_set_counts: dict[str, set[int]] = {}
    total_questions = 0

    for s in all_sets:
        subj = s["subject_code"]
        snum = s["set_number"]
        if subj not in VALID_TOPICS:
            errors.append(f"Unknown subject_code: {subj}")
            continue
        if len(s["title"]) > 200 or len(s["focus_topic"]) > 200:
            errors.append(f"{subj} S{snum}: title/focus_topic exceeds 200 chars")

        subject_set_counts.setdefault(subj, set()).add(snum)
        qs = s["questions"]
        if len(qs) != 20:
            errors.append(f"{subj} S{snum}: expected 20 questions, got {len(qs)}")

        for q in qs:
            total_questions += 1
            eid = q["external_id"]
            if len(eid) > 191:
                errors.append(f"{eid}: external_id > 191 chars")
            if eid in seen_ext_ids:
                errors.append(f"Duplicate external_id: {eid}")
            seen_ext_ids.add(eid)

            stem = q["stem"].strip()
            if not stem:
                errors.append(f"{eid}: empty stem")
            if stem in seen_stems:
                errors.append(f"Duplicate stem in {eid} (first seen in {seen_stems[stem]}): {stem[:80]}")
            seen_stems[stem] = eid

            tcode = q["topic_code"]
            if tcode not in VALID_TOPICS[subj]:
                errors.append(f"{eid}: invalid topic_code '{tcode}' for subject '{subj}'")

            qtype = q["type"]
            if qtype in ("mcq_single", "mcq_multi"):
                opts = q.get("options") or []
                corr = q.get("correct") or []
                opt_ids = {o["id"] for o in opts}
                if len(opts) != 4:
                    errors.append(f"{eid}: expected 4 options, got {len(opts)}")
                if qtype == "mcq_single" and len(corr) != 1:
                    errors.append(f"{eid}: mcq_single must have 1 correct, got {corr}")
                if qtype == "mcq_multi" and len(corr) < 2:
                    errors.append(f"{eid}: mcq_multi must have >=2 correct, got {corr}")
                if not set(corr).issubset(opt_ids):
                    errors.append(f"{eid}: correct {corr} not in option ids {opt_ids}")
            elif qtype == "numeric":
                nmin = q.get("numeric_min")
                nmax = q.get("numeric_max")
                if nmin is None or nmax is None or nmin > nmax:
                    errors.append(f"{eid}: invalid numeric bounds ({nmin}, {nmax})")
            else:
                errors.append(f"{eid}: invalid type {qtype}")

            if not q.get("explanation", "").strip():
                errors.append(f"{eid}: empty explanation")

    if len(subject_set_counts) != 20:
        errors.append(f"Expected 20 subjects, got {len(subject_set_counts)}")
    for subj, snums in subject_set_counts.items():
        if snums != set(range(1, 21)):
            errors.append(f"{subj}: missing/extra set numbers {sorted(snums)}")

    if errors:
        print(f"VALIDATION FAILED with {len(errors)} errors:", file=sys.stderr)
        for e in errors[:30]:
            print("  -", e, file=sys.stderr)
        sys.exit(1)

    out_dir = Path(__file__).resolve().parent
    part_size = 100
    for idx in range(4):
        chunk = all_sets[idx * part_size : (idx + 1) * part_size]
        out_path = out_dir / f"mba_sets_part{idx + 1}.json"
        out_path.write_text(json.dumps(chunk, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"Wrote {out_path.name}: {len(chunk)} sets ({sum(len(x['questions']) for x in chunk)} questions), {out_path.stat().st_size:,} bytes")

    print(f"SUCCESS: {len(all_sets)} sets, {total_questions} unique questions validated across {len(subject_set_counts)} MBA subjects.")


if __name__ == "__main__":
    validate_and_write()
