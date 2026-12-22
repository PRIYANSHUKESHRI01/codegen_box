import hashlib
import random
from typing import Any


def make_options(correct_text: str, distractors: list[str], seed_key: str) -> tuple[list[dict[str, str]], list[str]]:
    """Deterministically shuffle 4 distinct options and return (options, [correct_id])."""
    unique_distractors: list[str] = []
    seen = {correct_text.strip()}
    for d in distractors:
        ds = str(d).strip()
        if ds and ds not in seen:
            seen.add(ds)
            unique_distractors.append(ds)
    if len(unique_distractors) < 3:
        raise ValueError(f"Need at least 3 distinct distractors for {seed_key}: got {unique_distractors}")

    items = [(True, correct_text.strip())] + [(False, d) for d in unique_distractors[:3]]
    rng = random.Random(int(hashlib.md5(seed_key.encode("utf-8")).hexdigest()[:12], 16))
    rng.shuffle(items)

    ids = ["a", "b", "c", "d"]
    options = [{"id": ids[i], "text": text} for i, (_, text) in enumerate(items)]
    correct = [ids[i] for i, (is_ok, _) in enumerate(items) if is_ok]
    return options, correct


def mcq_single(
    ext_id: str,
    topic_code: str,
    stem: str,
    correct_text: str,
    distractors: list[str],
    explanation: str,
) -> dict[str, Any]:
    options, correct = make_options(correct_text, distractors, ext_id)
    return {
        "external_id": ext_id,
        "topic_code": topic_code,
        "type": "mcq_single",
        "stem": stem.strip(),
        "options": options,
        "correct": correct,
        "numeric_min": None,
        "numeric_max": None,
        "numeric_unit": None,
        "explanation": explanation.strip(),
    }


def mcq_multi(
    ext_id: str,
    topic_code: str,
    stem: str,
    correct_texts: list[str],
    wrong_texts: list[str],
    explanation: str,
) -> dict[str, Any]:
    tagged = [(True, t.strip()) for t in correct_texts] + [(False, t.strip()) for t in wrong_texts]
    if len(tagged) != 4 or len(correct_texts) < 2:
        raise ValueError(f"mcq_multi {ext_id} must have 4 options with >=2 correct")
    rng = random.Random(int(hashlib.md5(ext_id.encode("utf-8")).hexdigest()[:12], 16))
    rng.shuffle(tagged)
    ids = ["a", "b", "c", "d"]
    options = [{"id": ids[i], "text": text} for i, (_, text) in enumerate(tagged)]
    correct = [ids[i] for i, (is_ok, _) in enumerate(tagged) if is_ok]
    return {
        "external_id": ext_id,
        "topic_code": topic_code,
        "type": "mcq_multi",
        "stem": stem.strip(),
        "options": options,
        "correct": correct,
        "numeric_min": None,
        "numeric_max": None,
        "numeric_unit": None,
        "explanation": explanation.strip(),
    }


def numeric_q(
    ext_id: str,
    topic_code: str,
    stem: str,
    value: float,
    explanation: str,
    tolerance: float = 0.0,
    unit: str | None = None,
) -> dict[str, Any]:
    lo = round(value - tolerance, 4)
    hi = round(value + tolerance, 4)
    return {
        "external_id": ext_id,
        "topic_code": topic_code,
        "type": "numeric",
        "stem": stem.strip(),
        "options": None,
        "correct": None,
        "numeric_min": lo,
        "numeric_max": hi,
        "numeric_unit": unit,
        "explanation": explanation.strip(),
    }


def build_20_sets_for_subject(
    prefix: str,
    subject_code: str,
    set_specs: list[tuple[str, str, str]],
    question_pool: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Pack exactly 400 unique questions into 20 sets x 20 questions for a subject."""
    if len(set_specs) != 20:
        raise ValueError(f"{subject_code}: expected 20 set_specs, got {len(set_specs)}")
    if len(question_pool) != 400:
        raise ValueError(f"{subject_code}: expected 400 questions, got {len(question_pool)}")

    sets = []
    for s_idx, (title, focus_topic, default_topic) in enumerate(set_specs):
        set_num = s_idx + 1
        chunk = question_pool[s_idx * 20 : (s_idx + 1) * 20]
        questions = []
        for q_idx, q in enumerate(chunk):
            q_num = q_idx + 1
            q_copy = dict(q)
            q_copy["external_id"] = f"{prefix}-S{set_num:02d}-Q{q_num:02d}"
            if not q_copy.get("topic_code"):
                q_copy["topic_code"] = default_topic
            questions.append(q_copy)
        sets.append(
            {
                "subject_code": subject_code,
                "set_number": set_num,
                "title": title,
                "focus_topic": focus_topic,
                "questions": questions,
            }
        )
    return sets
