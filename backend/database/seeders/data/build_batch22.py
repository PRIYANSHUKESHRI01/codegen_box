"""Master builder for Batch 22 DSA problems (2106..2205)."""

import glob
import json
import os
import sys

DATA_DIR = os.path.dirname(os.path.abspath(__file__))
if DATA_DIR not in sys.path:
    sys.path.insert(0, DATA_DIR)

import build_batch22_part1
import build_batch22_part2
import build_batch22_part3
import build_batch22_part4

SUPPORTED_TYPES = {
    "integer",
    "long",
    "double",
    "boolean",
    "string",
    "integer[]",
    "long[]",
    "double[]",
    "boolean[]",
    "string[]",
    "integer[][]",
}

SUPPORTED_MODES = {"exact", "unordered", "float_tolerance"}


def load_existing_index():
    slugs = set()
    titles = set()
    for path in glob.glob(os.path.join(DATA_DIR, "dsa_100_problems*.json")):
        if os.path.basename(path) == "dsa_100_problems_batch22.json":
            continue
        with open(path, "r", encoding="utf-8") as fh:
            items = json.load(fh)
        for item in items:
            slugs.add(item["slug"].lower())
            titles.add(item["title"].strip().lower())

    idx_path = os.path.join(DATA_DIR, "_existing_problems_index.json")
    if os.path.exists(idx_path):
        with open(idx_path, "r", encoding="utf-8") as fh:
            items = json.load(fh)
        for item in items:
            slugs.add(item["slug"].lower())
            titles.add(item["title"].strip().lower())

    return slugs, titles


def main():
    all_problems = (
        build_batch22_part1.PROBLEMS_PART1
        + build_batch22_part2.PROBLEMS_PART2
        + build_batch22_part3.PROBLEMS_PART3
        + build_batch22_part4.PROBLEMS_PART4
    )

    assert len(all_problems) == 100, f"Expected 100 problems, got {len(all_problems)}"

    orders = [p["display_order"] for p in all_problems]
    assert orders == list(range(2106, 2206)), "display_order must be contiguous 2106..2205"

    existing_slugs, existing_titles = load_existing_index()
    seen_slugs = set()
    seen_titles = set()

    for p in all_problems:
        slug = p["slug"]
        title_key = p["title"].strip().lower()
        assert slug not in seen_slugs, f"Duplicate batch22 slug: {slug}"
        assert title_key not in seen_titles, f"Duplicate batch22 title: {p['title']}"
        assert slug.lower() not in existing_slugs, f"Collision with existing slug: {slug}"
        assert title_key not in existing_titles, f"Collision with existing title: {p['title']}"
        seen_slugs.add(slug)
        seen_titles.add(title_key)

        assert p["difficulty"] in {"easy", "medium", "hard"}, f"Bad difficulty in {slug}"
        assert p["comparison_mode"] in SUPPORTED_MODES, f"Bad comparison_mode in {slug}"
        assert p["return_type"] in SUPPORTED_TYPES, f"Unsupported return_type {p['return_type']} in {slug}"
        for param in p["params"]:
            assert param["type"] in SUPPORTED_TYPES, f"Unsupported param type {param['type']} in {slug}"

        tcs = p["test_cases"]
        assert len(tcs) == 10, f"{slug} has {len(tcs)} test cases instead of 10"
        assert [tc["display_order"] for tc in tcs] == list(range(10)), f"Bad tc display_order in {slug}"
        samples = [tc for tc in tcs if tc["is_sample"]]
        assert len(samples) >= 2, f"{slug} must have >= 2 sample cases"
        for tc in samples:
            assert tc["explanation"], f"Sample case in {slug} missing explanation"

    out_path = os.path.join(DATA_DIR, "dsa_100_problems_batch22.json")
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(all_problems, fh, ensure_ascii=False, separators=(",", ":"))

    total_tcs = sum(len(p["test_cases"]) for p in all_problems)
    diffs = {d: sum(1 for p in all_problems if p["difficulty"] == d) for d in ("easy", "medium", "hard")}
    print(f"Generated {len(all_problems)} unique Batch 22 problems ({total_tcs} test cases) -> {out_path}")
    print(f"Difficulty breakdown: {diffs}")


if __name__ == "__main__":
    main()
