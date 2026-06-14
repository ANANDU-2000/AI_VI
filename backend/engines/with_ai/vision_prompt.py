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
    return build_explain_prompt("PASS", 0.0, "unknown", product_category, f"defect types: {types_str}")
