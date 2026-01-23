import { useState } from 'react'
import './App.css'

function App() {
  const [selectedModel] = useState('lil chef')

  return (
    <div className="app">
      <header className="header">
        <h1 className="logo">lil chef</h1>
        <button className="cta-button">LET US COOK</button>
      </header>

      <main className="main">
        <div className="grid-frame">
          <span className="corner">+</span>
          <span className="line"></span>
          <span className="corner">+</span>
          <span className="line"></span>
          <span className="corner">+</span>
        </div>

        <p className="tagline">
          ANYONE CAN COOK.<br />
          LLM-POWERED DJ MIXING.
        </p>

        <div className="model-card">
          <div className="model-icon">🐀</div>
          <div className="model-info">
            <span className="model-label">MODEL</span>
            <span className="model-name">{selectedModel}</span>
          </div>
          <span className="model-status">●</span>
        </div>

        <div className="grid-frame">
          <span className="corner">+</span>
          <span className="line"></span>
          <span className="corner">+</span>
          <span className="line"></span>
          <span className="corner">+</span>
        </div>
      </main>

      <footer className="footer">
        <span className="footer-text">LC</span>
        <span className="footer-number">01</span>
      </footer>
    </div>
  )
}

export default App
