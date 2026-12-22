import json
import sys
from pathlib import Path

from bba_gen.core_mgmt_1 import get_core_mgmt_1_sets
from bba_gen.core_mgmt_2 import get_core_mgmt_2_sets
from bba_gen.spec_mgmt_1 import get_spec_mgmt_1_sets
from bba_gen.spec_mgmt_2 import get_spec_mgmt_2_sets

VALID_TOPICS = {
    "principles_management": {
        "management_thought_taylor_fayol_mayo",
        "planning_mbo_and_decision_making",
        "organising_structure_authority_delegation",
        "staffing_and_directing",
        "leadership_styles_and_theories",
        "controlling_and_coordination",
    },
    "organisational_behaviour": {
        "perception_attitudes_and_personality",
        "motivation_theories",
        "group_dynamics_and_teams",
        "conflict_and_negotiation",
        "organisational_culture_and_change",
        "learning_and_stress",
    },
    "business_economics": {
        "demand_supply_and_elasticity",
        "production_and_cost",
        "market_structures",
        "national_income_and_growth",
        "money_banking_and_inflation",
        "business_cycles_and_policy",
    },
    "financial_accounting": {
        "accounting_principles_and_standards",
        "journal_ledger_and_trial_balance",
        "final_accounts_and_adjustments",
        "depreciation_and_inventory_valuation",
        "rectification_and_reconciliation",
        "partnership_and_company_accounts_basics",
    },
    "business_maths_stats": {
        "percentages_ratios_and_interest",
        "averages_and_dispersion",
        "correlation_and_regression",
        "probability",
        "index_numbers_and_time_series",
        "sets_matrices_and_linear_programming_basics",
    },
    "marketing_management": {
        "marketing_concepts_and_the_4ps",
        "segmentation_targeting_and_positioning",
        "consumer_behaviour",
        "product_life_cycle_and_pricing",
        "channels_and_promotion",
        "marketing_research",
    },
    "financial_management": {
        "time_value_of_money",
        "capital_budgeting",
        "cost_of_capital_and_capital_structure",
        "working_capital_management",
        "dividend_policy",
        "leverage",
    },
    "human_resource_management": {
        "hr_planning_recruitment_and_selection",
        "training_and_development",
        "performance_appraisal",
        "compensation_and_benefits",
        "industrial_relations_basics",
        "employee_engagement_and_hr_analytics",
    },
    "operations_management": {
        "plant_location_and_layout",
        "inventory_control_and_eoq",
        "quality_tqm_six_sigma_iso",
        "scheduling_and_pertcpm",
        "productivity_and_lean",
        "supply_chain_basics",
    },
    "business_law_ethics": {
        "indian_contract_act_1872",
        "sale_of_goods_act_1930",
        "companies_act_2013_basics",
        "consumer_protection_act_2019",
        "negotiable_instruments_act_1881",
        "business_ethics_and_csr",
    },
    "business_communication": {
        "communication_process_and_barriers",
        "business_letters_and_e_mail",
        "reports_minutes_and_memos",
        "presentations_and_meetings",
        "listening_and_non_verbal_communication",
    },
    "business_environment": {
        "pestle_and_the_indian_business_environment",
        "entrepreneurship_and_the_start_up_ecosystem",
        "business_plans",
        "msmes_and_government_schemes",
        "globalisation_wto_and_fdi",
    },
    "digital_retail_marketing": {
        "seo_sem_and_content_marketing",
        "social_media_and_influencer_marketing",
        "e_commerce_and_marketplaces",
        "retail_formats_and_merchandising",
        "marketing_analytics_and_funnels",
    },
    "banking_insurance_basics": {
        "structure_of_the_indian_banking_system",
        "rbi_and_monetary_policy_tools",
        "insurance_principles_and_products",
        "capital_market_instruments",
        "digital_payments_and_upi",
        "financial_inclusion",
    },
    "hr_labour_laws": {
        "the_four_labour_codes",
        "industrial_disputes_and_trade_unions",
        "wages_bonus_and_social_security",
        "workplace_safety_and_posh",
        "grievance_handling_and_discipline",
    },
    "business_analytics_basics": {
        "descriptive_statistics_and_charts",
        "data_interpretation_tables_and_graphs",
        "spreadsheet_modelling",
        "sql_and_data_basics",
        "forecasting_and_kpis",
        "data_ethics_and_privacy",
    },
    "logistics_scm_basics": {
        "supply_chain_structure_and_flows",
        "transportation_and_warehousing",
        "inventory_models",
        "procurement_and_vendor_management",
        "incoterms_and_documentation",
        "reverse_logistics_and_sustainability",
    },
    "intl_business_basics": {
        "theories_of_international_trade",
        "balance_of_payments_and_exchange_rates",
        "wto_trade_blocs_and_agreements",
        "export_import_procedure",
        "foreign_market_entry_strategies",
        "cross_cultural_management",
    },
    "startups_msme": {
        "idea_validation_and_business_models",
        "lean_start_up_and_mvp",
        "funding_angel_vc_and_bootstrapping",
        "startup_india_and_msme_schemes",
        "family_business_succession",
        "pitching_and_valuation_basics",
    },
    "service_sector_management": {
        "service_marketing_and_the_7ps",
        "service_quality_servqual",
        "airline_and_airport_operations",
        "hotel_and_event_operations",
        "hospital_administration_basics",
        "yield_and_revenue_management",
    },
}


def validate_and_write() -> None:
    all_sets = (
        get_core_mgmt_1_sets()
        + get_core_mgmt_2_sets()
        + get_spec_mgmt_1_sets()
        + get_spec_mgmt_2_sets()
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
        out_path = out_dir / f"bba_sets_part{idx + 1}.json"
        out_path.write_text(json.dumps(chunk, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"Wrote {out_path.name}: {len(chunk)} sets ({sum(len(x['questions']) for x in chunk)} questions), {out_path.stat().st_size:,} bytes")

    print(f"SUCCESS: {len(all_sets)} sets, {total_questions} unique questions validated across {len(subject_set_counts)} BBA subjects.")


if __name__ == "__main__":
    validate_and_write()
