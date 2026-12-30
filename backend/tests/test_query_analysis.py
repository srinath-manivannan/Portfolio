"""Query analysis rules: language, budget, category, brand. The browser port is checked
against the same behaviour through the golden file."""

from __future__ import annotations

import pytest

from app.core.vector_engine import analyze_query, embed_text, fnv1a_32


@pytest.mark.parametrize(
    ("query", "max_budget", "min_budget"),
    [
        ("20k kulla 5g phone", 20000, None),
        ("gaming phone under 25000", 25000, None),  # "min" inside "gaming" is not a lower bound
        ("best gaming laptop under 65000", 65000, None),
        ("recover my phone under 9000", 9000, None),  # "over" inside "recover"
        ("laptop above 50000", None, 50000),
        ("phone mela 20000", None, 20000),
        ("min 30000 laptop", None, 30000),
        ("laptop more than 40000", None, 40000),
        ("samsung phone 15k-30k", 30000, 15000),
        ("15k to 25k phone", 25000, 15000),
        ("15-25k phone", 25000, 15000),
        ("15000 to 25000", 25000, 15000),
        ("1.5k earbuds", 1500, None),
        ("25 aayiram kulla mobile", 25000, None),
        ("1,20,000 macbook", 120000, None),
        ("₹35,000 கீழ் லேப்டாப்", 35000, None),
        ("1.2 lakh laptop", 120000, None),
        ("2 lakhs macbook", 200000, None),
        ("iphone 15", None, None),
        ("5g phone", None, None),
        ("phone under 400", None, None),
        ("", None, None),
    ],
)
def test_budget_rules(query: str, max_budget: int | None, min_budget: int | None) -> None:
    analysis = analyze_query(query)
    assert (analysis.max_budget, analysis.min_budget) == (max_budget, min_budget)


def test_language_category_brand_and_entities() -> None:
    tamil = analyze_query("₹35,000 கீழ் நல்ல கேமரா போன்")
    assert tamil.language == "ta" and tamil.category == "phone" and tamil.max_budget == 35000
    assert [e.label for e in tamil.entities] == ["BUDGET_MAX", "CATEGORY", "FEATURE"]

    tanglish = analyze_query("20k kulla samsung 5g phone kaattu")
    assert tanglish.language == "tanglish"
    assert tanglish.brands == ["samsung"]
    assert "show" not in tanglish.tokens  # stop word after alias mapping ("kaattu" -> "show")

    english = analyze_query("OLED 5G Fast Charging")
    assert english.language == "en"
    assert [e.normalized for e in english.entities] == ["5g", "fast charging", "oled"]


def test_hash_and_vector_are_stable_and_normalised() -> None:
    # Known FNV-1a 32-bit values; the browser port must produce the same numbers.
    assert fnv1a_32(b"") == 0x811C9DC5
    assert fnv1a_32(b"a") == 0xE40C292C
    assert fnv1a_32("போன்".encode("utf-8")) == fnv1a_32("போன்".encode("utf-8"))
    vector = embed_text("Samsung Galaxy A35 5G")
    assert len(vector) == 192
    assert abs(sum(v * v for v in vector) - 1.0) < 1e-12
    assert embed_text("") == [0.0] * 192


def _titles(query: str, scope: str = "catalog") -> list[str]:
    from app.features.search.repository import SearchRepository
    from app.features.search.schemas import SearchQueryRequest
    from app.features.search.service import SearchService

    result = SearchService(SearchRepository()).search(SearchQueryRequest(query=query, scope=scope, limit=24))
    return [item["title"] for item in result["results"]]


def test_gaming_under_a_budget_lists_cheaper_phones_not_dearer_ones() -> None:
    from app.data.catalog_data import CATALOG_ITEMS

    prices = {item["name"]: item["priceInr"] for item in CATALOG_ITEMS}
    titles = _titles("gaming phone under 25000")
    assert titles and titles[0] == "iQOO Z9 5G"
    assert all(prices[title] <= 25000 for title in titles)


def test_product_line_words_find_their_brand() -> None:
    assert _titles("macbook") == ["Apple MacBook Air M2 (16GB)"]
    assert _titles("iphone under 70000") == ["Apple iPhone 15 (128GB)"]
    assert set(_titles("xiaomi phone")) == {"Redmi Note 13 5G", "Redmi 13C 5G"}
    assert _titles("1,20,000 macbook") == ["Apple MacBook Air M2 (16GB)"]


def test_queries_that_match_nothing_return_nothing() -> None:
    assert _titles("zzzz qqqq", "all") == []
    assert _titles("samsng") == []
    # An unrelated word must not drag in highly rated products through the rating boost.
    assert all("iPhone" not in title for title in _titles("warehouse 3d three.js", "all"))


def test_similarity_of_unrelated_texts_is_near_zero() -> None:
    from app.core.vector_engine import cosine_similarity, embed_text

    unrelated = cosine_similarity(embed_text("zzzz qqqq"), embed_text("Samsung Galaxy A35 5G phone"))
    same = cosine_similarity(embed_text("Samsung Galaxy A35"), embed_text("Samsung Galaxy A35"))
    assert unrelated < 0.2
    assert abs(same - 1.0) < 1e-9


# --- Adding floats the same way on every Python version -----------------------------------

EXPECTED_FIRST_VALUES = [0.476478831885013, 0.123531549007226, -0.123531549007226, -0.123531549007226]


def test_compensated_sum_keeps_what_plain_addition_loses() -> None:
    from app.core.vector_engine import compensated_sum

    # Added one by one, the 1.0 is lost next to 1e16. The compensated sum keeps it.
    assert compensated_sum([1e16, 1.0, -1e16]) == 1.0
    assert compensated_sum([0.1] * 10) == 1.0
    assert compensated_sum([]) == 0.0
    assert compensated_sum([2.5]) == 2.5


def test_compensated_sum_does_not_turn_an_overflow_into_nan() -> None:
    import math

    from app.core.vector_engine import compensated_sum

    assert compensated_sum([1e308, 1e308]) == math.inf
    assert compensated_sum([math.inf, 1.0]) == math.inf
    assert math.isnan(compensated_sum([math.inf, -math.inf]))


def test_compensated_sum_matches_the_builtin_sum_of_python_3_12_and_later() -> None:
    import math
    import sys

    import pytest

    from app.core.vector_engine import compensated_sum

    if sys.version_info < (3, 12):
        pytest.skip("Before Python 3.12 the built-in sum adds floats one by one; that is why this function exists.")
    # 200 lists of mixed sizes and signs, from a fixed formula so every run checks the same numbers.
    for case in range(200):
        length = 1 + (case * 37) % 300
        values = [math.sin(index * 12.9898 + case) * 10.0 ** ((index * 7 + case) % 17 - 8) for index in range(length)]
        assert compensated_sum(values) == sum(values)


def test_a_text_vector_is_the_same_on_every_python_version() -> None:
    from app.core.vector_engine import embed_text

    # Values recorded once. Before the compensated sum was written out, Python 3.11 gave
    # 0.22026087143464337 and 0.6293167755275525 for two of these.
    vector = embed_text("sub-500ms multilingual LLM search")
    assert len(vector) > 0
    assert abs(sum(v * v for v in vector) - 1.0) < 1e-12
    recorded = [round(v, 15) for v in vector if v != 0.0][:4]
    assert recorded == EXPECTED_FIRST_VALUES
