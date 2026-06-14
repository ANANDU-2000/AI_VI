import type {
  AlgorithmInfo,
  Detection,
  InspectionSession,
  ProductCategory,
  SessionMetrics,
  Ticket,
} from '../types';

const API = '/api';

function roleHeaders(): Record<string, string> {
  const role = localStorage.getItem('aivi_role') || 'operator';
  return { 'X-AIVI-Role': role };
}

async function fetchWithRetry(url: string, init?: RequestInit, retries = 2): Promise<Response> {
  let lastError: Error | null = null;
  const headers = { ...roleHeaders(), ...(init?.headers as Record<string, string> | undefined) };
  const mergedInit = { ...init, headers };
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, mergedInit);
      if (res.ok || res.status < 500) return res;
      lastError = new Error(`HTTP ${res.status}`);
    } catch (e) {
      lastError = e instanceof Error ? e : new Error('Network error');
    }
    await new Promise((r) => setTimeout(r, 300 * (i + 1)));
  }
  throw lastError ?? new Error('Request failed');
}

export async function globalSearch(q: string) {
  const res = await fetchWithRetry(`${API}/search?q=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error('Search failed');
  return res.json();
}

export async function fetchSystemHealth() {
  const res = await fetchWithRetry(`${API}/system/health`);
  if (!res.ok) throw new Error('System health unavailable');
  return res.json();
}

export async function fetchValidationMetrics(sessionId?: number) {
  const qs = sessionId ? `?session_id=${sessionId}` : '';
  const res = await fetchWithRetry(`${API}/validation/metrics${qs}`);
  if (!res.ok) throw new Error('Validation metrics failed');
  return res.json();
}

export async function submitValidationReview(payload: Record<string, unknown>) {
  const res = await fetchWithRetry(`${API}/validation/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Review failed');
  return res.json();
}

export async function fetchAlgorithmDetail(id: string) {
  const res = await fetchWithRetry(`${API}/algorithms/detail/${id}`);
  if (!res.ok) throw new Error('Algorithm not found');
  return res.json();
}

export interface AlgorithmFilters {
  mode?: string;
  family?: string;
  implementation_status?: string;
  defect_type?: string;
  search?: string;
  gpu_required?: boolean;
}

export async function fetchAlgorithmsFiltered(filters: AlgorithmFilters = {}): Promise<AlgorithmInfo[]> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== '') params.set(k, String(v));
  });
  const qs = params.toString();
  const res = await fetchWithRetry(`${API}/algorithms${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Failed to fetch algorithms');
  return res.json();
}

export async function fetchCategories(): Promise<ProductCategory[]> {
  const res = await fetch(`${API}/categories`);
  if (!res.ok) throw new Error('Failed to fetch categories');
  return res.json();
}

export async function assignCategoryAlgorithms(
  categoryId: number,
  payload: { primary: string[]; secondary?: string[]; with_ai?: string[]; notes?: string }
) {
  const res = await fetch(`${API}/categories/${categoryId}/algorithm-assignments`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to assign category algorithms');
  return res.json();
}

export async function fetchCategoryRecommendations(categoryId: number) {
  const res = await fetch(`${API}/categories/${categoryId}/algorithm-recommendations`);
  if (!res.ok) throw new Error('Failed to fetch recommendations');
  return res.json();
}

export async function detectProductCategory(image: File): Promise<{
  category_name: string;
  confidence: number;
  product_type?: string;
  reasoning?: string;
}> {
  const form = new FormData();
  form.append('image', image);
  const res = await fetch(`${API}/detect-category`, { method: 'POST', body: form });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const detail = (body as { detail?: string }).detail;
    if (res.status === 400 && detail?.toLowerCase().includes('api key')) {
      throw new Error('Auto-detection failed — add OpenAI API key in Settings → API Keys');
    }
    throw new Error(detail || 'Auto-detection failed');
  }
  return res.json();
}

export async function previewGoldenProfile(
  image: File,
  includeLlm = false
): Promise<{
  status: string;
  summary: import('../types').GoldenProfileSummary;
  profile: Record<string, unknown>;
  tolerances: import('../types').ToleranceConfig;
  category_checks: Record<string, boolean>;
  llm_text_profile?: Record<string, unknown> | null;
}> {
  const form = new FormData();
  form.append('image', image);
  form.append('include_llm', String(includeLlm));
  const res = await fetch(`${API}/golden-profile/preview`, { method: 'POST', body: form });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { detail?: string }).detail || 'Golden profile build failed');
  }
  return res.json();
}

export async function patchSessionTolerances(sessionId: number, tolerances: Partial<import('../types').ToleranceConfig>) {
  const res = await fetchWithRetry(`${API}/sessions/${sessionId}/tolerances`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(tolerances),
  });
  if (!res.ok) throw new Error('Failed to update tolerances');
  return res.json();
}

export async function patchSessionCategoryChecks(sessionId: number, checks: Record<string, boolean>) {
  const res = await fetchWithRetry(`${API}/sessions/${sessionId}/category-checks`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ checks }),
  });
  if (!res.ok) throw new Error('Failed to update category checks');
  return res.json();
}

export function reportsExportCsvUrl(startDate?: string, endDate?: string): string {
  const params = new URLSearchParams();
  if (startDate) params.set('start_date', startDate);
  if (endDate) params.set('end_date', endDate);
  const qs = params.toString();
  return `${API}/reports/export/csv${qs ? `?${qs}` : ''}`;
}

export function reportsExportValidationCsvUrl(): string {
  return `${API}/reports/export/validation/csv`;
}

export function reportsExportPdfUrl(): string {
  return `${API}/reports/export/pdf`;
}

export function reportsExportXlsxUrl(): string {
  return `${API}/reports/export/xlsx`;
}

export async function fetchUsers() {
  const res = await fetchWithRetry(`${API}/users`);
  if (!res.ok) throw new Error('Failed to fetch users');
  return res.json();
}

export function setActiveRole(role: string) {
  localStorage.setItem('aivi_role', role);
}

export async function fetchAlgorithms(mode?: string): Promise<AlgorithmInfo[]> {
  const url = mode ? `${API}/algorithms?mode=${mode}` : `${API}/algorithms`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch algorithms');
  return res.json();
}

export async function fetchAlgorithmSuggestions(): Promise<import('../types').AlgorithmSuggestion[]> {
  const res = await fetch(`${API}/algorithms/suggestions`);
  if (!res.ok) throw new Error('Failed to fetch suggestions');
  return res.json();
}

export async function updateAlgorithmOverride(
  algorithmId: string,
  enabled?: boolean,
  params?: Record<string, unknown>
) {
  const res = await fetch(`${API}/algorithms/overrides`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ algorithm_id: algorithmId, enabled, params }),
  });
  if (!res.ok) throw new Error('Failed to update algorithm override');
  return res.json();
}

export async function testAlgorithm(
  algorithmId: string,
  referenceFile: File,
  sampleFile: File,
  params?: Record<string, unknown>
) {
  const form = new FormData();
  form.append('algorithm_id', algorithmId);
  form.append('reference', referenceFile);
  form.append('sample', sampleFile);
  form.append('params_json', JSON.stringify(params ?? {}));
  const res = await fetch(`${API}/algorithms/test`, { method: 'POST', body: form });
  if (!res.ok) throw new Error('Algorithm test failed');
  return res.json();
}

export async function compareAlgorithms(
  algorithmIds: string[],
  referenceFile: File,
  sampleFile: File
) {
  const form = new FormData();
  form.append('algorithm_ids', JSON.stringify(algorithmIds));
  form.append('reference', referenceFile);
  form.append('sample', sampleFile);
  const res = await fetch(`${API}/algorithms/compare`, { method: 'POST', body: form });
  if (!res.ok) throw new Error('Algorithm compare failed');
  return res.json();
}

export async function createSession(formData: FormData): Promise<InspectionSession> {
  const res = await fetchWithRetry(`${API}/sessions`, { method: 'POST', body: formData });
  if (!res.ok) throw new Error('Failed to create session');
  return res.json();
}

export async function patchSession(sessionId: number, payload: Record<string, unknown>) {
  const params = new URLSearchParams();
  Object.entries(payload).forEach(([k, v]) => {
    if (v != null) params.set(k, String(v));
  });
  const res = await fetchWithRetry(`${API}/sessions/${sessionId}?${params}`, { method: 'PATCH' });
  if (!res.ok) throw new Error('Failed to update session');
  return res.json();
}

export async function getSession(sessionId: number): Promise<InspectionSession> {
  const res = await fetch(`${API}/sessions/${sessionId}`);
  if (!res.ok) throw new Error('Failed to fetch session');
  return res.json();
}

export async function inspectImage(sessionId: number, imageB64: string) {
  const form = new FormData();
  form.append('image_b64', imageB64);
  const res = await fetch(`${API}/sessions/${sessionId}/inspect`, { method: 'POST', body: form });
  if (!res.ok) throw new Error('Inspection failed');
  return res.json();
}

export async function fetchDetections(sessionId: number): Promise<Detection[]> {
  const res = await fetch(`${API}/sessions/${sessionId}/detections`);
  if (!res.ok) throw new Error('Failed to fetch detections');
  return res.json();
}

export async function fetchMetrics(sessionId: number): Promise<SessionMetrics> {
  const res = await fetch(`${API}/sessions/${sessionId}/metrics`);
  if (!res.ok) throw new Error('Failed to fetch metrics');
  return res.json();
}

export interface TicketFilters {
  status?: string;
  severity?: string;
  category_id?: number;
  algorithm_id?: string;
  start_date?: string;
  end_date?: string;
  page?: number;
  limit?: number;
}

export async function fetchTickets(filters: TicketFilters = {}): Promise<Ticket[]> {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.severity) params.set('severity', filters.severity);
  if (filters.category_id) params.set('category_id', String(filters.category_id));
  if (filters.algorithm_id) params.set('algorithm_id', filters.algorithm_id);
  if (filters.start_date) params.set('start_date', filters.start_date);
  if (filters.end_date) params.set('end_date', filters.end_date);
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  const qs = params.toString();
  const res = await fetch(`${API}/tickets${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Failed to fetch tickets');
  return res.json();
}

export async function getTicket(ticketId: number): Promise<Ticket> {
  const res = await fetch(`${API}/tickets/${ticketId}`);
  if (!res.ok) throw new Error('Failed to fetch ticket');
  return res.json();
}

export async function updateTicket(
  ticketId: number,
  status: string,
  inspector_notes?: string,
  action_taken?: string,
  reviewed_by?: string,
  root_cause?: string,
  owner_team?: string
): Promise<Ticket> {
  const res = await fetch(`${API}/tickets/${ticketId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, inspector_notes, action_taken, reviewed_by, root_cause, owner_team }),
  });
  if (!res.ok) throw new Error('Failed to update ticket');
  return res.json();
}

export async function bulkUpdateTickets(
  ticketIds: number[],
  status: string,
  inspector_notes?: string
): Promise<Ticket[]> {
  const res = await fetch(`${API}/tickets/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticket_ids: ticketIds, status, inspector_notes }),
  });
  if (!res.ok) throw new Error('Failed to bulk update tickets');
  return res.json();
}

export async function fetchAdminSettings(): Promise<Record<string, string | number>> {
  const res = await fetch(`${API}/admin/settings`);
  if (!res.ok) throw new Error('Failed to fetch settings');
  return res.json();
}

export async function updateAdminSettings(settings: Record<string, unknown>) {
  const res = await fetch(`${API}/admin/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
  if (!res.ok) throw new Error('Failed to update settings');
  return res.json();
}

export async function testOpenAIConnection(): Promise<{ status: string; message: string }> {
  const res = await fetch(`${API}/admin/test-openai`, { method: 'POST' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || 'OpenAI test failed');
  }
  return res.json();
}

export async function fetchReportsSummary(startDate?: string, endDate?: string) {
  const params = new URLSearchParams();
  if (startDate) params.set('start_date', startDate);
  if (endDate) params.set('end_date', endDate);
  const res = await fetch(`${API}/reports/summary?${params}`);
  if (!res.ok) throw new Error('Failed to fetch reports');
  return res.json();
}

export async function fetchReportDetections(startDate?: string, endDate?: string) {
  const params = new URLSearchParams();
  if (startDate) params.set('start_date', startDate);
  if (endDate) params.set('end_date', endDate);
  const res = await fetch(`${API}/reports/detections?${params}`);
  if (!res.ok) throw new Error('Failed to fetch report detections');
  return res.json();
}

export function imageUrl(path: string | null | undefined): string {
  if (!path) return '';
  if (path.startsWith('http') || path.startsWith('data:')) return path;
  const normalized = path.replace(/\\/g, '/').replace(/^\.\//, '');
  if (normalized.startsWith('uploads/')) return `/${normalized}`;
  if (normalized.startsWith('/uploads/')) return normalized;
  const idx = normalized.indexOf('uploads/');
  if (idx >= 0) return `/${normalized.slice(idx)}`;
  return `/uploads/${normalized}`;
}
