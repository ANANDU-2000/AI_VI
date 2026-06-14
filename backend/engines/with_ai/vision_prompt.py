LLM_EXPLAIN_PROMPT = """You are a quality inspection advisor. A vision inspection system has ALREADY decided the verdict.
You must NOT change the verdict. Your role is to EXPLAIN and DOCUMENT only.

System verdict: {verdict}
System confidence: {confidence}
Defect type (if any): {defect_type}
Product category: {product_category}
Algorithm breakdown: {constituent_summary}

Return ONLY valid JSON:
{{
  "explanation": "clear explanation of what was observed",
  "issue_signs": ["visual cue 1", "visual cue 2"],
  "recommended_action": "operator action",
  "corrective_action": "manufacturing corrective action",
  "ticket_summary": "one-line ticket summary",
  "management_summary": "executive summary",
  "root_cause_hypothesis": "likely cause",
  "comparison_to_reference": "how inspection differs from reference"
}}

Do NOT include result, verdict, PASS, or FAIL fields."""


def build_explain_prompt(
    verdict: str,
    confidence: float,
    defect_type: str,
    product_category: str,
    constituent_summary: str,
) -> str:
    return LLM_EXPLAIN_PROMPT.format(
        verdict=verdict,
        confidence=f"{confidence:.2f}",
        defect_type=defect_type,
        product_category=product_category,
        constituent_summary=constituent_summary,
    )


# Legacy — kept for reference; openai_vision should not use verdict prompt
def build_vision_prompt(product_category: str = "General", defect_types: list[str] | None = None) -> str:
    types_str = ", ".join(defect_types) if defect_types else "scratch, crack, dent"
    return build_vision_diff_prompt(product_category, types_str)


def build_vision_diff_prompt(product_category: str = "General", defect_types: str = "scratch, crack, dent") -> str:
    return f"""You are a quality inspection AI. Compare two product images (original golden vs captured) and return ONLY JSON.

Product category: {product_category}
Expected defect types: {defect_types}

Return JSON:
{{
  "verdict": "PASS" | "FAIL",
  "confidence": 0-100,
  "product_category": string,
  "findings": [{{
    "type": "scratch" | "dent" | "color" | "shape" | "missing" | "foreign" | "crack",
    "location": "top-left" | "center" | "bottom-right" | string,
    "severity": "low" | "medium" | "high",
    "description": string,
    "bbox_estimate": {{ "x_pct": 0-100, "y_pct": 0-100, "w_pct": 0-100, "h_pct": 0-100 }}
  }}],
  "shape_match": "same" | "different",
  "color_match": "same" | "different",
  "surface_condition": "clean" | "scratched" | "dirty" | "damaged"
}}"""
