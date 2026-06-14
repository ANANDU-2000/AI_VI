"""Golden reference feature extraction pipeline."""

from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass, field
from typing import Any

import cv2
import numpy as np
from PIL import Image, ImageOps
from skimage.feature import local_binary_pattern

from engines.analysis.auto_crop import auto_crop_product, crop_box_to_dict
from session_utils import detect_category_heuristic


@dataclass
class GoldenProfileResult:
    profile: dict[str, Any]
    summary: dict[str, Any]
    asset_paths: dict[str, str] = field(default_factory=dict)
    llm_text_profile: dict[str, Any] | None = None


def _normalize_brightness(image: np.ndarray) -> np.ndarray:
    lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    l = clahe.apply(l)
    return cv2.cvtColor(cv2.merge([l, a, b]), cv2.COLOR_LAB2BGR)


def _load_with_exif(path: str) -> np.ndarray:
    pil = Image.open(path)
    pil = ImageOps.exif_transpose(pil)
    rgb = np.array(pil.convert("RGB"))
    return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)


def _grabcut_mask(image: np.ndarray) -> np.ndarray:
    h, w = image.shape[:2]
    mask = np.zeros((h, w), np.uint8)
    bgd = np.zeros((1, 65), np.float64)
    fgd = np.zeros((1, 65), np.float64)
    rect = (max(1, w // 10), max(1, h // 10), max(2, w - w // 5), max(2, h - h // 5))
    cv2.grabCut(image, mask, rect, bgd, fgd, 3, cv2.GC_INIT_WITH_RECT)
    return np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)


def _extract_shape(contour: np.ndarray, image_shape: tuple[int, ...]) -> dict[str, Any]:
    area = float(cv2.contourArea(contour))
    hull = cv2.convexHull(contour)
    hull_area = max(float(cv2.contourArea(hull)), 1.0)
    x, y, w, h = cv2.boundingRect(contour)
    img_area = max(image_shape[0] * image_shape[1], 1)
    peri = cv2.arcLength(contour, True)
    approx = cv2.approxPolyDP(contour, 0.02 * peri, True)
    rect = cv2.minAreaRect(contour)
    (cx, cy), radius = cv2.minEnclosingCircle(contour)
    rw, rh = rect[1]
    if rw < rh:
        rw, rh = rh, rw
    aspect = float(rw / max(rh, 1e-6))
    defects = []
    if len(contour) > 3:
        hull_idx = cv2.convexHull(contour, returnPoints=False)
        if hull_idx is not None:
            cdef = cv2.convexityDefects(contour, hull_idx)
            if cdef is not None:
                for i, d in enumerate(cdef):
                    if i >= 8:
                        break
                    _, _, _, depth = d[0]
                    defects.append({"depth": float(depth / 256.0), "index": i})
    points = [[int(p[0][0]), int(p[0][1])] for p in approx]
    return {
        "contour_points": points[:64],
        "side_count": len(approx),
        "min_area_rect": {"w": float(rw), "h": float(rh), "angle_deg": float(rect[2])},
        "min_enclosing_circle": {"cx": float(cx), "cy": float(cy), "radius": float(radius)},
        "aspect_ratio": aspect,
        "solidity": float(area / hull_area),
        "extent": float(area / max(w * h, 1)),
        "convexity_defects": defects,
        "bounding_box": {"x": int(x), "y": int(y), "w": int(w), "h": int(h)},
        "pixel_area": int(area),
    }


def _extract_color(image: np.ndarray, mask: np.ndarray) -> dict[str, Any]:
    lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB)
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
    pixels_lab = lab[mask > 0].reshape(-1, 3).astype(np.float32)
    if len(pixels_lab) < 50:
        pixels_lab = lab.reshape(-1, 3).astype(np.float32)
    k = min(5, max(1, len(pixels_lab) // 100))
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0)
    _, labels, centers = cv2.kmeans(pixels_lab, k, None, criteria, 3, cv2.KMEANS_PP_CENTERS)
    counts = np.bincount(labels.flatten(), minlength=k)
    order = np.argsort(-counts)
    dominant = [[float(centers[i][0]), float(centers[i][1]), float(centers[i][2])] for i in order[:5]]
    while len(dominant) < 5:
        dominant.append([0.0, 0.0, 0.0])
    h_ch = hsv[:, :, 0][mask > 0]
    s_ch = hsv[:, :, 1][mask > 0]
    lab_hist, _ = np.histogram(lab.reshape(-1, 3).flatten(), bins=32, range=(0, 255))
    lab_hist = (lab_hist / max(lab_hist.sum(), 1)).tolist()
    return {
        "dominant_lab": dominant,
        "hsv_ranges": {
            "h_min": int(np.min(h_ch)) if len(h_ch) else 0,
            "h_max": int(np.max(h_ch)) if len(h_ch) else 179,
            "s_min": int(np.min(s_ch)) if len(s_ch) else 0,
            "s_max": int(np.max(s_ch)) if len(s_ch) else 255,
        },
        "lab_histogram": lab_hist,
    }


def _extract_texture(gray: np.ndarray, mask: np.ndarray) -> dict[str, Any]:
    roi = gray.copy()
    roi[mask == 0] = 0
    lbp = local_binary_pattern(roi, 24, 3, method="uniform")
    hist, _ = np.histogram(lbp.ravel(), bins=256, range=(0, 255), density=True)
    h, w = gray.shape[:2]
    patch_size = min(h, w) // 4 or 1
    cx, cy = w // 2, h // 2
    x1 = max(0, cx - patch_size // 2)
    y1 = max(0, cy - patch_size // 2)
    gabor_energy = []
    for theta in np.linspace(0, np.pi, 8, endpoint=False):
        kernel = cv2.getGaborKernel((21, 21), 4.0, theta, 10.0, 0.5, 0, ktype=cv2.CV_32F)
        filtered = cv2.filter2D(gray, cv2.CV_32F, kernel)
        gabor_energy.append(float(np.mean(np.abs(filtered[mask > 0])) if np.any(mask > 0) else np.mean(np.abs(filtered))))
    return {
        "lbp_histogram": hist.tolist(),
        "gabor_energy": gabor_energy,
        "ssim_patch_bbox": {"x": x1, "y": y1, "w": patch_size, "h": patch_size},
    }


def _extract_edges(gray: np.ndarray, mask: np.ndarray) -> tuple[dict[str, Any], np.ndarray]:
    masked = gray.copy()
    masked[mask == 0] = 0
    edges = cv2.Canny(masked, 80, 180)
    lines = cv2.HoughLinesP(edges, 1, np.pi / 180, threshold=40, minLineLength=20, maxLineGap=8)
    segments = []
    if lines is not None:
        for line in lines[:40]:
            x1, y1, x2, y2 = line[0]
            length = float(np.hypot(x2 - x1, y2 - y1))
            angle = float(np.degrees(np.arctan2(y2 - y1, x2 - x1)))
            segments.append({"x1": int(x1), "y1": int(y1), "x2": int(x2), "y2": int(y2), "length": length, "angle_deg": angle})
    return {"line_segments": segments, "edge_map_path": "edge_map.png"}, edges


def _detect_category(image: np.ndarray, api_key: str | None, model_name: str) -> dict[str, Any]:
    if api_key:
        try:
            from category_detect import detect_category_from_image

            data = detect_category_from_image(image, api_key, model_name)
            return {
                "name": data["category_name"],
                "subcategory": data.get("product_type", ""),
                "confidence": data.get("confidence", 0.5),
                "source": "llm",
                "reasoning": data.get("reasoning", ""),
            }
        except Exception:
            pass
    name = detect_category_heuristic(image)
    return {"name": name, "subcategory": "", "confidence": 0.4, "source": "heuristic", "reasoning": ""}


def _llm_text_profile(image: np.ndarray, api_key: str, model_name: str) -> dict[str, Any]:
    import base64

    from openai import OpenAI

    _, buffer = cv2.imencode(".jpg", image)
    img_b64 = base64.b64encode(buffer).decode("utf-8")
    prompt = """Describe this golden reference product for quality inspection.
Return ONLY valid JSON:
{
  "material": string,
  "finish": string,
  "features": [string],
  "expected_defect_types": [string]
}"""
    client = OpenAI(api_key=api_key)
    response = client.chat.completions.create(
        model=model_name,
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{img_b64}"}},
                ],
            }
        ],
        max_tokens=400,
    )
    text = response.choices[0].message.content or "{}"
    match = re.search(r"\{.*\}", text, re.DOTALL)
    return json.loads(match.group() if match else text)


def build_profile_summary(profile: dict[str, Any]) -> dict[str, Any]:
    shape = profile.get("shape", {})
    color = profile.get("color", {})
    cat = profile.get("category", {})
    rect = shape.get("min_area_rect", {})
    return {
        "category_name": cat.get("name", "Others"),
        "subcategory": cat.get("subcategory", ""),
        "confidence": cat.get("confidence", 0),
        "side_count": shape.get("side_count", 0),
        "width_px": round(rect.get("w", 0), 1),
        "height_px": round(rect.get("h", 0), 1),
        "aspect_ratio": round(shape.get("aspect_ratio", 0), 3),
        "pixel_area": shape.get("pixel_area", 0),
        "dominant_colors": color.get("dominant_lab", [])[:5],
        "edge_segment_count": len(profile.get("edges", {}).get("line_segments", [])),
    }


def build_golden_profile(
    image_path: str,
    output_dir: str,
    *,
    include_llm: bool = False,
    api_key: str | None = None,
    model_name: str = "gpt-4o",
) -> GoldenProfileResult:
    os.makedirs(output_dir, exist_ok=True)
    raw = _load_with_exif(image_path)
    normalized = _normalize_brightness(raw)
    cropped, crop_box = auto_crop_product(normalized)
    mask = _grabcut_mask(cropped)
    gray = cv2.cvtColor(cropped, cv2.COLOR_BGR2GRAY)

    contours, _ = cv2.findContours((mask > 0).astype(np.uint8) * 255, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        contours, _ = cv2.findContours(gray, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    largest = max(contours, key=cv2.contourArea) if contours else np.array([[[0, 0]], [[1, 0]], [[1, 1]], [[0, 1]]])

    shape = _extract_shape(largest, cropped.shape)
    color = _extract_color(cropped, mask)
    texture = _extract_texture(gray, mask)
    edges_meta, edge_map = _extract_edges(gray, mask)
    category = _detect_category(cropped, api_key, model_name)

    edge_path = os.path.join(output_dir, "edge_map.png")
    cv2.imwrite(edge_path, edge_map)
    mask_path = os.path.join(output_dir, "mask.png")
    cv2.imwrite(mask_path, mask)
    patch = texture["ssim_patch_bbox"]
    ssim_patch = cropped[patch["y"] : patch["y"] + patch["h"], patch["x"] : patch["x"] + patch["w"]]
    ssim_path = os.path.join(output_dir, "ssim_patch.png")
    cv2.imwrite(ssim_path, ssim_patch)

    llm_profile = None
    if include_llm and api_key:
        try:
            llm_profile = _llm_text_profile(cropped, api_key, model_name)
        except Exception:
            llm_profile = None

    profile: dict[str, Any] = {
        "version": 1,
        "preprocess": {
            "brightness_norm": True,
            "exif_rotation": True,
            "crop_box": crop_box_to_dict(crop_box),
            "pixel_area": shape.get("pixel_area", 0),
        },
        "category": category,
        "shape": shape,
        "color": color,
        "texture": texture,
        "edges": {**edges_meta, "edge_map_path": edge_path, "ssim_patch_path": ssim_path},
        "llm_text_profile": llm_profile,
    }

    summary = build_profile_summary(profile)
    return GoldenProfileResult(
        profile=profile,
        summary=summary,
        asset_paths={"edge_map": edge_path, "mask": mask_path, "ssim_patch": ssim_path},
        llm_text_profile=llm_profile,
    )
