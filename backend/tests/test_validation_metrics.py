"""Unit tests for validation outcome and metrics computation."""

from validation_service import compute_outcome_row, human_label_from_status


def test_tp_when_algo_fail_and_human_defect():
    row = compute_outcome_row(predicted_defect=True, human_label="defect")
    assert row == {"tp": 1, "fp": 0, "tn": 0, "fn": 0}


def test_fp_when_algo_fail_and_human_no_defect():
    row = compute_outcome_row(predicted_defect=True, human_label="no_defect")
    assert row == {"tp": 0, "fp": 1, "tn": 0, "fn": 0}


def test_tn_when_algo_pass_and_human_no_defect():
    row = compute_outcome_row(predicted_defect=False, human_label="no_defect")
    assert row == {"tp": 0, "fp": 0, "tn": 1, "fn": 0}


def test_fn_when_algo_pass_and_human_defect():
    row = compute_outcome_row(predicted_defect=False, human_label="defect")
    assert row == {"tp": 0, "fp": 0, "tn": 0, "fn": 1}


def test_human_label_from_approved():
    assert human_label_from_status("approved") == "defect"


def test_human_label_from_rejected():
    assert human_label_from_status("rejected") == "no_defect"


def test_human_label_from_resolved_pass():
    assert human_label_from_status("resolved", "pass_product") == "no_defect"
