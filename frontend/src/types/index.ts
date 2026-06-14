export interface BoundingBox {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  color: 'green' | 'red';
}

export interface Detection {
  id: number;
  session_id: number;
  inspection_run_id?: number | null;
  algorithm_id: string;
  verdict: 'PASS' | 'FAIL' | 'ERROR';
  confidence: number;
  parameters: Record<string, unknown>;
  product_id?: string | null;
  raw_image_path: string | null;
  annotated_image_path: string | null;
  bounding_boxes: BoundingBox[];
  error_message: string | null;
  created_at: string;
}

export interface AuditEntry {
  action: string;
  actor: string;
  timestamp: string;
  notes?: string | null;
}

export interface DefectParams {
  defect_area_px: number;
  defect_location: string;
  severity_score: number;
  tolerance_exceeded: boolean;
  dimension_error_mm?: number | null;
}

export interface Ticket {
  id: number;
  ticket_id: string;
  detection_id: number;
  status: 'open' | 'under_review' | 'reviewed' | 'approved' | 'rejected' | 'resolved' | 'escalated';
  root_cause?: string | null;
  owner_team?: string | null;
  inspection_run_id?: number | null;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  defect_type: string;
  inspector_notes: string | null;
  action_taken: string | null;
  reviewed_by: string | null;
  created_at: string;
  reviewed_at: string | null;
  algorithm_id?: string | null;
  algorithm_used?: string | null;
  detection_mode?: string | null;
  confidence?: number | null;
  verdict?: string | null;
  product_id?: string | null;
  product_category?: string | null;
  session_id?: number | null;
  raw_image_path?: string | null;
  annotated_image_path?: string | null;
  diff_image_path?: string | null;
  heatmap_path?: string | null;
  defect_params?: DefectParams;
  audit_trail?: AuditEntry[];
  processing_time_ms?: number | null;
}

export interface AlgorithmMetrics {
  algorithm_id: string;
  total: number;
  passed: number;
  failed: number;
  errors: number;
}

export interface SessionMetrics {
  session_id: number;
  total: number;
  passed: number;
  failed: number;
  errors: number;
  ticket_count: number;
  pending_review?: number;
  precision: number | null;
  recall: number | null;
  f1?: number | null;
  accuracy?: number | null;
  assured_precision?: number | null;
  assured_recall?: number | null;
  false_positive_rate?: number | null;
  false_negative_rate?: number | null;
  avg_confidence?: number | null;
  avg_processing_ms?: number | null;
  reviewed_sample_size?: number;
  tickets_to_review?: number;
  insufficient_data?: boolean;
  per_algorithm: AlgorithmMetrics[];
}

export interface InspectionRun {
  id: number;
  session_id: number;
  product_id: string;
  final_verdict: string;
  final_confidence: number;
  fusion_strategy: string;
  constituent_results: Array<Record<string, unknown>>;
  llm_explanation?: Record<string, unknown>;
  diff_image_path?: string | null;
  heatmap_path?: string | null;
}

export type ImplementationStatus = 'live' | 'requires_model' | 'requires_api_key' | 'planned';

export interface ProductCategory {
  id: number;
  name: string;
  description: string | null;
  defect_types?: string[];
}

export interface CategoryRecommendations {
  category_id: number;
  category_name: string;
  primary: string[];
  secondary: string[];
  with_ai?: string[];
  notes: string;
}

export interface AlgorithmSuggestion {
  algorithm_id: string;
  type: string;
  message: string;
  suggested_param?: string;
  current_value?: unknown;
  suggested_value?: unknown;
}

export interface AlgorithmInfo {
  id: string;
  name: string;
  mode: 'without_ai' | 'with_ai' | 'combined';
  description: string;
  enabled: boolean;
  available: boolean;
  detection_type?: string | null;
  best_for?: string[];
  detects?: string[];
  requires_reference?: boolean;
  default_params?: Record<string, unknown>;
  avg_ms?: number | null;
  fail_rate?: number | null;
  false_positive_rate?: number | null;
  precision?: number | null;
  recall?: number | null;
  license?: string | null;
  requires_gpu?: boolean | null;
  ram_mb?: number | null;
  speed_ms?: string | null;
  precision_range?: number[] | null;
  recall_range?: number[] | null;
  map_50?: number[] | null;
  note?: string | null;
  weights_source?: string | null;
  training_dataset?: string | null;
  known_bias?: string | null;
  mitigation?: string | null;
  pipeline_stage?: string | null;
  implementation_status?: ImplementationStatus | string | null;
  family?: string | null;
  docs_url?: string | null;
  paper_url?: string | null;
  github_url?: string | null;
  published_benchmark?: Record<string, unknown> | null;
  measured_stats?: Record<string, unknown> | null;
  limitations?: string[];
  pros?: string[];
  cons?: string[];
}

export interface InspectionSession {
  id: number;
  category_id: number;
  category_name: string;
  reference_image_path: string;
  input_mode: string;
  selected_algorithms: string[];
  created_at: string;
}

export type InputMode = 'camera' | 'video' | 'image';

export interface GoldenProfileSummary {
  category_name: string;
  subcategory?: string;
  confidence: number;
  side_count: number;
  width_px: number;
  height_px: number;
  aspect_ratio: number;
  pixel_area: number;
  dominant_colors: number[][];
  edge_segment_count?: number;
}

export interface ToleranceConfig {
  contour_area_tolerance_pct: number;
  color_delta_e_max: number;
  min_defect_size_px: number;
  template_match_min: number;
  ssim_min: number;
  contour_iou_min: number;
  fusion_threshold?: number;
  rule_weight?: number;
  llm_weight?: number;
}

export interface RegionFinding {
  id: string;
  bbox: { x: number; y: number; w: number; h: number; label?: string; color?: string };
  type: string;
  severity: string;
  area_px2: number;
  area_pct: number;
  algorithms: string[];
  severity_score: number;
  llm_description?: string;
  metrics?: Record<string, number>;
}

export interface RunMetrics {
  shape_match_pct?: number;
  contour_iou?: number;
  area_diff_px2?: number;
  area_diff_pct?: number;
  side_count_ref?: number;
  side_count_cap?: number;
  min_area_rect_angle_delta?: number;
  color_delta_e?: number;
  ssim_score?: number;
  edge_diff_regions?: number;
  edge_diff_px?: number;
  blob_count?: number;
  llm_finding_count?: number;
  fusion_confidence?: number;
  defect_severity?: string;
  process_time_ms?: number;
  alignment_ok?: boolean;
  template_match_score?: number;
  within_tolerance?: Record<string, boolean>;
}

export interface WsMessage {
  type: string;
  detection?: Detection;
  ticket?: Ticket;
  metrics?: SessionMetrics;
  session_id?: number;
  message?: string;
  crop_box?: { x: number; y: number; w: number; h: number };
  cropped_image_path?: string;
}
