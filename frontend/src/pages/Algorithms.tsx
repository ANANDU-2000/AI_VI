import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  compareAlgorithms,
  fetchAlgorithmsFiltered,
  fetchCategories,
  fetchCategoryRecommendations,
} from '../api/client';
import DropZone from '../components/DropZone';
import PageShell from '../components/PageShell';
import { VerdictBadge } from '../components/VerdictBadge';
import AlertBanner from '../components/AlertBanner';
import { cardStyle, colors, theme } from '../styles/theme';
import type { AlgorithmInfo, CategoryRecommendations, ImplementationStatus, ProductCategory } from '../types';

type ViewTab = 'table' | 'chart' | 'compare' | 'category';

const CATEGORY_MAPPING = [
  { category: 'Automotive Parts', withoutAi: 'canny_edge + ssim + contour_analysis', withAi: 'yolov8s + unet_segment' },
  { category: 'Electronic Parts', withoutAi: 'blob_detect + template_match + roi_based', withAi: 'yolov8s + patchcore' },
  { category: 'Building Materials', withoutAi: 'texture_lbp + canny_edge + histogram', withAi: 'yolov8s + efficientnet_b0' },
  { category: 'Nonferrous Metals', withoutAi: 'ssim + canny_edge + color_hsv', withAi: 'yolov8s + autoencoder' },
  { category: 'Raw Materials', withoutAi: 'texture_lbp + ssim + pixel_diff', withAi: 'autoencoder + resnet18' },
  { category: 'Food', withoutAi: 'blob_detect + color_hsv + template_match', withAi: 'yolov8s + openai_vision' },
  { category: 'Medical', withoutAi: 'blob_detect + template_match + ssim', withAi: 'patchcore + openai_vision' },
  { category: 'Others', withoutAi: 'ssim + pixel_diff + contour_analysis', withAi: 'autoencoder + openai_vision' },
];

function modeBadge(mode: string) {
  const styles: Record<string, { bg: string; color: string; label: string }> = {
    without_ai: { bg: '#DBEAFE', color: '#2563EB', label: 'RULE' },
    with_ai: { bg: '#EDE9FE', color: '#7C3AED', label: 'AI-LOCAL' },
    combined: { bg: '#FFEDD5', color: '#EA580C', label: 'FUSION' },
  };
  const s = styles[mode] ?? styles.without_ai;
  return (
    <span style={{ background: s.bg, color: s.color, padding: '2px 8px', borderRadius: 999, fontSize: 10, fontWeight: 700 }}>
      {s.label}
    </span>
  );
}

function licenseBadge(license?: string | null) {
  const commercial = license?.toLowerCase().includes('commercial');
  return (
    <span
      style={{
        background: commercial ? '#FEF3C7' : '#DCFCE7',
        color: commercial ? '#D97706' : '#16A34A',
        padding: '2px 6px',
        borderRadius: 4,
        fontSize: 9,
        fontWeight: 600,
      }}
    >
      {commercial ? 'COMMERCIAL' : 'OPEN SOURCE'}
    </span>
  );
}

function gpuBadge(requiresGpu?: boolean | null) {
  if (requiresGpu === null || requiresGpu === undefined) return <span style={{ color: '#94A3B8' }}>—</span>;
  const label = requiresGpu ? 'REQUIRED' : 'NO';
  const color = requiresGpu ? '#D97706' : '#16A34A';
  return <span style={{ color, fontSize: 10, fontWeight: 700 }}>{label}</span>;
}

function implementationBadge(status?: ImplementationStatus | string | null) {
  const styles: Record<string, { bg: string; color: string; label: string }> = {
    live: { bg: '#DCFCE7', color: '#16A34A', label: 'LIVE' },
    requires_model: { bg: '#FFEDD5', color: '#EA580C', label: 'REQUIRES MODEL' },
    requires_api_key: { bg: '#FEF3C7', color: '#D97706', label: 'REQUIRES API KEY' },
    planned: { bg: '#F1F5F9', color: '#64748B', label: 'PLANNED' },
  };
  const key = (status || 'planned').toLowerCase();
  const s = styles[key] ?? styles.planned;
  return (
    <span style={{ background: s.bg, color: s.color, padding: '2px 8px', borderRadius: 999, fontSize: 9, fontWeight: 700 }}>
      {s.label}
    </span>
  );
}

function measuredBar(stats?: Record<string, unknown> | null) {
  if (!stats || stats.insufficient_data) {
    return <span style={{ color: colors.textMuted, fontSize: 10, fontStyle: 'italic' }}>No data yet</span>;
  }
  const p = stats.precision as number | undefined;
  if (p == null) {
    return <span style={{ color: colors.textMuted, fontSize: 10, fontStyle: 'italic' }}>No data yet</span>;
  }
  const pct = Math.round(p * 100);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <div style={{ flex: 1, height: 6, background: '#F1F5F9', borderRadius: 3, overflow: 'hidden', minWidth: 60 }}>
        <div style={{ width: `${pct}%`, height: '100%', background: '#2563EB', borderRadius: 3 }} />
      </div>
      <span style={{ fontSize: 10, fontFamily: 'monospace', width: 32 }}>{pct}%</span>
    </div>
  );
}

function publishedRange(a: AlgorithmInfo) {
  const bench = a.published_benchmark as { range?: number[]; source?: string } | null | undefined;
  if (!bench?.range) return '—';
  const [lo, hi] = bench.range;
  return (
    <span title={bench.source ?? 'Published benchmark'} style={{ fontSize: 10, color: '#94A3B8' }}>
      {Math.round(lo * 100)}–{Math.round(hi * 100)}% <span style={{ fontSize: 9 }}>(published)</span>
    </span>
  );
}

export default function Algorithms() {
  const [viewTab, setViewTab] = useState<ViewTab>('table');
  const [algorithms, setAlgorithms] = useState<AlgorithmInfo[]>([]);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState('');
  const [licenseFilter, setLicenseFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [familyFilter, setFamilyFilter] = useState('');
  const [gpuFilter, setGpuFilter] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set(['rule_pipeline']));

  const [refFile, setRefFile] = useState<File | null>(null);
  const [sampleFile, setSampleFile] = useState<File | null>(null);
  const [compareResults, setCompareResults] = useState<
    { algorithm_id: string; verdict: string; confidence: number; parameters?: Record<string, unknown> }[]
  >([]);
  const [compareLoading, setCompareLoading] = useState(false);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [categoryRecs, setCategoryRecs] = useState<CategoryRecommendations | null>(null);
  const [recMode, setRecMode] = useState<'all' | 'without_ai' | 'with_ai'>('all');

  useEffect(() => {
    fetchCategories().then((cats) => {
      setCategories(cats);
      setCategoryId((prev) => prev ?? cats[0]?.id ?? null);
    }).catch(console.error);
  }, []);

  useEffect(() => {
    if (categoryId == null || viewTab !== 'category') {
      setCategoryRecs(null);
      return;
    }
    fetchCategoryRecommendations(categoryId).then(setCategoryRecs).catch(() => setCategoryRecs(null));
  }, [categoryId, viewTab]);

  useEffect(() => {
    fetchAlgorithmsFiltered({
      search: search || undefined,
      implementation_status: statusFilter || undefined,
      family: familyFilter || undefined,
      gpu_required: gpuFilter === 'yes' ? true : gpuFilter === 'no' ? false : undefined,
    })
      .then(setAlgorithms)
      .catch((e) => setError(e.message));
  }, [search, statusFilter, familyFilter, gpuFilter]);

  const filtered = useMemo(() => {
    return algorithms.filter((a) => {
      if (modeFilter && a.mode !== modeFilter) return false;
      if (licenseFilter === 'open' && a.license?.toLowerCase().includes('commercial')) return false;
      if (licenseFilter === 'commercial' && !a.license?.toLowerCase().includes('commercial')) return false;
      return true;
    });
  }, [algorithms, modeFilter, licenseFilter]);

  const handleCompare = async () => {
    if (!refFile || !sampleFile || selected.size === 0) {
      setError('Upload reference + sample and select algorithms');
      return;
    }
    setCompareLoading(true);
    setError('');
    try {
      const results = await compareAlgorithms([...selected], refFile, sampleFile);
      setCompareResults(results.results ?? results);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Compare failed');
    } finally {
      setCompareLoading(false);
    }
  };

  const toggleSelected = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <PageShell
      title="Algorithm Reference"
      subtitle={`${algorithms.length} algorithms — rule-based, deep learning, LLM, and fusion`}
      noScroll
    >

      {error && (
        <div style={{ marginBottom: 12 }}>
          <AlertBanner message={error} type="error" />
        </div>
      )}

      <div style={{ display: 'flex', gap: 0, borderBottom: `1px solid ${colors.border}`, marginBottom: 12, flexShrink: 0 }}>
        {(['table', 'chart', 'compare', 'category'] as ViewTab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setViewTab(t)}
            style={{
              padding: '10px 20px',
              background: 'none',
              border: 'none',
              borderBottom: viewTab === t ? '2px solid #2563EB' : '2px solid transparent',
              color: viewTab === t ? '#2563EB' : '#475569',
              fontWeight: viewTab === t ? 600 : 400,
              fontSize: 13,
              cursor: 'pointer',
              textTransform: 'capitalize',
              marginBottom: -1,
            }}
          >
            {t === 'table' ? 'Table View' : t === 'chart' ? 'Chart View' : t === 'compare' ? 'Comparison' : 'By Product Type'}
          </button>
        ))}
      </div>

      {viewTab === 'table' && (
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8, flexShrink: 0 }}>
            <input
              placeholder="Search algorithm..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ padding: '8px 12px', border: '1px solid #DBEAFE', borderRadius: 8, fontSize: 13, minWidth: 180 }}
            />
            <select value={modeFilter} onChange={(e) => setModeFilter(e.target.value)} style={{ padding: '8px 12px', border: '1px solid #DBEAFE', borderRadius: 8, fontSize: 13 }}>
              <option value="">All Modes</option>
              <option value="without_ai">Rule-Based</option>
              <option value="with_ai">With AI</option>
              <option value="combined">Combined</option>
            </select>
            <select value={licenseFilter} onChange={(e) => setLicenseFilter(e.target.value)} style={{ padding: '8px 12px', border: '1px solid #DBEAFE', borderRadius: 8, fontSize: 13 }}>
              <option value="">All Licenses</option>
              <option value="open">Open Source</option>
              <option value="commercial">Commercial</option>
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: '8px 12px', border: '1px solid #DBEAFE', borderRadius: 8, fontSize: 13 }}>
              <option value="">All Status</option>
              <option value="live">Live</option>
              <option value="requires_model">Requires Model</option>
              <option value="requires_api_key">Requires API Key</option>
              <option value="planned">Planned</option>
            </select>
            <select value={familyFilter} onChange={(e) => setFamilyFilter(e.target.value)} style={{ padding: '8px 12px', border: '1px solid #DBEAFE', borderRadius: 8, fontSize: 13 }}>
              <option value="">All Families</option>
              <option value="rule_based">Rule-Based</option>
              <option value="object_detection">Object Detection</option>
              <option value="anomaly">Anomaly</option>
              <option value="segmentation">Segmentation</option>
              <option value="llm">LLM</option>
              <option value="fusion">Fusion</option>
            </select>
            <select value={gpuFilter} onChange={(e) => setGpuFilter(e.target.value)} style={{ padding: '8px 12px', border: '1px solid #DBEAFE', borderRadius: 8, fontSize: 13 }}>
              <option value="">GPU: All</option>
              <option value="no">GPU: No</option>
              <option value="yes">GPU: Required</option>
            </select>
          </div>

          <div
            className="data-table-wrap card"
            style={{
              padding: 0,
              flex: 1,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              height: 'calc(100vh - 56px - 40px - 120px - 200px)',
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${colors.border}`, background: colors.bg, position: 'sticky', top: 0, zIndex: 2 }}>
                  {['', 'Name', 'Status', 'Mode', 'License', 'GPU', 'RAM', 'Speed', 'Measured', 'Published', ''].map((h) => (
                    <th key={h} style={{ textAlign: 'left', padding: '10px 12px', color: '#475569', fontWeight: 600, fontSize: 10, whiteSpace: 'nowrap' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <Fragment key={a.id}>
                    <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '8px 12px' }}>
                        <input type="checkbox" checked={selected.has(a.id)} onChange={() => toggleSelected(a.id)} style={{ accentColor: '#2563EB' }} />
                      </td>
                      <td style={{ padding: '8px 12px', fontWeight: 600, color: '#0F172A' }}>
                        <Link to={`/algorithms/${a.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>{a.name}</Link>
                      </td>
                      <td style={{ padding: '8px 12px' }}>{implementationBadge(a.implementation_status)}</td>
                      <td style={{ padding: '8px 12px' }}>{modeBadge(a.mode)}</td>
                      <td style={{ padding: '8px 12px' }}>{licenseBadge(a.license)}</td>
                      <td style={{ padding: '8px 12px' }}>{gpuBadge(a.requires_gpu)}</td>
                      <td style={{ padding: '8px 12px', fontFamily: 'monospace', fontSize: 10 }}>
                        {a.ram_mb != null ? `${a.ram_mb} MB` : '—'}
                      </td>
                      <td style={{ padding: '8px 12px', fontFamily: 'monospace', fontSize: 10 }}>
                        {a.speed_ms ?? (a.avg_ms != null ? `${a.avg_ms}ms` : '—')}
                      </td>
                      <td style={{ padding: '8px 12px', minWidth: 100 }}>{measuredBar(a.measured_stats)}</td>
                      <td style={{ padding: '8px 12px', minWidth: 100 }}>{publishedRange(a)}</td>
                      <td style={{ padding: '8px 12px' }}>
                        <Link to={`/algorithms/${a.id}`} style={{ fontSize: 10, color: colors.primary, fontWeight: 600 }}>
                          Detail →
                        </Link>
                      </td>
                    </tr>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card scroll-panel" style={{ marginTop: 8, flexShrink: 0, height: 180, padding: 12 }}>
            <h3 style={{ fontSize: 11, fontWeight: 600, color: colors.textSecondary, textTransform: 'uppercase', marginBottom: 8 }}>
              Category → Algorithm Mapping
            </h3>
            <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #DBEAFE' }}>
                  <th style={{ textAlign: 'left', padding: 8, color: '#94A3B8' }}>Category</th>
                  <th style={{ textAlign: 'left', padding: 8, color: '#94A3B8' }}>Best Without AI</th>
                  <th style={{ textAlign: 'left', padding: 8, color: '#94A3B8' }}>Best With AI</th>
                </tr>
              </thead>
              <tbody>
                {CATEGORY_MAPPING.map((row) => (
                  <tr key={row.category} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: 8, fontWeight: 600 }}>{row.category}</td>
                    <td style={{ padding: 8, color: '#475569', fontSize: 11 }}>{row.withoutAi}</td>
                    <td style={{ padding: 8, color: '#475569', fontSize: 11 }}>{row.withAi}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h3 style={{ fontSize: 11, fontWeight: 600, color: colors.textSecondary, textTransform: 'uppercase', margin: '12px 0 8px' }}>
              Hardware Requirements
            </h3>
            <table style={{ width: '100%', fontSize: 12 }}>
              <tbody>
                {[
                  ['CPU only (laptop)', 'All rule-based + YOLOv8n', '1–2 FPS', 'Demo/testing'],
                  ['CPU + 8GB RAM', 'Rule-based + YOLOv8s + EfficientNet', '2–5 FPS', 'Dev workstation'],
                  ['GPU (RTX 3060+)', 'All including PatchCore', '10–30 FPS', 'Production'],
                  ['Cloud API', 'LLM vision only', '1 call / 2–4 sec', 'Post-analysis'],
                ].map(([setup, algos, fps, notes]) => (
                  <tr key={setup as string} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: 8, fontWeight: 600, width: '25%' }}>{setup}</td>
                    <td style={{ padding: 8, color: '#475569' }}>{algos}</td>
                    <td style={{ padding: 8, fontFamily: 'monospace' }}>{fps}</td>
                    <td style={{ padding: 8, color: '#94A3B8' }}>{notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {viewTab === 'chart' && (
        <div className="card scroll-panel" style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
          <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Measured vs Published Benchmarks</h3>
          {filtered
            .filter((a) => a.id !== 'background_subtraction')
            .map((a) => {
            const measured = a.measured_stats as { precision?: number | null; recall?: number | null; insufficient_data?: boolean; sample_size?: number } | null | undefined;
            const bench = a.published_benchmark as { range?: number[]; source?: string } | null | undefined;
            const noData = !measured || measured.insufficient_data;
            const mPrec = !noData && measured.precision != null ? measured.precision : null;
            const mRecall = !noData && measured.recall != null ? measured.recall : null;
            const pubMid = bench?.range ? (bench.range[0] + bench.range[1]) / 2 : null;
            const isPreprocess = a.id === 'background_subtraction';
            return (
              <div key={a.id} style={{ display: 'grid', gridTemplateColumns: '140px 1fr 1fr 1fr', gap: 12, marginBottom: 14, alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: colors.textSecondary, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {a.name}
                  {isPreprocess && <span style={{ display: 'block', fontSize: 9, color: colors.textMuted }}>Pre-processing — not scored</span>}
                </span>
                <div>
                  <div style={{ fontSize: 9, color: colors.textMuted, marginBottom: 2 }}>Measured precision</div>
                  {mPrec != null ? (
                    <div style={{ height: 16, background: '#F1F5F9', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ width: `${mPrec * 100}%`, height: '100%', background: colors.primary, borderRadius: 4 }} />
                    </div>
                  ) : (
                    <span style={{ fontSize: 10, color: colors.textMuted, fontStyle: 'italic' }}>No data yet</span>
                  )}
                </div>
                <div>
                  <div style={{ fontSize: 9, color: colors.textMuted, marginBottom: 2 }}>Measured recall</div>
                  {mRecall != null ? (
                    <div style={{ height: 16, background: '#F1F5F9', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ width: `${mRecall * 100}%`, height: '100%', background: colors.pass, borderRadius: 4 }} />
                    </div>
                  ) : (
                    <span style={{ fontSize: 10, color: colors.textMuted, fontStyle: 'italic' }} title={measured?.sample_size != null ? `n=${measured.sample_size}` : undefined}>
                      No data yet
                    </span>
                  )}
                </div>
                <div>
                  <div style={{ fontSize: 9, color: colors.textMuted, marginBottom: 2 }} title={bench?.source}>Published (reference)</div>
                  {pubMid != null ? (
                    <div style={{ height: 16, background: '#F1F5F9', borderRadius: 4, overflow: 'hidden', opacity: 0.6 }}>
                      <div style={{ width: `${pubMid * 100}%`, height: '100%', background: colors.textMuted, borderRadius: 4 }} />
                    </div>
                  ) : (
                    <span style={{ fontSize: 10, color: colors.textMuted }}>—</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewTab === 'category' && (
        <div className="card scroll-panel" style={{ flex: 1, minHeight: 0, overflow: 'auto', padding: 16 }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16, alignItems: 'center' }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: colors.textSecondary }}>Product category</label>
            <select
              value={categoryId ?? ''}
              onChange={(e) => setCategoryId(Number(e.target.value))}
              style={{ padding: '8px 12px', border: `1px solid ${colors.border}`, borderRadius: 8, fontSize: 13, minWidth: 220 }}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <div style={{ display: 'flex', gap: 6 }}>
              {(['all', 'without_ai', 'with_ai'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setRecMode(m)}
                  style={{
                    padding: '6px 12px',
                    fontSize: 11,
                    fontWeight: 600,
                    borderRadius: 999,
                    border: `1px solid ${recMode === m ? colors.primary : colors.border}`,
                    background: recMode === m ? theme.colors.activeBg : 'white',
                    color: recMode === m ? colors.primary : colors.textSecondary,
                    cursor: 'pointer',
                  }}
                >
                  {m === 'all' ? 'Show All' : m === 'without_ai' ? 'Without AI' : 'With AI'}
                </button>
              ))}
            </div>
          </div>
          {!categoryRecs ? (
            <p style={{ color: colors.textMuted }}>Loading recommendations…</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
              {[...categoryRecs.primary, ...(categoryRecs.secondary ?? []), ...(categoryRecs.with_ai ?? [])]
                .filter((id, idx, arr) => arr.indexOf(id) === idx)
                .filter((id) => {
                  const algo = algorithms.find((a) => a.id === id);
                  if (!algo) return true;
                  if (recMode === 'without_ai') return algo.mode === 'without_ai';
                  if (recMode === 'with_ai') return algo.mode === 'with_ai';
                  return true;
                })
                .map((id, rank) => {
                  const algo = algorithms.find((a) => a.id === id);
                  const isPrimary = categoryRecs.primary.includes(id);
                  return (
                    <div key={id} style={{ ...cardStyle, padding: 12, borderLeft: isPrimary ? `3px solid ${colors.primary}` : undefined }}>
                      <div style={{ fontSize: 10, color: colors.textMuted, marginBottom: 4 }}>#{rank + 1} {isPrimary ? 'Recommended' : 'Secondary'}</div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{algo?.name ?? id}</div>
                      <div style={{ marginTop: 6 }}>{algo ? modeBadge(algo.mode) : null}</div>
                      <p style={{ fontSize: 11, color: colors.textSecondary, marginTop: 8 }}>
                        {algo?.detects?.slice(0, 3).join(', ') ?? 'See algorithm detail'}
                      </p>
                      {algo?.requires_reference && (
                        <span style={{ fontSize: 10, color: theme.colors.warning }}>Requires reference image</span>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
          {categoryRecs?.notes && (
            <p style={{ marginTop: 16, fontSize: 12, color: colors.textSecondary }}>{categoryRecs.notes}</p>
          )}
        </div>
      )}

      {viewTab === 'compare' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <DropZone label="Reference Image" accept="image/*" file={refFile} onChange={(f) => setRefFile(f[0] ?? null)} />
          <DropZone label="Sample Image" accept="image/*" file={sampleFile} onChange={(f) => setSampleFile(f[0] ?? null)} />
          <div style={{ gridColumn: '1 / -1' }}>
            <p style={{ fontSize: 12, color: '#475569', marginBottom: 8 }}>
              Selected: {[...selected].join(', ') || 'none — select from Table View'}
            </p>
            <button
              type="button"
              onClick={handleCompare}
              disabled={compareLoading}
              style={{
                padding: '10px 20px',
                background: '#2563EB',
                color: 'white',
                border: 'none',
                borderRadius: 8,
                fontWeight: 600,
                cursor: compareLoading ? 'not-allowed' : 'pointer',
              }}
            >
              {compareLoading ? 'Running…' : 'Run Comparison'}
            </button>
          </div>
          {compareResults.length > 0 && (
            <div style={{ ...cardStyle, gridColumn: '1 / -1' }}>
              <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #DBEAFE' }}>
                    {['Algorithm', 'Verdict', 'Confidence', 'Defect Type', 'Processing'].map((h) => (
                      <th key={h} style={{ textAlign: 'left', padding: 8, color: '#94A3B8' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {compareResults.map((r) => (
                    <tr key={r.algorithm_id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: 8, fontFamily: 'monospace' }}>{r.algorithm_id}</td>
                      <td style={{ padding: 8 }}><VerdictBadge verdict={r.verdict} /></td>
                      <td style={{ padding: 8, fontFamily: 'monospace' }}>{(r.confidence * 100).toFixed(0)}%</td>
                      <td style={{ padding: 8 }}>{(r.parameters?.defect_type as string) ?? '—'}</td>
                      <td style={{ padding: 8 }}>{(r.parameters?.processing_time_ms as number) ?? '—'}ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </PageShell>
  );
}
