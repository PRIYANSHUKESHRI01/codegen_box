"""BBA Mock Test Bank aggregator (16 subjects x 20 sets x 20 questions = 6,400 questions)."""

from bba_gen.core_mgmt_1 import get_core_mgmt_1_sets
from bba_gen.core_mgmt_2 import get_core_mgmt_2_sets
from bba_gen.spec_mgmt_1 import get_spec_mgmt_1_sets
from bba_gen.spec_mgmt_2 import get_spec_mgmt_2_sets


def build_bba_mock_sets() -> list[dict]:
    return (
        get_core_mgmt_1_sets()
        + get_core_mgmt_2_sets()
        + get_spec_mgmt_1_sets()
        + get_spec_mgmt_2_sets()
    )


BBA_MOCK_SETS: list[dict] = build_bba_mock_sets()
