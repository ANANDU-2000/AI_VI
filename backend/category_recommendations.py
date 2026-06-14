CATEGORY_RECOMMENDATIONS: dict[str, dict] = {
    "Automotive Parts": {
        "primary": ["canny_edge", "ssim", "contour_analysis"],
        "secondary": ["color_hsv", "morphological"],
        "with_ai": ["yolov8", "unet_segmentation"],
        "notes": "Scratch and crack detection critical. SSIM good for dent/dimensional. Canny for edge defects.",
    },
    "Electronic Parts": {
        "primary": ["blob_detection", "template_match", "roi_inspection"],
        "secondary": ["pixel_diff"],
        "with_ai": ["yolov8", "patchcore"],
        "notes": "Blob for solder balls. Template matching for component presence/orientation. ROI for specific PCB zones.",
    },
    "Building Materials": {
        "primary": ["texture_lbp", "canny_edge", "histogram_anomaly"],
        "secondary": ["ssim"],
        "with_ai": ["yolov8", "efficientnet"],
        "notes": "Texture LBP key for wood grain and tile pattern anomaly. Histogram for surface coating.",
    },
    "Nonferrous Metals": {
        "primary": ["ssim", "canny_edge", "color_hsv"],
        "secondary": ["contour_analysis"],
        "with_ai": ["yolov8", "autoencoder"],
        "notes": "Color HSV for rust/corrosion. SSIM for dent on aluminium. Canny for surface scratches.",
    },
    "Raw Materials": {
        "primary": ["texture_lbp", "ssim", "pixel_diff"],
        "secondary": ["histogram_anomaly"],
        "with_ai": ["autoencoder", "resnet_classifier"],
        "notes": "Autoencoder ideal: learns 'normal' from clean samples. No labeled defect images needed.",
    },
    "Food": {
        "primary": ["blob_detection", "color_hsv", "template_match"],
        "secondary": ["histogram_anomaly"],
        "with_ai": ["yolov8", "openai_vision"],
        "notes": "Blob/YOLO for foreign objects. Template matching for label/print check. OpenAI for unknown defect types.",
    },
    "Medical": {
        "primary": ["blob_detection", "template_match", "ssim"],
        "secondary": ["roi_inspection"],
        "with_ai": ["patchcore", "openai_vision"],
        "notes": "High precision required. PatchCore for pill anomaly detection. OpenAI for explainability.",
    },
    "Others": {
        "primary": ["ssim", "pixel_diff", "contour_analysis"],
        "secondary": ["canny_edge"],
        "with_ai": ["autoencoder", "openai_vision"],
        "notes": "Start with SSIM + pixel diff as baseline. Autoencoder trains unsupervised on whatever is normal.",
    },
}

DEFAULT_RECOMMENDATION = {
    "primary": ["ssim", "pixel_diff", "rule_pipeline"],
    "secondary": ["canny_edge"],
    "with_ai": ["autoencoder", "openai_vision"],
    "notes": "General-purpose default pipeline",
}


def get_recommendations_for_category(category_name: str) -> dict:
    return CATEGORY_RECOMMENDATIONS.get(category_name, DEFAULT_RECOMMENDATION)
