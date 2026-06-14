import { CheckCircle, Loader2, Search, Zap } from 'lucide-react';
import DropZone from '../DropZone';
import GoldenAnalysisCard from './GoldenAnalysisCard';
import SetupReviewPanel from './SetupReviewPanel';
import { theme } from '../../styles/theme';
import type { AlgorithmInfo, CategoryRecommendations, GoldenProfileSummary, InputMode, ProductCategory, ToleranceConfig } from '../../types';

const CATEGORY_ICONS: Record<string, string> = {
  'Automotive Parts': '🚗',
  'Electronic Parts': '💻',
  'Building Materials': '🏗️',
  'Nonferrous Metals': '⚙️',
  'Raw Materials': '📦',
  Food: '🍎',
  Medical: '💊',
  Others: '…',
};

const INPUT_MODES: { id: InputMode; icon: string; label: string; desc: string }[] = [
  { id: 'camera', icon: '📷', label: 'Live Camera', desc: 'Webcam / phone' },
  { id: 'video', icon: '🎥', label: 'Upload Video', desc: 'MP4, AVI, MOV' },
  { id: 'image', icon: '🖼️', label: 'Images', desc: 'Single or batch' },
];

type AlgoTab = 'without_ai' | 'with_ai' | 'combined';

function categoryIcon(name: string) {
  return CATEGORY_ICONS[name] ?? '🔍';
}

function shortCategoryName(name: string) {
  return name.replace(' Parts', '').replace(' Materials', '');
}

function ModeBadge({ mode }: { mode: string }) {
  const styles: Record<string, { bg: string; color: string; label: string }> = {
    without_ai: { bg: '#DBEAFE', color: '#2563EB', label: 'RULE' },
    with_ai: { bg: '#EDE9FE', color: '#7C3AED', label: 'AI' },
    combined: { bg: '#FFEDD5', color: '#EA580C', label: 'FUSION' },
  };
  const s = styles[mode] ?? styles.without_ai;
  return (
    <span style={{ background: s.bg, color: s.color, padding: '2px 6px', borderRadius: 999, fontSize: 9, fontWeight: 700 }}>
      {s.label}
    </span>
  );
}

function SectionHeader({ label, complete }: { label: string; complete: boolean }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        borderLeft: `3px solid ${complete ? theme.colors.pass : theme.colors.primary}`,
        paddingLeft: 8,
      }}
    >
      {complete && <CheckCircle size={12} color={theme.colors.pass} />}
      <h3 style={{ fontSize: 12, fontWeight: 700, color: theme.colors.text, margin: 0 }}>{label}</h3>
    </div>
  );
}

function tabCount(algorithms: AlgorithmInfo[], tab: AlgoTab) {
  return algorithms.filter((a) => a.mode === tab).length;
}

export interface InputSetupProps {
  categories: ProductCategory[];
  categoryId: number | null;
  onCategoryChange: (id: number) => void;
  recommendations: CategoryRecommendations | null;
  onApplyRecommendations?: (ids: string[]) => void;
  referenceFile: File | null;
  referencePreview: string | null;
  onReferenceChange: (file: File | null) => void;
  inputSource: InputMode;
  onInputSourceChange: (mode: InputMode) => void;
  algorithms: AlgorithmInfo[];
  selected: string[];
  onToggleAlgo: (id: string) => void;
  algoTab: AlgoTab;
  onAlgoTabChange: (tab: AlgoTab) => void;
  algoSearch: string;
  onAlgoSearchChange: (v: string) => void;
  autoDetecting: boolean;
  autoDetectResult: string | null;
  autoDetectError: string | null;
  onAutoDetect: () => void;
  onSubmit: () => void;
  loading: boolean;
  disabled?: boolean;
  error?: string;
  goldenSummary: GoldenProfileSummary | null;
  goldenBuilding: boolean;
  goldenError?: string | null;
  profileReady: boolean;
  onBuildGoldenProfile: () => void;
  tolerances: ToleranceConfig | null;
  categoryChecks: Record<string, boolean>;
  onToleranceChange: (key: keyof ToleranceConfig, value: number) => void;
  onCategoryCheckChange: (key: string, value: boolean) => void;
}

export default function InputSetup({
  categories,
  categoryId,
  onCategoryChange,
  recommendations,
  onApplyRecommendations,
  referenceFile,
  referencePreview,
  onReferenceChange,
  inputSource,
  onInputSourceChange,
  algorithms,
  selected,
  onToggleAlgo,
  algoTab,
  onAlgoTabChange,
  algoSearch,
  onAlgoSearchChange,
  autoDetecting,
  autoDetectResult,
  autoDetectError,
  onAutoDetect,
  onSubmit,
  loading,
  disabled,
  error,
  goldenSummary,
  goldenBuilding,
  goldenError,
  profileReady,
  onBuildGoldenProfile,
  tolerances,
  categoryChecks,
  onToleranceChange,
  onCategoryCheckChange,
}: InputSetupProps) {
  const filteredAlgorithms = algorithms.filter((a) => {
    if (a.mode !== algoTab) return false;
    if (algoSearch && !a.name.toLowerCase().includes(algoSearch.toLowerCase()) && !a.id.toLowerCase().includes(algoSearch.toLowerCase())) {
      return false;
    }
    return true;
  });

  const categoryName = categories.find((c) => c.id === categoryId)?.name;
  const canStart = !!categoryId && !!referenceFile && selected.length > 0 && profileReady && !loading && !disabled;

  const emptyTabHint =
    algorithms.length === 0
      ? 'No algorithms loaded — check backend connection'
      : filteredAlgorithms.length === 0
        ? `No algorithms in ${algoTab === 'without_ai' ? 'Rule-Based' : algoTab === 'with_ai' ? 'With AI' : 'Combined'} tab — try another tab`
        : null;

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        minHeight: 0,
        overflow: 'hidden',
        height: '100%',
      }}
    >
      <p style={{ fontSize: 13, fontWeight: 600, color: theme.colors.textSecondary, margin: 0, flexShrink: 0 }}>
        New Session · configure category, reference, algorithms
      </p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(260px, 1fr) minmax(300px, 1.2fr) minmax(220px, 0.85fr)',
          gap: 10,
          flex: 1,
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        {/* LEFT — Category + Input */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 0, overflow: 'auto' }}>
          <div className="card" style={{ padding: 12, flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 6 }}>
              <SectionHeader label="① Product Category" complete={categoryId != null} />
              <button
                type="button"
                onClick={onAutoDetect}
                disabled={!referenceFile || autoDetecting}
                title="Auto-detect category from reference image"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '4px 8px',
                  borderRadius: 6,
                  background: theme.colors.activeBg,
                  border: `1px solid ${theme.colors.borderActive}`,
                  color: theme.colors.primary,
                  fontSize: 10,
                  fontWeight: 600,
                  cursor: referenceFile && !autoDetecting ? 'pointer' : 'not-allowed',
                  opacity: referenceFile ? 1 : 0.55,
                  flexShrink: 0,
                }}
              >
                {autoDetecting ? <Loader2 size={11} className="animate-spin" /> : <Zap size={11} />}
                Auto
              </button>
            </div>

            {autoDetectResult && <p style={{ fontSize: 10, color: theme.colors.pass, margin: '0 0 6px' }}>{autoDetectResult}</p>}
            {autoDetectError && <p style={{ fontSize: 10, color: theme.colors.fail, margin: '0 0 6px' }}>{autoDetectError}</p>}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onCategoryChange(cat.id)}
                  title={cat.name}
                  style={{
                    padding: '8px 4px',
                    borderRadius: 8,
                    border: `2px solid ${categoryId === cat.id ? theme.colors.primary : theme.colors.border}`,
                    background: categoryId === cat.id ? theme.colors.activeBg : theme.colors.card,
                    cursor: 'pointer',
                    textAlign: 'center',
                    boxShadow: categoryId === cat.id ? '0 0 0 2px rgba(37,99,235,0.12)' : 'none',
                  }}
                >
                  <div style={{ fontSize: 16, lineHeight: 1, marginBottom: 4 }}>{categoryIcon(cat.name)}</div>
                  <div
                    style={{
                      fontSize: 10,
                      fontWeight: categoryId === cat.id ? 700 : 500,
                      color: categoryId === cat.id ? '#1D4ED8' : theme.colors.textSecondary,
                      lineHeight: 1.2,
                    }}
                  >
                    {shortCategoryName(cat.name)}
                  </div>
                </button>
              ))}
            </div>

            {recommendations && recommendations.primary.length > 0 && (
              <div
                style={{
                  marginTop: 8,
                  padding: '6px 8px',
                  background: theme.colors.passBg,
                  borderRadius: 6,
                  border: `1px solid ${theme.colors.passBorder}`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: 10, fontWeight: 700, color: theme.colors.pass }}>Recommended:</span>
                {recommendations.primary.slice(0, 3).map((a) => (
                  <span key={a} style={{ fontSize: 9, background: 'white', borderRadius: 4, padding: '2px 5px', color: '#15803D' }}>
                    {a}
                  </span>
                ))}
                {onApplyRecommendations && (
                  <button
                    type="button"
                    onClick={() => onApplyRecommendations(recommendations.primary)}
                    style={{
                      marginLeft: 'auto',
                      fontSize: 9,
                      fontWeight: 600,
                      padding: '2px 6px',
                      borderRadius: 4,
                      border: `1px solid ${theme.colors.passBorder}`,
                      background: 'white',
                      color: theme.colors.pass,
                      cursor: 'pointer',
                    }}
                  >
                    Apply
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="card" style={{ padding: 12, flexShrink: 0 }}>
            <SectionHeader label="② Input Mode" complete={!!inputSource} />
            <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
              {INPUT_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  title={m.desc}
                  onClick={() => onInputSourceChange(m.id)}
                  style={{
                    flex: 1,
                    padding: '8px 4px',
                    borderRadius: 8,
                    textAlign: 'center',
                    cursor: 'pointer',
                    border: `2px solid ${inputSource === m.id ? theme.colors.primary : theme.colors.border}`,
                    background: inputSource === m.id ? theme.colors.activeBg : theme.colors.card,
                  }}
                >
                  <div style={{ fontSize: 18 }}>{m.icon}</div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: inputSource === m.id ? '#1D4ED8' : theme.colors.text, marginTop: 4 }}>
                    {m.label}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* CENTER — Reference + Algorithms */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 0, overflow: 'hidden' }}>
          <div className="card" style={{ padding: 12, flexShrink: 0, maxHeight: '42%' }}>
            <SectionHeader label="③ Reference Image" complete={!!referenceFile} />
            <div style={{ marginTop: 8, aspectRatio: '4 / 3', maxHeight: 160, width: '100%' }}>
              <DropZone
                label="Golden Reference"
                sublabel="Defect-free sample"
                accept="image/*"
                file={referenceFile}
                previewUrl={referencePreview}
                onChange={(f) => onReferenceChange(f[0] ?? null)}
                compact
                style={{ height: '100%', minHeight: 100 }}
              />
            </div>
            {referenceFile && (
              <button
                type="button"
                onClick={() => onReferenceChange(null)}
                style={{
                  marginTop: 6,
                  fontSize: 10,
                  color: theme.colors.fail,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                Remove reference
              </button>
            )}
            {referenceFile && (
              <GoldenAnalysisCard
                summary={goldenSummary}
                building={goldenBuilding}
                error={goldenError}
                onBuild={onBuildGoldenProfile}
                buildDisabled={goldenBuilding || disabled}
              />
            )}
          </div>

          <div
            className="card"
            style={{
              padding: 12,
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              minHeight: 220,
            }}
          >
            <SectionHeader label="④ Algorithms" complete={selected.length > 0} />

            <div style={{ display: 'flex', gap: 4, margin: '8px 0', padding: 3, background: theme.colors.bg, borderRadius: 8, flexShrink: 0 }}>
              {(['without_ai', 'with_ai', 'combined'] as const).map((m) => {
                const count = tabCount(algorithms, m);
                const label = m === 'without_ai' ? 'Rule' : m === 'with_ai' ? 'AI' : 'Fusion';
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onAlgoTabChange(m)}
                    style={{
                      flex: 1,
                      padding: '5px 4px',
                      borderRadius: 6,
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: 11,
                      fontWeight: 600,
                      background: algoTab === m ? theme.colors.primary : 'transparent',
                      color: algoTab === m ? 'white' : theme.colors.textSecondary,
                    }}
                  >
                    {label} ({count})
                  </button>
                );
              })}
            </div>

            <div style={{ position: 'relative', marginBottom: 6, flexShrink: 0 }}>
              <Search size={12} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: theme.colors.textMuted }} />
              <input
                className="input"
                placeholder="Search algorithms…"
                value={algoSearch}
                onChange={(e) => onAlgoSearchChange(e.target.value)}
                style={{ width: '100%', padding: '5px 8px 5px 28px', fontSize: 11 }}
              />
            </div>

            <div
              className="scroll-panel"
              style={{
                flex: 1,
                minHeight: 180,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              {emptyTabHint ? (
                <p style={{ fontSize: 11, color: theme.colors.textMuted, textAlign: 'center', padding: 12 }}>{emptyTabHint}</p>
              ) : (
                filteredAlgorithms.map((algo) => {
                  const isSelected = selected.includes(algo.id);
                  return (
                    <label
                      key={algo.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '7px 9px',
                        borderRadius: 8,
                        cursor: 'pointer',
                        background: isSelected ? theme.colors.activeBg : theme.colors.card,
                        border: `1.5px solid ${isSelected ? theme.colors.borderActive : theme.colors.border}`,
                        boxShadow: isSelected ? '0 1px 4px rgba(37,99,235,0.12)' : 'none',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleAlgo(algo.id)}
                        style={{ accentColor: theme.colors.primary, width: 14, height: 14, flexShrink: 0 }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 12, fontWeight: 600 }}>{algo.name}</span>
                          <ModeBadge mode={algo.mode} />
                        </div>
                        <div style={{ fontSize: 10, color: theme.colors.textMuted, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {algo.description}
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* RIGHT — Review + Start */}
        <SetupReviewPanel
          categoryName={categoryName}
          inputMode={inputSource}
          referenceFile={referenceFile}
          referencePreview={referencePreview}
          selected={selected}
          algorithms={algorithms}
          profileReady={profileReady}
          tolerances={tolerances}
          categoryChecks={categoryChecks}
          onToleranceChange={onToleranceChange}
          onCategoryCheckChange={onCategoryCheckChange}
          canStart={canStart}
          loading={loading}
          disabled={disabled}
          error={error}
          onToggleAlgo={onToggleAlgo}
          onSubmit={onSubmit}
        />
      </div>
    </div>
  );
}
