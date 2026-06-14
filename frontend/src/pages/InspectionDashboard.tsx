import { useCallback, useEffect, useMemo, useState } from 'react';
import { createSession, detectProductCategory, fetchAdminSettings, fetchAlgorithmsFiltered, fetchCategories, fetchCategoryRecommendations, fetchDetections, fetchMetrics, fetchTickets, inspectImage, previewGoldenProfile } from '../api/client';
import AlertBanner from '../components/AlertBanner';
import FusionStrip from '../components/FusionStrip';
import ProductAlgoCard from '../components/inspection/ProductAlgoCard';
import AlgorithmFindingsPanel from '../components/inspection/AlgorithmFindingsPanel';
import DetectionDetailDrawer from '../components/inspection/DetectionDetailDrawer';
import InspectionMetricsDonut from '../components/inspection/InspectionMetricsDonut';
import InspectionDeepMetrics from '../components/inspection/InspectionDeepMetrics';
import RegionDetailPanel from '../components/inspection/RegionDetailPanel';
import InputSetup from '../components/inspection/InputSetup';
import LiveInspectionZone from '../components/inspection/LiveInspectionZone';
import WireframeBottomRow from '../components/inspection/WireframeBottomRow';
import InspectionGridLayout from '../components/layout/InspectionGridLayout';
import SurfaceCard from '../components/layout/SurfaceCard';
import PageShell from '../components/PageShell';
import { useDetection } from '../hooks/useDetection';
import { useWebSocket } from '../hooks/useWebSocket';
import { theme } from '../styles/theme';
import { playAlert } from '../utils/sound';
import { buildProductRuns, type ProductRun } from '../utils/productRuns';
import { buildDifferenceSummary } from '../utils/differenceSummary';
import { selectDetectionBoxes, selectDetectionBoxesForRun, type CropBox } from '../utils/selectDetectionBoxes';
import type { AlgorithmInfo, BoundingBox, CategoryRecommendations, Detection as DetectionType, GoldenProfileSummary, InputMode, InspectionSession, ProductCategory, RegionFinding, RunMetrics, Ticket, ToleranceConfig, WsMessage } from '../types';

type AlgoTab = 'without_ai' | 'with_ai' | 'combined';

const LLM_ALGO_IDS = new Set(['openai_vision', 'gemini_vision', 'claude_vision']);

function LiveDot({ live }: { live: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 600, color: live ? theme.colors.success : theme.colors.textMuted }}>
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          background: live ? theme.colors.success : theme.colors.textMuted,
          boxShadow: live ? `0 0 6px ${theme.colors.success}` : undefined,
        }}
      />
      {live ? 'LIVE' : 'OFFLINE'}
    </span>
  );
}

export default function InspectionDashboard() {
  const [session, setSession] = useState<InspectionSession | null>(null);
  const [algorithms, setAlgorithms] = useState<AlgorithmInfo[]>([]);
  const [selected, setSelected] = useState<string[]>(['rule_pipeline']);
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [referencePreview, setReferencePreview] = useState<string | null>(null);
  const [inputSource, setInputSource] = useState<InputMode>('camera');
  const [algoTab, setAlgoTab] = useState<AlgoTab>('without_ai');
  const [algoSearch, setAlgoSearch] = useState('');
  const [openaiReady, setOpenaiReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [inspectError, setInspectError] = useState('');
  const [inspecting, setInspecting] = useState(false);
  const [fusionData, setFusionData] = useState<Record<string, unknown> | null>(null);
  const [llmAdvisory, setLlmAdvisory] = useState<Record<string, unknown> | null>(null);
  const [diffPath, setDiffPath] = useState<string | null>(null);
  const [heatPath, setHeatPath] = useState<string | null>(null);
  const [fps, setFps] = useState(0);
  const [drawerRun, setDrawerRun] = useState<ProductRun | null>(null);
  const [drawerFocusAlgo, setDrawerFocusAlgo] = useState<string | null>(null);
  const [selectedRunId, setSelectedRunId] = useState<number | null>(null);
  const [ticketAlert, setTicketAlert] = useState<string | null>(null);
  const [failAlert, setFailAlert] = useState<string | null>(null);
  const [sessionTickets, setSessionTickets] = useState<Ticket[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [recommendations, setRecommendations] = useState<CategoryRecommendations | null>(null);
  const [autoDetecting, setAutoDetecting] = useState(false);
  const [autoDetectResult, setAutoDetectResult] = useState<string | null>(null);
  const [autoDetectError, setAutoDetectError] = useState<string | null>(null);
  const [latestBoxes, setLatestBoxes] = useState<BoundingBox[]>([]);
  const [cropBox, setCropBox] = useState<CropBox | null>(null);
  const [activeModelLabel, setActiveModelLabel] = useState('');
  const [goldenSummary, setGoldenSummary] = useState<GoldenProfileSummary | null>(null);
  const [goldenProfileJson, setGoldenProfileJson] = useState<Record<string, unknown> | null>(null);
  const [goldenBuilding, setGoldenBuilding] = useState(false);
  const [goldenError, setGoldenError] = useState<string | null>(null);
  const [tolerances, setTolerances] = useState<ToleranceConfig | null>(null);
  const [categoryChecks, setCategoryChecks] = useState<Record<string, boolean>>({});
  const [selectedRegion, setSelectedRegion] = useState<RegionFinding | null>(null);

  const {
    detections,
    setDetections,
    metrics,
    setMetrics,
    selectedDetection,
    setSelectedDetection,
    setLatestRawImage,
    setLatestAnnotatedImage,
  } = useDetection();

  const isLive = !!session;

  useEffect(() => {
    const raw = sessionStorage.getItem('aivi_session');
    if (raw) setSession(JSON.parse(raw));
  }, []);

  useEffect(() => {
    fetchAlgorithmsFiltered({}).then(setAlgorithms).catch(console.error);
    fetchAdminSettings()
      .then((s) => {
        setOpenaiReady(Boolean(s.openai_configured));
        const provider = String(s.active_model || 'openai');
        const modelName =
          provider === 'gemini'
            ? String(s.gemini_model_name || 'gemini-1.5-flash')
            : String(s.openai_model_name || 'gpt-4o');
        setActiveModelLabel(`${provider} · ${modelName}`);
      })
      .catch(console.error);
    fetchCategories()
      .then((cats) => {
        setCategories(cats);
        setCategoryId((prev) => prev ?? cats[0]?.id ?? null);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (categoryId == null) {
      setRecommendations(null);
      return;
    }
    fetchCategoryRecommendations(categoryId)
      .then(setRecommendations)
      .catch(() => setRecommendations(null));
  }, [categoryId]);

  useEffect(() => {
    if (!referenceFile) {
      setReferencePreview(null);
      return;
    }
    const url = URL.createObjectURL(referenceFile);
    setReferencePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [referenceFile]);

  useEffect(() => {
    if (!session) return;
    fetchDetections(session.id).then(setDetections).catch(console.error);
    fetchMetrics(session.id).then(setMetrics).catch(console.error);
    fetchTickets({ limit: 100 })
      .then((tickets) => setSessionTickets(tickets.filter((t) => t.session_id === session.id || !t.session_id)))
      .catch(console.error);
  }, [session, setDetections, setMetrics]);

  const ticketByRunId = useMemo(() => {
    const map = new Map<number, Ticket>();
    for (const t of sessionTickets) {
      if (t.inspection_run_id) map.set(t.inspection_run_id, t);
      map.set(t.detection_id, t);
    }
    return map;
  }, [sessionTickets]);

  const handleWsMessage = useCallback(
    (msg: WsMessage) => {
      if (msg.type === 'detection_event' && msg.detection) {
        const det = msg.detection;
        setDetections((prev) => {
          const merged = [det, ...prev.filter((d) => d.id !== det.id)];
          if (det.algorithm_id === 'fusion_final') {
            const batch = det.inspection_run_id
              ? merged.filter((d) => d.inspection_run_id === det.inspection_run_id)
              : merged;
            setLatestBoxes(selectDetectionBoxes(batch));
            setSelectedDetection(det);
            if (det.inspection_run_id) setSelectedRunId(det.inspection_run_id);
            if (det.raw_image_path) setLatestRawImage(det.raw_image_path);
            if (det.annotated_image_path) setLatestAnnotatedImage(det.annotated_image_path);
            const llm = det.parameters?.llm_advisory as Record<string, unknown> | undefined;
            if (llm && typeof llm === 'object') setLlmAdvisory(llm);
          }
          return merged;
        });
        if (det.verdict === 'FAIL' && det.algorithm_id === 'fusion_final') {
          setFailAlert(`Defect detected on ${det.product_id ?? 'product'}`);
          playAlert('fail');
        }
      } else if (msg.type === 'metrics_update' && msg.metrics) {
        setMetrics(msg.metrics);
      }

      if (msg.crop_box) setCropBox(msg.crop_box);

      if (msg.type === 'ticket_created' && msg.ticket) {
        const t = msg.ticket as Ticket;
        setTicketAlert(`Ticket ${t.ticket_id} raised — ${t.defect_type} (${t.severity}) · view in Tickets`);
        setSessionTickets((prev) => [t, ...prev.filter((x) => x.id !== t.id)]);
        if (t.severity === 'HIGH') playAlert('ticket');
        else playAlert('fail');
      }
    },
    [setDetections, setMetrics, setSelectedDetection, setLatestRawImage, setLatestAnnotatedImage]
  );

  const { connected, sendFrame } = useWebSocket(session?.id ?? null, handleWsMessage);

  const selectableAlgos = useMemo(
    () =>
      algorithms.filter(
        (a) =>
          a.implementation_status === 'live' ||
          a.implementation_status === 'requires_api_key' ||
          a.implementation_status === 'requires_model' ||
          (a.available !== false && !a.implementation_status)
      ),
    [algorithms]
  );

  const needsOpenAiKey = selected.includes('openai_vision') && !openaiReady;
  const activeAlgorithms = useMemo(() => {
    if (!session) return selected;
    const algos = session.selected_algorithms;
    if (Array.isArray(algos)) return algos;
    return selected;
  }, [session, selected]);

  const recentProductRuns = useMemo(() => buildProductRuns(detections), [detections]);

  const logDetections = useMemo(
    () =>
      [...detections]
        .filter((d) => d.algorithm_id !== 'fusion_final')
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [detections]
  );

  const displayRun = useMemo(
    () => recentProductRuns.find((r) => r.runId === selectedRunId) ?? recentProductRuns[0],
    [recentProductRuns, selectedRunId]
  );

  const comparisonSummary = useMemo(
    () => (displayRun ? buildDifferenceSummary(detections, displayRun.runId) : null),
    [detections, displayRun]
  );

  const runMetrics = useMemo(
    () => (displayRun?.fusion.parameters?.run_metrics as RunMetrics | undefined) ?? null,
    [displayRun]
  );

  const regionFindings = useMemo(
    () => (displayRun?.fusion.parameters?.region_findings as RegionFinding[] | undefined) ?? [],
    [displayRun]
  );

  const syncRunSelection = useCallback(
    (run: ProductRun, detection?: DetectionType) => {
      const fresh = recentProductRuns.find((r) => r.runId === run.runId) ?? run;
      setDrawerRun(fresh);
      setSelectedRunId(fresh.runId);
      setSelectedDetection(detection ?? fresh.fusion);
      setLatestBoxes(selectDetectionBoxesForRun(detections, fresh.runId));
      if (fresh.rawImagePath) setLatestRawImage(fresh.rawImagePath);
      if (fresh.annotatedImagePath) setLatestAnnotatedImage(fresh.annotatedImagePath);
      const llm = fresh.fusion.parameters?.llm_advisory as Record<string, unknown> | undefined;
      if (llm && typeof llm === 'object') setLlmAdvisory(llm);
      const ticket =
        ticketByRunId.get(fresh.runId) ??
        (fresh.fusion.id ? ticketByRunId.get(fresh.fusion.id) : undefined);
      if (ticket) {
        setTicketAlert(`Ticket ${ticket.ticket_id} · ${ticket.defect_type} (${ticket.severity})`);
      }
    },
    [recentProductRuns, detections, ticketByRunId, setSelectedDetection, setLatestRawImage, setLatestAnnotatedImage]
  );

  const toggle = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleReferenceChange = (file: File | null) => {
    setReferenceFile(file);
    setAutoDetectResult(null);
    setAutoDetectError(null);
    setGoldenSummary(null);
    setGoldenProfileJson(null);
    setGoldenError(null);
    setTolerances(null);
    setCategoryChecks({});
  };

  const handleBuildGoldenProfile = async () => {
    if (!referenceFile) return;
    setGoldenBuilding(true);
    setGoldenError(null);
    try {
      const includeLlm = selected.includes('openai_vision') || selected.includes('gemini_vision');
      const result = await previewGoldenProfile(referenceFile, includeLlm);
      setGoldenSummary(result.summary);
      setGoldenProfileJson(result.profile);
      setTolerances(result.tolerances);
      setCategoryChecks(result.category_checks);
      const catMatch = categories.find((c) => c.name === result.summary.category_name);
      if (catMatch) {
        setCategoryId(catMatch.id);
        fetchCategoryRecommendations(catMatch.id)
          .then((rec) => applyRecommendations([...rec.primary, ...(rec.with_ai ?? [])]))
          .catch(() => undefined);
      }
    } catch (e) {
      setGoldenError(e instanceof Error ? e.message : 'Golden profile build failed');
      setGoldenSummary(null);
      setGoldenProfileJson(null);
    } finally {
      setGoldenBuilding(false);
    }
  };

  const handleAutoDetect = async () => {
    if (!referenceFile) return;
    setAutoDetecting(true);
    setAutoDetectError(null);
    setAutoDetectResult(null);
    try {
      const data = await detectProductCategory(referenceFile);
      const match = categories.find(
        (c) =>
          c.name.toLowerCase() === data.category_name.toLowerCase() ||
          c.name.toLowerCase().includes(data.category_name.toLowerCase()) ||
          data.category_name.toLowerCase().includes(c.name.toLowerCase())
      );
      if (match) {
        setCategoryId(match.id);
        setAutoDetectResult(
          `AI detected: "${data.category_name}" (${Math.round(data.confidence * 100)}% confidence)`
        );
      } else {
        setAutoDetectError(`Detected "${data.category_name}" — no exact category match; pick manually`);
      }
    } catch (e) {
      setAutoDetectError(e instanceof Error ? e.message : 'Auto-detection failed — check API key in Settings');
    } finally {
      setAutoDetecting(false);
    }
  };

  const applyRecommendations = (ids: string[]) => {
    setSelected((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.add(id));
      return [...next];
    });
  };

  const latestBatch = useMemo(() => {
    if (drawerRun) return drawerRun.batch;
    if (detections.length === 0) return [];
    const runId = detections[0].inspection_run_id;
    if (runId) return detections.filter((d) => d.inspection_run_id === runId && d.algorithm_id !== 'fusion_final');
    const pid = detections[0].parameters?.product_id ?? detections[0].product_id;
    return detections.filter((d) => (d.parameters?.product_id ?? d.product_id) === pid && d.algorithm_id !== 'fusion_final');
  }, [detections, drawerRun]);

  const applyInspectionResult = useCallback(
    (
      newDetections: DetectionType[],
      metricsData: typeof metrics,
      fusion?: Record<string, unknown>,
      llm?: Record<string, unknown>,
      diffImagePath?: string | null,
      heatmapPath?: string | null,
      nextCropBox?: CropBox | null
    ) => {
      if (newDetections.length > 0) {
        setDetections((prev) => {
          const ids = new Set(prev.map((d) => d.id));
          return [...newDetections.filter((d) => !ids.has(d.id)), ...prev];
        });
        const fusionDet = newDetections.find((d) => d.algorithm_id === 'fusion_final') ?? newDetections[0];
        setSelectedDetection(fusionDet);
        if (fusionDet.inspection_run_id) setSelectedRunId(fusionDet.inspection_run_id);
        if (fusionDet.raw_image_path) setLatestRawImage(fusionDet.raw_image_path);
        if (fusionDet.annotated_image_path) setLatestAnnotatedImage(fusionDet.annotated_image_path);
        if (fusionDet.verdict === 'FAIL') {
          setFailAlert(`Defect detected — ${fusionDet.product_id ?? 'product'}`);
          playAlert('fail');
          if (session) {
            fetchTickets({ limit: 100 })
              .then((tickets) => {
                const scoped = tickets.filter((t) => t.session_id === session.id || !t.session_id);
                setSessionTickets(scoped);
                const t = scoped.find((x) => x.inspection_run_id === fusionDet.inspection_run_id);
                if (t) {
                  setTicketAlert(`Ticket ${t.ticket_id} raised — ${t.defect_type} (${t.severity}) · view in Tickets`);
                }
              })
              .catch(() => undefined);
          }
        }

        setLatestBoxes(selectDetectionBoxes(newDetections));
      }
      if (fusion) setFusionData(fusion);
      if (llm) setLlmAdvisory(llm);
      if (diffImagePath) setDiffPath(diffImagePath);
      if (heatmapPath) setHeatPath(heatmapPath);
      if (nextCropBox) setCropBox(nextCropBox);
      if (metricsData) setMetrics(metricsData);
    },
    [setDetections, setMetrics, setSelectedDetection, setLatestRawImage, setLatestAnnotatedImage, session]
  );

  const handleFrame = useCallback(
    async (imageB64: string) => {
      if (!session) return;
      setInspectError('');
      setInspecting(true);
      try {
        const useRest = session.input_mode === 'image' || !connected;
        if (useRest) {
          const result = await inspectImage(session.id, imageB64);
          applyInspectionResult(
            result.detections as DetectionType[],
            result.metrics,
            result.fusion,
            result.llm_explanation,
            result.diff_image_path,
            result.heatmap_path,
            result.crop_box as CropBox | null
          );
        } else if (sendFrame(imageB64)) {
          // WebSocket path
        } else {
          const result = await inspectImage(session.id, imageB64);
          applyInspectionResult(
            result.detections as DetectionType[],
            result.metrics,
            result.fusion,
            result.llm_explanation,
            result.diff_image_path,
            result.heatmap_path,
            result.crop_box as CropBox | null
          );
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Inspection failed';
        setInspectError(msg);
        throw e;
      } finally {
        setInspecting(false);
      }
    },
    [session, connected, sendFrame, applyInspectionResult]
  );

  const handleStart = async () => {
    if (!referenceFile) {
      setError('Upload a reference image');
      return;
    }
    if (!goldenProfileJson) {
      setError('Build golden profile before starting');
      return;
    }
    if (needsOpenAiKey) {
      setError('OpenAI API key not configured — add key in Settings or deselect GPT-4 Vision');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const catName = goldenSummary?.category_name ?? categories.find((c) => c.id === categoryId)?.name;
      if (catName && !sessionStorage.getItem('aivi_session_name')) {
        sessionStorage.setItem('aivi_session_name', catName);
        window.dispatchEvent(new Event('aivi-session-change'));
      }
      const form = new FormData();
      form.append('reference_image', referenceFile);
      form.append('selected_algorithms', selected.join(','));
      form.append('input_mode', inputSource);
      if (categoryId != null) form.append('category_id', String(categoryId));
      if (goldenSummary?.category_name) form.append('detected_category', goldenSummary.category_name);
      form.append('golden_profile_json', JSON.stringify(goldenProfileJson));
      if (tolerances) form.append('tolerance_config_json', JSON.stringify(tolerances));
      if (Object.keys(categoryChecks).length > 0) form.append('category_checks_json', JSON.stringify(categoryChecks));
      const newSession = await createSession(form);
      sessionStorage.setItem('aivi_session', JSON.stringify(newSession));
      window.dispatchEvent(new Event('aivi-session-change'));
      setSession(newSession);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start');
    } finally {
      setLoading(false);
    }
  };

  const handleNewSession = () => {
    sessionStorage.removeItem('aivi_session');
    window.dispatchEvent(new Event('aivi-session-change'));
    setSession(null);
    setDetections([]);
    setMetrics(null);
    setSelectedDetection(null);
    setFusionData(null);
    setLlmAdvisory(null);
    setDiffPath(null);
    setHeatPath(null);
    setInspectError('');
    setError('');
    setFps(0);
    setDrawerRun(null);
    setDrawerFocusAlgo(null);
    setSelectedRunId(null);
    setTicketAlert(null);
    setFailAlert(null);
    setSessionTickets([]);
    setLatestBoxes([]);
    setCropBox(null);
    setGoldenSummary(null);
    setGoldenProfileJson(null);
    setGoldenError(null);
    setTolerances(null);
    setCategoryChecks({});
  };

  const openRunDetail = useCallback(
    (run: ProductRun, focusAlgo?: string | null) => {
      if (focusAlgo !== undefined) setDrawerFocusAlgo(focusAlgo);
      syncRunSelection(run);
    },
    [syncRunSelection]
  );

  const handleLlmClick = useCallback(
    (d: DetectionType) => {
      const runId = d.inspection_run_id ?? displayRun?.runId;
      if (runId == null) return;
      const run = recentProductRuns.find((r) => r.runId === runId);
      if (run) openRunDetail(run, d.algorithm_id);
    },
    [recentProductRuns, displayRun, openRunDetail]
  );

  const handleSelect = (d: DetectionType) => {
    if (d.inspection_run_id) {
      const run = recentProductRuns.find((r) => r.runId === d.inspection_run_id);
      if (run) {
        syncRunSelection(run, d);
        return;
      }
    }
    setSelectedDetection(d);
    setLatestBoxes(selectDetectionBoxes([d]));
  };

  const displayDetection = selectedDetection ?? (detections.length > 0 ? detections[0] : null);
  const currentProduct =
    displayDetection?.product_id ?? (displayDetection?.parameters?.product_id as string) ?? '—';
  const currentVerdict =
    displayDetection?.algorithm_id === 'fusion_final'
      ? (displayDetection.verdict as 'PASS' | 'FAIL')
      : displayDetection?.verdict === 'PASS' || displayDetection?.verdict === 'FAIL'
        ? displayDetection.verdict
        : null;

  const topLeftPanel =
    isLive && session ? (
      <div className="card" style={{ padding: 10, height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
        <ProductAlgoCard
          categoryName={session.category_name}
          sessionId={session.id}
          inputMode={session.input_mode}
          passed={metrics?.passed ?? 0}
          failed={metrics?.failed ?? 0}
          errors={metrics?.errors ?? 0}
          algorithms={activeAlgorithms}
          diffCount={comparisonSummary?.merged_unique_count ?? 0}
          ticketCount={metrics?.ticket_count ?? sessionTickets.length}
          connected={connected}
        />
      </div>
    ) : null;

  const topCenterPanel =
    isLive && session ? (
      <LiveInspectionZone
        inputMode={session.input_mode as InputMode}
        sessionId={session.id}
        categoryLabel={session.category_name}
        connected={connected}
        processing={inspecting}
        onFrame={handleFrame}
        onError={setInspectError}
        onStatsUpdate={(s) => setFps(s.fps)}
        latestBoxes={latestBoxes}
        cropBox={cropBox}
        productId={String(currentProduct)}
        avgLatencyMs={metrics?.avg_processing_ms}
        fps={fps}
        verdict={currentVerdict}
        onChangeSetup={handleNewSession}
      />
    ) : null;

  const topRightPanel =
    isLive ? (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, height: '100%', minHeight: 0, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, flexWrap: 'wrap' }}>
          <LiveDot live={connected} />
          {activeModelLabel && (
            <span style={{ fontSize: 10, fontWeight: 600, color: theme.colors.textSecondary, fontFamily: 'monospace' }}>
              {activeModelLabel}
            </span>
          )}
        </div>
        <div style={{ flexShrink: 0 }}>
          <InspectionMetricsDonut metrics={metrics} fps={fps} comparisonSummary={comparisonSummary} />
        </div>
        <div style={{ flexShrink: 0 }}>
          <InspectionDeepMetrics runMetrics={runMetrics} />
        </div>
        {regionFindings.length > 0 && (
          <div style={{ flexShrink: 0, maxHeight: 80, overflowY: 'auto', fontSize: 10 }}>
            {regionFindings.slice(0, 6).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRegion(r)}
                style={{
                  display: 'block',
                  width: '100%',
                  textAlign: 'left',
                  padding: '4px 6px',
                  marginBottom: 2,
                  border: `1px solid ${theme.colors.border}`,
                  borderRadius: 4,
                  background: selectedRegion?.id === r.id ? theme.colors.activeBg : theme.colors.panel,
                  cursor: 'pointer',
                }}
              >
                {r.type} · {r.area_px2}px² · {r.severity}
              </button>
            ))}
          </div>
        )}
        <div style={{ flexShrink: 0, minHeight: 0, overflow: 'auto' }}>
          <AlgorithmFindingsPanel
            detections={detections}
            runId={displayRun?.runId ?? selectedRunId}
            sessionAlgorithms={activeAlgorithms}
            connected={connected}
            hasReference={Boolean(session?.reference_image_path)}
            onLlmClick={handleLlmClick}
            alignmentOk={runMetrics?.alignment_ok}
            templateMatchScore={runMetrics?.template_match_score ?? null}
          />
        </div>
      </div>
    ) : null;

  const footer = isLive ? (
    <>
      <FusionStrip fusion={fusionData} batch={displayRun?.batch ?? latestBatch} />
      {Boolean(llmAdvisory?.available) && llmAdvisory && (
        <SurfaceCard padding={12} style={{ background: '#FFFBEB' }}>
          <p style={{ fontSize: 11, fontWeight: 600, color: theme.colors.warning, marginBottom: 4 }}>LLM ADVISORY — NOT USED FOR VERDICT</p>
          <p style={{ fontSize: 14, margin: 0 }}>{String(llmAdvisory.explanation || '')}</p>
        </SurfaceCard>
      )}
    </>
  ) : null;

  return (
    <PageShell
      title="Live Inspection"
      subtitle={isLive ? `${session!.category_name} · ${session!.input_mode}` : undefined}
      hideHeader
      compact={!isLive}
      noScroll
    >
      <InspectionGridLayout
        alerts={
          <>
            {needsOpenAiKey && <AlertBanner message="OpenAI vision selected but API key not configured — add key in Settings." type="error" />}
            {error && !isLive && <AlertBanner message={error} type="error" />}
            {inspectError && <AlertBanner message={inspectError} type="error" />}
            {ticketAlert && <AlertBanner message={ticketAlert} type="warning" />}
            {failAlert && <AlertBanner message={failAlert} type="error" />}
          </>
        }
        isSetup={!isLive}
        setupWizard={
          !isLive ? (
            <InputSetup
              categories={categories}
              categoryId={categoryId}
              onCategoryChange={setCategoryId}
              recommendations={recommendations}
              onApplyRecommendations={applyRecommendations}
              referenceFile={referenceFile}
              referencePreview={referencePreview}
              onReferenceChange={handleReferenceChange}
              inputSource={inputSource}
              onInputSourceChange={setInputSource}
              algorithms={selectableAlgos}
              selected={selected}
              onToggleAlgo={toggle}
              algoTab={algoTab}
              onAlgoTabChange={setAlgoTab}
              algoSearch={algoSearch}
              onAlgoSearchChange={setAlgoSearch}
              autoDetecting={autoDetecting}
              autoDetectResult={autoDetectResult}
              autoDetectError={autoDetectError}
              onAutoDetect={handleAutoDetect}
              onSubmit={handleStart}
              loading={loading}
              disabled={needsOpenAiKey}
              error={needsOpenAiKey ? 'OpenAI API key required for selected algorithm' : undefined}
              goldenSummary={goldenSummary}
              goldenBuilding={goldenBuilding}
              goldenError={goldenError}
              profileReady={!!goldenProfileJson}
              onBuildGoldenProfile={handleBuildGoldenProfile}
              tolerances={tolerances}
              categoryChecks={categoryChecks}
              onToleranceChange={(key, value) => setTolerances((prev) => (prev ? { ...prev, [key]: value } : prev))}
              onCategoryCheckChange={(key, value) => setCategoryChecks((prev) => ({ ...prev, [key]: value }))}
            />
          ) : undefined
        }
        topLeft={topLeftPanel}
        topCenter={topCenterPanel}
        topRight={topRightPanel}
        bottomRow={
          isLive ? (
            <WireframeBottomRow
              referencePath={session?.reference_image_path}
              runs={recentProductRuns}
              displayRun={displayRun}
              selectedRunId={selectedRunId}
              onSelectRun={openRunDetail}
              detections={detections}
              logDetections={logDetections}
              selectedDetectionId={selectedDetection?.id}
              onSelectDetection={handleSelect}
              onOpenDetail={(d) => {
                if (d.inspection_run_id) {
                  const run = recentProductRuns.find((r) => r.runId === d.inspection_run_id);
                  if (run) {
                    openRunDetail(run, LLM_ALGO_IDS.has(d.algorithm_id) ? d.algorithm_id : null);
                  }
                }
              }}
              ticketByRunId={ticketByRunId}
              emptyMessage="Waiting for detections…"
              onChangeSetup={handleNewSession}
            />
          ) : undefined
        }
        footer={footer}
      />

      <DetectionDetailDrawer
        key={drawerRun?.runId ?? 'closed'}
        run={drawerRun}
        diffPath={diffPath}
        heatmapPath={heatPath}
        focusAlgorithmId={drawerFocusAlgo}
        onClose={() => {
          setDrawerRun(null);
          setDrawerFocusAlgo(null);
        }}
      />
      <RegionDetailPanel
        region={selectedRegion}
        referencePath={session?.reference_image_path}
        capturedPath={displayRun?.rawImagePath ?? displayRun?.alignedImagePath}
        diffPath={diffPath}
        heatmapPath={heatPath}
        onClose={() => setSelectedRegion(null)}
      />
    </PageShell>
  );
}
