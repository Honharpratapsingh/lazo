import { useEffect, useRef } from 'react';
import { useCall } from '../context/CallContext.jsx';

function formatDuration(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function initialFromName(name) {
  if (!name || typeof name !== 'string') return '?';
  return name.charAt(0).toUpperCase();
}

export default function CallModal() {
  const {
    callState,
    callType,
    callerName,
    callerAvatar,
    callDuration,
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    answerCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera,
  } = useCall();

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';

  // Attach local stream to video
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  // Attach remote stream to video
  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const avatarSrc = callerAvatar ? `${backendUrl}${callerAvatar}` : null;

  // ── Incoming Call ──
  if (callState === 'incoming') {
    return (
      <div className="call-modal-overlay">
        <div className="call-modal call-modal--incoming">
          <div className="call-incoming-avatar-wrap">
            <div className="call-ring-animation" />
            {avatarSrc ? (
              <img src={avatarSrc} alt="" className="call-avatar-img call-avatar-img--lg" />
            ) : (
              <div className="call-avatar-initial call-avatar-initial--lg">
                {initialFromName(callerName)}
              </div>
            )}
          </div>
          <div className="call-caller-name">{callerName}</div>
          <div className="call-status-text">
            Incoming {callType === 'video' ? 'video' : 'voice'} call
          </div>
          <div className="call-actions">
            <button className="call-btn call-btn--reject" onClick={rejectCall} aria-label="Reject call">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"></path>
                <line x1="23" y1="1" x2="1" y2="23"></line>
              </svg>
            </button>
            <button className="call-btn call-btn--accept" onClick={answerCall} aria-label="Accept call">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2z"></path>
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Outgoing Call ──
  if (callState === 'outgoing') {
    return (
      <div className="call-modal-overlay">
        <div className="call-modal call-modal--outgoing">
          <div className="call-incoming-avatar-wrap">
            <div className="call-ring-animation call-ring-animation--pulse" />
            {avatarSrc ? (
              <img src={avatarSrc} alt="" className="call-avatar-img call-avatar-img--lg" />
            ) : (
              <div className="call-avatar-initial call-avatar-initial--lg">
                {initialFromName(callerName)}
              </div>
            )}
          </div>
          <div className="call-caller-name">{callerName}</div>
          <div className="call-status-text">Calling…</div>
          <div className="call-actions">
            <button className="call-btn call-btn--reject" onClick={endCall} aria-label="Cancel call">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"></path>
                <line x1="23" y1="1" x2="1" y2="23"></line>
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Active Call ──
  if (callState === 'active') {
    const isVideo = callType === 'video';

    return (
      <div className="call-modal-overlay">
        <div className={`call-modal call-modal--active ${isVideo ? 'call-modal--video' : ''}`}>
          {isVideo ? (
            <>
              {/* Remote video - full screen */}
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="call-remote-video"
              />
              {/* Local video - PiP */}
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="call-local-video-pip"
              />
            </>
          ) : (
            /* Voice call UI */
            <div className="call-voice-display">
              {avatarSrc ? (
                <img src={avatarSrc} alt="" className="call-avatar-img call-avatar-img--lg" />
              ) : (
                <div className="call-avatar-initial call-avatar-initial--lg">
                  {initialFromName(callerName)}
                </div>
              )}
              <div className="call-caller-name">{callerName}</div>
              <div className="call-status-text">Connected</div>
            </div>
          )}

          {/* Duration */}
          <div className="call-duration">{formatDuration(callDuration)}</div>

          {/* Controls */}
          <div className="call-controls">
            <button
              className={`call-control-btn ${isMuted ? 'call-control-btn--active' : ''}`}
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="1" y1="1" x2="23" y2="23"></line>
                  <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"></path>
                  <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2c0 .76-.13 1.49-.36 2.18"></path>
                  <line x1="12" y1="19" x2="12" y2="23"></line>
                  <line x1="8" y1="23" x2="16" y2="23"></line>
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                  <line x1="12" y1="19" x2="12" y2="23"></line>
                  <line x1="8" y1="23" x2="16" y2="23"></line>
                </svg>
              )}
            </button>

            {isVideo && (
              <button
                className={`call-control-btn ${isCameraOff ? 'call-control-btn--active' : ''}`}
                onClick={toggleCamera}
                aria-label={isCameraOff ? 'Turn on camera' : 'Turn off camera'}
              >
                {isCameraOff ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16.5 7.5l5-3v15l-5-3"></path>
                    <line x1="1" y1="1" x2="23" y2="23"></line>
                    <path d="M1 7.5h12.5a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2z"></path>
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="23 7 16 12 23 17 23 7"></polygon>
                    <rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect>
                  </svg>
                )}
              </button>
            )}

            <button className="call-btn call-btn--reject call-btn--end" onClick={endCall} aria-label="End call">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"></path>
                <line x1="23" y1="1" x2="1" y2="23"></line>
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
