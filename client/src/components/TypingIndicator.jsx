export default function TypingIndicator({ senderName = 'Someone' }) {
  return (
    <>
      <style>{`
        @keyframes typingBounce {
          0%, 60%, 100% {
            transform: translateY(0);
            opacity: 0.4;
          }
          30% {
            transform: translateY(-8px);
            opacity: 1;
          }
        }
        .typing-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: rgba(255,255,255,0.60);
          display: inline-block;
        }
        .typing-dot:nth-child(1) { animation: typingBounce 1s 0ms infinite; }
        .typing-dot:nth-child(2) { animation: typingBounce 1s 150ms infinite; }
        .typing-dot:nth-child(3) { animation: typingBounce 1s 300ms infinite; }
      `}</style>
      <div 
        role="status" 
        aria-live="polite"
        style={{
          background: 'rgba(30,30,30,0.80)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: '20px',
          padding: '10px 16px',
          display: 'flex',
          gap: '6px',
          alignItems: 'center',
          width: 'fit-content'
        }}
      >
        <span className="typing-dot" aria-hidden />
        <span className="typing-dot" aria-hidden />
        <span className="typing-dot" aria-hidden />
        <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.7)', marginLeft: '4px' }}>
          {senderName} is typing...
        </span>
      </div>
    </>
  );
}
