import { useState, useEffect } from 'react';
import { getAnalysisStatus } from '../api';

interface AnalysisFeature {
  library: string;
  status: 'active' | 'fallback';
  version?: string;
  method?: string;
  error?: string;
}

interface AnalysisStatus {
  bpm: AnalysisFeature;
  key: AnalysisFeature;
  structure: AnalysisFeature;
  energy: AnalysisFeature;
  peaks: AnalysisFeature;
}

export function DevTab() {
  const [status, setStatus] = useState<AnalysisStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAnalysisStatus()
      .then(setStatus)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="dev-tab"><p>Loading...</p></div>;
  }

  if (error) {
    return (
      <div className="dev-tab">
        <h2>Dev Tools</h2>
        <p className="error">Error: {error}</p>
        <p>Make sure the backend is running.</p>
      </div>
    );
  }

  const features = [
    { name: 'BPM Detection', key: 'bpm' as const, preferred: 'madmom' },
    { name: 'Key Detection', key: 'key' as const, preferred: 'essentia' },
    { name: 'Structure Analysis', key: 'structure' as const, preferred: 'allin1' },
    { name: 'Energy Calculation', key: 'energy' as const, preferred: 'librosa' },
    { name: 'Waveform Peaks', key: 'peaks' as const, preferred: 'librosa' },
  ];

  return (
    <div className="dev-tab">
      <h2>Analysis Libraries</h2>
      <p className="dev-subtitle">Shows which audio analysis libraries are active vs fallback</p>

      <div className="analysis-status-grid">
        {features.map(({ name, key, preferred }) => {
          const feature = status?.[key];
          if (!feature) return null;

          const isPreferred = feature.library === preferred;
          const statusClass = feature.status === 'active' && isPreferred ? 'optimal' :
                             feature.status === 'active' ? 'active' : 'fallback';

          return (
            <div key={key} className={`analysis-card ${statusClass}`}>
              <div className="analysis-header">
                <span className="analysis-name">{name}</span>
                <span className={`status-badge ${statusClass}`}>
                  {statusClass === 'optimal' ? '✓ Optimal' :
                   statusClass === 'active' ? '✓ Active' : '○ Fallback'}
                </span>
              </div>
              <div className="analysis-details">
                <div className="library-name">{feature.library}</div>
                {feature.version && <div className="library-version">v{feature.version}</div>}
                {feature.method && <div className="library-method">{feature.method}</div>}
                {feature.error && <div className="library-error">{feature.error}</div>}
              </div>
            </div>
          );
        })}
      </div>

      <div className="dev-legend">
        <h3>Legend</h3>
        <ul>
          <li><span className="status-badge optimal">✓ Optimal</span> Best library for this task</li>
          <li><span className="status-badge active">✓ Active</span> Using intended library</li>
          <li><span className="status-badge fallback">○ Fallback</span> Using librosa (install preferred library for better results)</li>
        </ul>
      </div>

      <div className="dev-install-help">
        <h3>Install Missing Libraries</h3>
        <code>pip install madmom essentia allin1</code>
        <p>Note: madmom needs <code>pip install git+https://github.com/CPJKU/madmom.git</code> for Python 3.12+</p>
      </div>
    </div>
  );
}
