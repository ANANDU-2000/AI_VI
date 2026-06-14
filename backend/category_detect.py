"""OpenAI Vision product category detection from a reference image."""

import base64
import json
import re
from typing import Any

import cv2
import numpy as np

CATEGORY_PROMPT = """Analyze this product image and identify the product category.

Return ONLY valid JSON:
{
  "category_name": "Automotive Parts" | "Electronic Parts" | "Building Materials" | "Nonferrous Metals" | "Raw Materials" | "Food" | "Medical" | "Others",
  "confidence": 0.0-1.0,
  "product_type": "brief description of what you see",
  "reasoning": "one sentence why"
}"""

VALID_CATEGORIES = {
    "Automotive Parts",
    "Electronic Parts",
    "Building Materials",
    "Nonferrous Metals",
    "Raw Materials",
    "Food",
    "Medical",
    "Others",
}


def detect_category_from_image(image: np.ndarray, api_key: str, model_name: str = "gpt-4o") -> dict[str, Any]:
    if not api_key:
        raise ValueError("OpenAI API key not configured in Settings")

    _, buffer = cv2.imencode(".jpg", image)
    img_b64 = base64.b64encode(buffer).decode("utf-8")

    from openai import OpenAI

    client = OpenAI(api_key=api_key)
    response = client.chat.completions.create(
        model=model_name,
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": CATEGORY_PROMPT},
                    {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{img_b64}"}},
                ],
            }
        ],
        max_tokens=200,
    )
    text = response.choices[0].message.content or "{}"
    match = re.search(r"\{.*\}", text, re.DOTALL)
    data = json.loads(match.group() if match else text)

    category_name = str(data.get("category_name", "Others"))
    if category_name not in VALID_CATEGORIES:
        for valid in VALID_CATEGORIES:
            if valid.lower() in category_name.lower() or category_name.lower() in valid.lower():
                category_name = valid
                break
        else:
            category_name = "Others"

    confidence = float(data.get("confidence", 0.5))
    confidence = max(0.0, min(1.0, confidence))

    return {
        "category_name": category_name,
        "confidence": confidence,
        "product_type": str(data.get("product_type", "")),
        "reasoning": str(data.get("reasoning", "")),
    }
