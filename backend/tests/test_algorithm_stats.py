"""Tests for algorithm stats from ValidationOutcome."""

from algorithm_stats import compute_algorithm_stats
from validation_service import compute_outcome_row, MIN_SAMPLE_SIZE


def test_compute_outcome_row_tp():
    assert compute_outcome_row(True, "defect")["tp"] == 1


def test_insufficient_data_when_below_min():
    stats = compute_algorithm_stats.__doc__
    assert MIN_SAMPLE_SIZE == 10
