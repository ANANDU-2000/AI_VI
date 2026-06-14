"""Tests for golden profile extraction."""

import os
import tempfile

import cv2
import numpy as np
import pytest

from engines.analysis.golden_profile import build_golden_profile, build_profile_summary


@pytest.fixture
def sample_image_path():
    img = np.zeros((120, 160, 3), dtype=np.uint8)
    img[20:100, 30:130] = (200, 180, 160)
    cv2.rectangle(img, (40, 40), (120, 80), (50, 50, 200), -1)
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "sample.jpg")
        cv2.imwrite(path, img)
        yield path


def test_build_golden_profile_shape_fields(sample_image_path):
    with tempfile.TemporaryDirectory() as out:
        result = build_golden_profile(sample_image_path, out, include_llm=False, api_key=None)
        assert result.profile["version"] == 1
        assert "shape" in result.profile
        assert result.profile["shape"]["side_count"] >= 3
        assert result.summary["width_px"] > 0
        assert len(result.summary["dominant_colors"]) == 5
        assert os.path.isfile(os.path.join(out, "edge_map.png"))


def test_build_profile_summary_from_dict():
    profile = {
        "category": {"name": "Electronic Parts", "confidence": 0.9},
        "shape": {"side_count": 4, "min_area_rect": {"w": 100, "h": 50}, "aspect_ratio": 2.0, "pixel_area": 5000},
        "color": {"dominant_lab": [[128, 128, 128]] * 5},
        "edges": {"line_segments": []},
    }
    summary = build_profile_summary(profile)
    assert summary["category_name"] == "Electronic Parts"
    assert summary["side_count"] == 4
