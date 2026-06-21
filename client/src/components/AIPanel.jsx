import { useState } from 'react';
import { assistMessage } from '../api/ai';

const modes = [
  { id: 'rizz', icon: '🔥', label: 'Rizz' },
  { id: 'savage', icon: '😠', label: 'Savage' },
  { id: 'professional', icon: '🤝', label: 'Pro' },
  { id: 'soften', icon: '💌', label: 'Soften' },
  { id: 'emotion', icon: '😢', label: 'Emotion' },
  { id: 'explain', icon: '💬', label: 'Explain' },
  { id: 'reply', icon: '💡', label: 'Reply' }
];

export default function AIPanel({ message, onUseResult, onClose, accessToken }) {
  const [selectedMode, setSelectedMode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleModeSelect = async (mode) => {
    setSelectedMode(mode);
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await assistMessage(message, mode, accessToken);
      if (response.success) {
        setResult(response.result);
      } else {
        setError(response.message || 'Failed to get AI assistance');
      }
    } catch (err) {
      setError(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleUseResult = () => {
    if (result) {
      onUseResult(typeof result === 'string' ? result : '');
      onClose();
    }
  };

  const handleReplySelect = (reply) => {
    onUseResult(reply);
    onClose();
  };

  return (
    <div className="sc-ai-panel open">
      <div className="sc-ai-header">
        <div className="sc-ai-title">✨ AI Assistant</div>
        <button 
          className="sc-ai-close"
          onClick={onClose}
          aria-label="Close AI panel"
        >
          ✕
        </button>
      </div>

      <div className="sc-ai-modes">
        {modes.map((mode) => (
          <button
            key={mode.id}
            className={`sc-ai-mode-btn btn-press ${selectedMode === mode.id ? 'selected' : ''}`}
            onClick={() => handleModeSelect(mode.id)}
            disabled={loading}
          >
            <span className="sc-ai-mode-icon">{mode.icon}</span>
            <span className="sc-ai-mode-label">{mode.label}</span>
          </button>
        ))}
      </div>

      {loading && (
        <div className="sc-ai-loading">
          <div className="sc-ai-loading-spinner"></div>
          <p>AI is thinking...</p>
        </div>
      )}

      {error && (
        <div className="sc-error">
          <p>{error}</p>
        </div>
      )}

      {result && !loading && (
        <div className="sc-ai-result">
          {selectedMode === 'emotion' && typeof result === 'object' ? (
            <div>
              <h4 style={{ color: 'var(--color-text-primary)' }}>Emotion Analysis</h4>
              <div className="sc-ai-result-emotion">
                <span className="sc-ai-emotion-label">Primary Emotion:</span>
                <span className="sc-ai-emotion-value">{result.primaryEmotion}</span>
              </div>
              <div className="sc-ai-result-emotion">
                <span className="sc-ai-emotion-label">Confidence:</span>
                <span className="sc-ai-emotion-value">{result.confidencePercent}%</span>
              </div>
              <div className="sc-ai-result-emotion">
                <span className="sc-ai-emotion-label">Likely Intent:</span>
                <span className="sc-ai-emotion-value">{result.likelyIntent}</span>
              </div>
              <div className="sc-ai-result-emotion">
                <span className="sc-ai-emotion-label">Suggested Tone:</span>
                <span className="sc-ai-emotion-value">{result.suggestedResponseTone}</span>
              </div>
            </div>
          ) : selectedMode === 'reply' && Array.isArray(result) ? (
            <div className="sc-ai-reply-cards">
              <h4>Suggested Replies</h4>
              {result.map((reply, index) => (
                <div key={index} className="sc-ai-reply-card">
                  <div className="sc-ai-reply-tone">{reply.tone}</div>
                  <div className="sc-ai-reply-text">{reply.reply}</div>
                  <button 
                    className="sc-ai-reply-use-btn"
                    onClick={() => handleReplySelect(reply.reply)}
                  >
                    Use This
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="sc-ai-text-result">
              <p className="sc-ai-result-text">{result}</p>
              <div className="sc-ai-text-actions">
                <button 
                  className="sc-ai-use-btn"
                  onClick={handleUseResult}
                >
                  Use This
                </button>
                <button 
                  className="sc-ai-discard-btn"
                  onClick={() => setResult(null)}
                >
                  Discard
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
