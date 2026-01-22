import { useState, useEffect } from 'react';
import type { User, AnalyzedTrack } from './types';
import { login, getUser } from './api';
import { ImportTab } from './components/ImportTab';
import { CompareTab } from './components/CompareTab';
import { DevTab } from './components/DevTab';
import './App.css';

type Tab = 'import' | 'compare' | 'mix' | 'dev';

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState<Tab>('import');
  const [compareSlot1, setCompareSlot1] = useState<AnalyzedTrack | null>(null);
  const [compareSlot2, setCompareSlot2] = useState<AnalyzedTrack | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Check for user_id in URL params (OAuth callback)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const userId = params.get('user_id');
    const isPremium = params.get('is_premium') === 'true';
    const authError = params.get('error');

    if (authError) {
      setError(`Authentication failed: ${authError}`);
      return;
    }

    if (userId) {
      // Clear URL params
      window.history.replaceState({}, '', window.location.pathname);

      // Load user from API
      getUser(userId)
        .then(setUser)
        .catch(() => {
          // User info in URL might be enough
          setUser({
            spotify_id: userId,
            display_name: userId,
            is_premium: isPremium,
          });
        });
    }

    // Check localStorage for saved user
    const savedUserId = localStorage.getItem('spotify_user_id');
    if (savedUserId && !userId) {
      getUser(savedUserId)
        .then(setUser)
        .catch(() => localStorage.removeItem('spotify_user_id'));
    }
  }, []);

  // Save user to localStorage
  useEffect(() => {
    if (user) {
      localStorage.setItem('spotify_user_id', user.spotify_id);
    }
  }, [user]);

  // Handle track selection for comparison
  const handleSelectTrack = (track: AnalyzedTrack) => {
    if (!compareSlot1) {
      setCompareSlot1(track);
    } else if (!compareSlot2) {
      setCompareSlot2(track);
    } else {
      // Both slots full, replace slot 1
      setCompareSlot1(track);
    }
    // Switch to compare tab
    setTab('compare');
  };

  const handleClearSlot = (slot: 1 | 2) => {
    if (slot === 1) setCompareSlot1(null);
    else setCompareSlot2(null);
  };

  const handleLogout = () => {
    localStorage.removeItem('spotify_user_id');
    setUser(null);
    setCompareSlot1(null);
    setCompareSlot2(null);
  };

  // Not logged in
  if (!user) {
    return (
      <div className="app login-screen">
        <h1>NextUp</h1>
        <p>Analyze your Spotify library for DJ mixing</p>
        {error && <div className="error">{error}</div>}
        <button className="login-btn" onClick={login}>
          Connect with Spotify
        </button>
      </div>
    );
  }

  return (
    <div className="app">
      <header>
        <h1>NextUp</h1>
        <div className="user-info">
          <span>{user.display_name}</span>
          {!user.is_premium && <span className="premium-warning">⚠ Premium required for playback</span>}
          <button onClick={handleLogout}>Logout</button>
        </div>
      </header>

      <nav className="tabs">
        <button
          className={tab === 'import' ? 'active' : ''}
          onClick={() => setTab('import')}
        >
          Import
        </button>
        <button
          className={tab === 'compare' ? 'active' : ''}
          onClick={() => setTab('compare')}
        >
          Compare
          {(compareSlot1 || compareSlot2) && (
            <span className="tab-badge">
              {(compareSlot1 ? 1 : 0) + (compareSlot2 ? 1 : 0)}
            </span>
          )}
        </button>
        <button
          className={tab === 'mix' ? 'active' : ''}
          onClick={() => setTab('mix')}
        >
          Mix
        </button>
        <button
          className={tab === 'dev' ? 'active' : ''}
          onClick={() => setTab('dev')}
        >
          Dev
        </button>
      </nav>

      <main>
        {tab === 'import' && (
          <ImportTab userId={user.spotify_id} onSelectTrack={handleSelectTrack} />
        )}
        {tab === 'compare' && (
          <CompareTab
            track1={compareSlot1}
            track2={compareSlot2}
            onClearSlot={handleClearSlot}
            userId={user.spotify_id}
            onReanalyze={() => setTab('import')}
          />
        )}
        {tab === 'mix' && (
          <div className="mix-placeholder">
            <h2>Auto-Mix Coming Soon</h2>
            <p>
              This feature will automatically sequence your tracks based on
              BPM, key, and energy for optimal flow.
            </p>
          </div>
        )}
        {tab === 'dev' && <DevTab />}
      </main>
    </div>
  );
}

export default App;
