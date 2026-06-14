import { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { fetchAdminSettings, fetchAlgorithms, fetchUsers, setActiveRole as persistActiveRole, testOpenAIConnection, updateAdminSettings } from '../api/client';
import PageShell, { ScrollPanel } from '../components/PageShell';
import { cardStyle, colors } from '../styles/theme';
import AlgorithmSelector from '../components/AlgorithmSelector';
import AlertBanner from '../components/AlertBanner';
import type { AlgorithmInfo } from '../types';

const btnPrimary: React.CSSProperties = {
  padding: '8px 16px',
  background: '#2563EB',
  color: 'white',
  border: 'none',
  borderRadius: 8,
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
};

const btnGhost: React.CSSProperties = {
  ...btnPrimary,
  background: 'white',
  color: '#475569',
  border: '1px solid #DBEAFE',
};

const btnBlue: React.CSSProperties = {
  ...btnPrimary,
  background: '#EEF2FF',
  color: '#2563EB',
  border: '1px solid #93C5FD',
};

const TABS = ['AI & Models', 'API Keys', 'Algorithm Defaults', 'System'] as const;

export default function Admin() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('API Keys');
  const [openaiKey, setOpenaiKey] = useState('');
  const [geminiKey, setGeminiKey] = useState('');
  const [showOpenai, setShowOpenai] = useState(false);
  const [showGemini, setShowGemini] = useState(false);
  const [activeModel, setActiveModel] = useState('openai');
  const [openaiModelName, setOpenaiModelName] = useState('gpt-4o');
  const [geminiModelName, setGeminiModelName] = useState('gemini-1.5-flash');
  const [localModelPath, setLocalModelPath] = useState('./models/defect_detector.onnx');
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.5);
  const [defaultAlgorithms, setDefaultAlgorithms] = useState<string[]>(['rule_pipeline']);
  const [algorithms, setAlgorithms] = useState<AlgorithmInfo[]>([]);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [keyTestResult, setKeyTestResult] = useState<'valid' | 'invalid' | null>(null);
  const [openaiConfigured, setOpenaiConfigured] = useState(false);
  const [testingOpenai, setTestingOpenai] = useState(false);
  const [activeRole, setActiveRole] = useState(() => localStorage.getItem('aivi_role') || 'operator');
  const [users, setUsers] = useState<Array<{ id: number; username: string; role: string; display_name: string }>>([]);

  useEffect(() => {
    fetchAlgorithms().then(setAlgorithms).catch(console.error);
    fetchAdminSettings()
      .then((s) => {
        if (s.active_model) setActiveModel(String(s.active_model));
        if (s.openai_model_name) setOpenaiModelName(String(s.openai_model_name));
        if (s.gemini_model_name) setGeminiModelName(String(s.gemini_model_name));
        if (s.local_model_path) setLocalModelPath(String(s.local_model_path));
        if (s.confidence_threshold) setConfidenceThreshold(Number(s.confidence_threshold));
        if (s.default_algorithms) {
          setDefaultAlgorithms(String(s.default_algorithms).split(',').filter(Boolean));
        }
        setOpenaiConfigured(Boolean(s.openai_configured));
      })
      .catch((e) => setError(e.message));
    if (localStorage.getItem('aivi_role') === 'admin') {
      fetchUsers().then(setUsers).catch(() => setUsers([]));
    }
  }, []);

  const handleSave = async () => {
    try {
      const payload: Record<string, unknown> = {
        active_model: activeModel,
        openai_model_name: openaiModelName,
        gemini_model_name: geminiModelName,
        local_model_path: localModelPath,
        confidence_threshold: confidenceThreshold,
        default_algorithms: defaultAlgorithms.join(','),
      };
      if (openaiKey && !openaiKey.includes('...')) payload.openai_api_key = openaiKey;
      if (geminiKey && !geminiKey.includes('...')) payload.gemini_api_key = geminiKey;
      const updated = await updateAdminSettings(payload);
      setOpenaiConfigured(Boolean(updated.openai_configured));
      setAlgorithms(await fetchAlgorithms());
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed');
    }
  };

  const testKey = async () => {
    setTestingOpenai(true);
    setKeyTestResult(null);
    try {
      if (openaiKey && !openaiKey.includes('...')) {
        await updateAdminSettings({ openai_api_key: openaiKey });
      }
      await testOpenAIConnection();
      setKeyTestResult('valid');
      setOpenaiConfigured(true);
    } catch {
      setKeyTestResult(openaiKey.startsWith('sk-') || openaiConfigured ? 'invalid' : 'invalid');
    } finally {
      setTestingOpenai(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    flex: 1,
    padding: '8px 12px',
    border: '1px solid #DBEAFE',
    borderRadius: 8,
    fontSize: 13,
    fontFamily: 'monospace',
  };

  return (
    <PageShell title="Settings" noScroll>

      {error && (
        <div style={{ marginBottom: 12 }}>
          <AlertBanner message={error} type="error" />
        </div>
      )}
      {saved && (
        <div style={{ marginBottom: 12 }}>
          <AlertBanner message="Settings saved" type="info" />
        </div>
      )}

      <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid #DBEAFE', marginBottom: 16 }}>
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            style={{
              padding: '10px 16px',
              background: 'none',
              border: 'none',
              borderBottom: tab === t ? '2px solid #2563EB' : '2px solid transparent',
              color: tab === t ? '#2563EB' : '#475569',
              fontWeight: tab === t ? 600 : 400,
              fontSize: 13,
              cursor: 'pointer',
              marginBottom: -1,
            }}
          >
            {t}
          </button>
        ))}
      </div>

      <ScrollPanel>
      {tab === 'API Keys' && (
        <div style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <h2 style={{ fontSize: 14, fontWeight: 600, color: '#0F172A', margin: 0 }}>API Keys</h2>
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                padding: '4px 10px',
                borderRadius: 999,
                background: openaiConfigured ? '#DCFCE7' : '#FEE2E2',
                color: openaiConfigured ? colors.pass : colors.fail,
              }}
            >
              OpenAI {openaiConfigured ? 'Connected' : 'Not configured'}
            </span>
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 12, color: '#475569', display: 'block', marginBottom: 6 }}>OpenAI API Key</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type={showOpenai ? 'text' : 'password'}
                value={openaiKey}
                onChange={(e) => setOpenaiKey(e.target.value)}
                placeholder="sk-..."
                style={inputStyle}
              />
              <button type="button" onClick={() => setShowOpenai(!showOpenai)} style={btnGhost}>
                {showOpenai ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 12, color: '#475569', display: 'block', marginBottom: 6 }}>Gemini API Key</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type={showGemini ? 'text' : 'password'}
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AI..."
                style={inputStyle}
              />
              <button type="button" onClick={() => setShowGemini(!showGemini)} style={btnGhost}>
                {showGemini ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button type="button" onClick={testKey} disabled={testingOpenai} style={btnBlue}>
              {testingOpenai ? 'Testing…' : 'Test OpenAI'}
            </button>
            <button type="button" onClick={handleSave} style={btnPrimary}>
              Save
            </button>
            {keyTestResult === 'valid' && <span style={{ color: colors.pass, fontSize: 12 }}>✓ OpenAI reachable</span>}
            {keyTestResult === 'invalid' && <span style={{ color: colors.fail, fontSize: 12 }}>✗ Connection failed</span>}
          </div>
        </div>
      )}

      {tab === 'AI & Models' && (
        <div style={cardStyle}>
          <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Model Configuration</h2>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, color: '#475569', display: 'block', marginBottom: 6 }}>Active Model</label>
            <select
              value={activeModel}
              onChange={(e) => setActiveModel(e.target.value)}
              style={{ ...inputStyle, width: '100%' }}
            >
              <option value="openai">OpenAI GPT-4o Vision</option>
              <option value="gemini">Google Gemini Vision</option>
              <option value="local">Local ONNX Model</option>
            </select>
          </div>
          {activeModel === 'openai' && (
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 12, color: '#475569', display: 'block', marginBottom: 6 }}>OpenAI Model</label>
              <select
                value={openaiModelName}
                onChange={(e) => setOpenaiModelName(e.target.value)}
                style={{ ...inputStyle, width: '100%' }}
              >
                <option value="gpt-4o">gpt-4o</option>
                <option value="gpt-4o-mini">gpt-4o-mini</option>
                <option value="gpt-4-turbo">gpt-4-turbo</option>
              </select>
            </div>
          )}
          {activeModel === 'gemini' && (
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 12, color: '#475569', display: 'block', marginBottom: 6 }}>Gemini Model</label>
              <select
                value={geminiModelName}
                onChange={(e) => setGeminiModelName(e.target.value)}
                style={{ ...inputStyle, width: '100%' }}
              >
                <option value="gemini-1.5-flash">gemini-1.5-flash</option>
                <option value="gemini-1.5-pro">gemini-1.5-pro</option>
                <option value="gemini-2.0-flash">gemini-2.0-flash</option>
              </select>
            </div>
          )}
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, color: '#475569', display: 'block', marginBottom: 6 }}>Local Model Path</label>
            <input
              type="text"
              value={localModelPath}
              onChange={(e) => setLocalModelPath(e.target.value)}
              style={{ ...inputStyle, width: '100%' }}
            />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 12, color: '#475569', display: 'block', marginBottom: 6 }}>
              Confidence Threshold: {confidenceThreshold}
            </label>
            <input
              type="range"
              min={0.1}
              max={0.99}
              step={0.01}
              value={confidenceThreshold}
              onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>
          <button type="button" onClick={handleSave} style={btnPrimary}>
            Save
          </button>
        </div>
      )}

      {tab === 'Algorithm Defaults' && (
        <div className="card" style={{ ...cardStyle, display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh - 280px)' }}>
          <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16, flexShrink: 0 }}>Default Algorithms</h2>
          <div className="scroll-panel" style={{ flex: 1, minHeight: 0, overflowY: 'scroll', paddingRight: 4 }}>
            <AlgorithmSelector algorithms={algorithms} selected={defaultAlgorithms} onChange={setDefaultAlgorithms} />
          </div>
          <button type="button" onClick={handleSave} className="btn-primary" style={{ marginTop: 16, flexShrink: 0, alignSelf: 'flex-start' }}>
            Save
          </button>
        </div>
      )}

      {tab === 'System' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={cardStyle}>
            <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>Active Role (RBAC)</h2>
            <p style={{ fontSize: 12, color: '#64748B', marginBottom: 8 }}>Sent as X-AIVI-Role header on API requests.</p>
            <select
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value)}
              style={{ padding: '8px 12px', border: '1px solid #DBEAFE', borderRadius: 8, fontSize: 13, marginBottom: 8 }}
            >
              <option value="admin">Admin</option>
              <option value="operator">Operator</option>
              <option value="viewer">Viewer</option>
            </select>
            <button
              type="button"
              onClick={() => {
                persistActiveRole(activeRole);
                if (activeRole === 'admin') fetchUsers().then(setUsers).catch(() => setUsers([]));
              }}
              style={btnPrimary}
            >
              Apply Role
            </button>
          </div>
          {users.length > 0 && (
            <div style={cardStyle}>
              <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Users</h2>
              <table style={{ width: '100%', fontSize: 12 }}>
                <thead>
                  <tr style={{ color: '#94A3B8' }}>
                    <th style={{ textAlign: 'left', padding: 6 }}>User</th>
                    <th style={{ textAlign: 'left', padding: 6 }}>Role</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} style={{ borderTop: '1px solid #F1F5F9' }}>
                      <td style={{ padding: 6 }}>{u.display_name || u.username}</td>
                      <td style={{ padding: 6, fontFamily: 'monospace' }}>{u.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div style={cardStyle}>
            <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>System Info</h2>
            <p style={{ fontSize: 13, color: '#475569' }}>AIVI Visual Inspection System v1.0</p>
            <p style={{ fontSize: 12, color: '#94A3B8', marginTop: 8 }}>Truth-first inspection platform</p>
          </div>
        </div>
      )}
      </ScrollPanel>
    </PageShell>
  );
}
