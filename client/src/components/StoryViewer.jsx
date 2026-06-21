import React, { useState, useEffect, useRef } from 'react';
import { viewStory, deleteStory, reactToStory } from '../api/stories';
import { useSocket } from '../context/SocketContext';
import { encryptMessage, generateHash } from '../utils/encrypt';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function formatTimeAgo(dateString) {
  const diff = Date.now() - new Date(dateString).getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  if (hours < 1) {
    const mins = Math.floor(diff / (1000 * 60));
    return `${mins}m ago`;
  }
  return `${hours}h ago`;
}

function initialLetter(name) {
  return name ? name.trim().charAt(0).toUpperCase() : '?';
}

export default function StoryViewer({ 
  stories, 
  initialGroupIndex, 
  token, 
  currentUser,
  onClose, 
  onRefresh 
}) {
  const { socket } = useSocket();
  const [groupIndex, setGroupIndex] = useState(initialGroupIndex);
  const [storyIndex, setStoryIndex] = useState(0);
  const [showViewers, setShowViewers] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [liveViewers, setLiveViewers] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [showToast, setShowToast] = useState(false);
  
  const currentGroup = stories[groupIndex];
  const currentStory = currentGroup?.stories[storyIndex];
  
  const videoRef = useRef(null);
  const timerRef = useRef(null);
  const remainingTimeRef = useRef(5000);
  const startTimeRef = useRef(Date.now());
  const [floatingEmojis, setFloatingEmojis] = useState([]);
  const [storyReactions, setStoryReactions] = useState([]);

  // Sync reactions when story changes
  useEffect(() => {
    if (currentStory) {
      setStoryReactions(currentStory.reactions || []);
    }
  }, [currentStory]);

  // Sync live viewers when story changes
  useEffect(() => {
    if (currentStory) {
      setLiveViewers(currentStory.viewers || []);
    }
  }, [currentStory]);

  // Listen for real-time views and reactions
  useEffect(() => {
    if (!socket) return;
    
    const handleStoryViewerUpdate = ({ storyId, viewerCount, viewers }) => {
      if (currentStory && currentStory._id === storyId) {
        setLiveViewers(viewers);
      }
    };

    const handleStoryReaction = ({ storyId, reaction, reactions }) => {
      if (currentStory && currentStory._id === storyId) {
        setStoryReactions(reactions);
        const id = Date.now() + Math.random();
        setFloatingEmojis(prev => [...prev, { id, emoji: reaction.emoji }]);
        setTimeout(() => {
          setFloatingEmojis(prev => prev.filter(e => e.id !== id));
        }, 2000);
      }
    };

    socket.on('storyViewerUpdate', handleStoryViewerUpdate);
    socket.on('storyReaction', handleStoryReaction);
    return () => {
      socket.off('storyViewerUpdate', handleStoryViewerUpdate);
      socket.off('storyReaction', handleStoryReaction);
    };
  }, [socket, currentStory]);

  // Reset timer on story change
  useEffect(() => {
    remainingTimeRef.current = currentStory?.mediaType === 'video' ? 15000 : 5000;
  }, [currentStory]);

  useEffect(() => {
    if (!currentStory) return;

    // Mark as viewed
    if (!currentStory.hasViewed && currentGroup.userId !== currentUser.id) {
      if (socket) {
        socket.emit('viewStory', { storyId: currentStory._id });
        currentStory.hasViewed = true;
      } else {
        viewStory(currentStory._id, token).catch(console.error);
        currentStory.hasViewed = true;
      }
    }

    // Auto advance timer
    const advanceStory = () => {
      if (storyIndex < currentGroup.stories.length - 1) {
        setStoryIndex(prev => prev + 1);
      } else if (groupIndex < stories.length - 1) {
        setGroupIndex(prev => prev + 1);
        setStoryIndex(0);
      } else {
        onClose();
      }
    };

    if (!isPaused) {
      startTimeRef.current = Date.now();
      timerRef.current = setTimeout(advanceStory, remainingTimeRef.current);
    }

    return () => {
      clearTimeout(timerRef.current);
      if (!isPaused) {
        remainingTimeRef.current -= (Date.now() - startTimeRef.current);
      }
    };
  }, [currentStory, groupIndex, storyIndex, isPaused, stories.length, token, currentUser.id, currentGroup?.userId, onClose]);

  useEffect(() => {
    if (videoRef.current && currentStory?.mediaType === 'video') {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    }
  }, [currentStory]);

  const handleSendReply = async (text) => {
    if (!text.trim() || !socket || !currentUser || !currentStory || !currentGroup) return;
    setSendingReply(true);
    try {
      const secret = import.meta.env.VITE_ENCRYPTION_SECRET || '';
      const receiverId = currentGroup.userId;
      
      const { ciphertext, iv } = await encryptMessage(text, secret, receiverId);
      const hash = await generateHash(text);
      
      const payload = {
        receiverId,
        message: ciphertext,
        iv,
        hash,
        replyToStoryId: currentStory._id,
        replyToStoryMedia: currentStory.mediaUrl,
      };
      
      socket.emit('sendMessage', payload);
      setReplyText('');
      
      setShowToast(true);
      setTimeout(() => setShowToast(false), 2000);
    } catch (e) {
      console.error('Failed to send reply:', e);
    } finally {
      setSendingReply(false);
    }
  };

  const handleReact = async (emoji) => {
    if (!currentStory || !token) return;
    
    // Play local animation immediately
    const id = Date.now() + Math.random();
    setFloatingEmojis(prev => [...prev, { id, emoji }]);
    setTimeout(() => {
      setFloatingEmojis(prev => prev.filter(e => e.id !== id));
    }, 2000);

    try {
      await reactToStory(currentStory._id, emoji, token);
    } catch (err) {
      console.error('Failed to react:', err);
    }
  };

  const handlePrev = (e) => {
    e.stopPropagation();
    if (storyIndex > 0) {
      setStoryIndex(prev => prev - 1);
    } else if (groupIndex > 0) {
      setGroupIndex(prev => prev - 1);
      setStoryIndex(stories[groupIndex - 1].stories.length - 1);
    }
  };

  const handleNext = (e) => {
    e.stopPropagation();
    if (storyIndex < currentGroup.stories.length - 1) {
      setStoryIndex(prev => prev + 1);
    } else if (groupIndex < stories.length - 1) {
      setGroupIndex(prev => prev + 1);
      setStoryIndex(0);
    } else {
      onClose();
    }
  };

  const handleDelete = async (e) => {
    e.stopPropagation();
    if (window.confirm('Delete this story?')) {
      try {
        setIsPaused(true);
        await deleteStory(currentStory._id, token);
        await onRefresh();
        onClose();
      } catch (err) {
        console.error(err);
        alert('Failed to delete story');
        setIsPaused(false);
      }
    }
  };

  if (!currentGroup || !currentStory) return null;

  const isOwner = currentGroup.userId === currentUser.id;
  const mediaUrl = currentStory.mediaUrl.startsWith('http') 
    ? currentStory.mediaUrl 
    : `${API_BASE}${currentStory.mediaUrl}`;

  return (
    <>
      <style>{`
        @keyframes storyFillBar {
          from { width: 0%; }
          to { width: 100%; }
        }
        .story-viewer-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.85);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          z-index: 2000;
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: "Inter", sans-serif;
        }
        @keyframes floatUpEmoji {
          0% { transform: translateY(0) scale(1); opacity: 1; }
          100% { transform: translateY(-200px) scale(1.5); opacity: 0; }
        }
        .floating-emoji {
          position: absolute;
          bottom: 120px;
          right: 30px;
          font-size: 40px;
          animation: floatUpEmoji 2s ease-out forwards;
          pointer-events: none;
          z-index: 100;
          text-shadow: 0 4px 12px rgba(0,0,0,0.5);
        }
        .story-card {
          position: relative;
          width: 100%;
          max-width: 420px;
          height: 90vh;
          max-height: 750px;
          border-radius: 20px;
          overflow: hidden;
          background: #0A0A0A;
          box-shadow: 0 24px 80px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.06);
        }
        @media (max-width: 480px) {
          .story-card {
            max-width: 100%;
            height: 100vh;
            max-height: 100vh;
            border-radius: 0;
          }
        }
        .story-media-container {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .story-media-container img,
        .story-media-container video {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .story-progress-bar-track {
          flex: 1;
          height: 3px;
          border-radius: 2px;
          background: rgba(255, 255, 255, 0.30);
          overflow: hidden;
        }
        .story-nav-zone {
          position: absolute;
          top: 0;
          height: 100%;
          z-index: 10;
          cursor: pointer;
        }
        .story-header-btn {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.12);
          border: none;
          color: #FFFFFF;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          font-size: 15px;
          transition: background 0.2s;
        }
        .story-header-btn:hover {
          background: rgba(255, 255, 255, 0.22);
        }
        .story-viewers-sheet {
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          background: rgba(14, 14, 14, 0.95);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border-top-left-radius: 20px;
          border-top-right-radius: 20px;
          padding: 20px;
          z-index: 30;
          max-height: 45%;
          overflow-y: auto;
          box-shadow: 0 -8px 30px rgba(0, 0, 0, 0.5);
        }
      `}</style>

      <div className="story-viewer-backdrop story-viewer-enter" onClick={onClose}>
        <div className="story-card" onClick={(e) => e.stopPropagation()}>

          {/* Media */}
          <div className="story-media-container">
            {currentStory.mediaType === 'video' ? (
              <video 
                ref={videoRef}
                src={mediaUrl}
                autoPlay
                muted
                playsInline
                onEnded={() => {
                  if (!isPaused) handleNext({ stopPropagation: () => {} });
                }}
              />
            ) : currentStory.mediaType === 'text' ? (
              <div style={{
                width: '100%', height: '100%',
                background: currentStory.backgroundStyle || 'linear-gradient(135deg, #FF6B6B, #556270)',
                display: 'flex', alignItems: 'center', justifyItems: 'center', padding: '24px',
                boxSizing: 'border-box'
              }}>
                <div style={{
                  width: '100%', textAlign: 'center', color: '#FFF', fontSize: '28px',
                  fontWeight: '600', textShadow: '0 2px 8px rgba(0,0,0,0.4)',
                  wordBreak: 'break-word', whiteSpace: 'pre-wrap'
                }}>
                  {currentStory.caption}
                </div>
              </div>
            ) : (
              <img 
                src={mediaUrl} 
                alt="Story"
                onError={(e) => {
                  console.error('[StoryViewer] Image failed to load:', mediaUrl);
                  e.target.style.display = 'none';
                }}
              />
            )}
          </div>

          {/* Navigation Zones */}
          <div 
            className="story-nav-zone"
            onClick={handlePrev}
            onMouseDown={() => setIsPaused(true)}
            onMouseUp={() => setIsPaused(false)}
            onMouseLeave={() => setIsPaused(false)}
            onTouchStart={() => setIsPaused(true)}
            onTouchEnd={() => setIsPaused(false)}
            onTouchCancel={() => setIsPaused(false)}
            style={{ left: 0, width: '40%' }} 
          />
          <div 
            className="story-nav-zone"
            onClick={handleNext}
            onMouseDown={() => setIsPaused(true)}
            onMouseUp={() => setIsPaused(false)}
            onMouseLeave={() => setIsPaused(false)}
            onTouchStart={() => setIsPaused(true)}
            onTouchEnd={() => setIsPaused(false)}
            onTouchCancel={() => setIsPaused(false)}
            style={{ right: 0, width: '60%' }} 
          />

          {/* Progress Bars */}
          <div style={{
            position: 'absolute', top: '8px', left: '12px', right: '12px',
            display: 'flex', gap: '4px', zIndex: 20
          }}>
            {currentGroup.stories.map((s, idx) => (
              <div key={s._id} className="story-progress-bar-track">
                <div style={{
                  height: '100%',
                  background: '#FFFFFF',
                  borderRadius: '2px',
                  width: idx < storyIndex ? '100%' : '0%',
                  animation: idx === storyIndex && s.mediaType !== 'video' 
                    ? 'storyFillBar 5s linear forwards' 
                    : 'none',
                  animationPlayState: isPaused ? 'paused' : 'running'
                }} />
              </div>
            ))}
          </div>

          {/* Header */}
          <div style={{
            position: 'absolute', top: '22px', left: '10px', right: '10px',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            zIndex: 20
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '36px', height: '36px', borderRadius: '50%',
                background: currentGroup.userAvatar ? `url(${currentGroup.userAvatar}) center/cover` : '#262626',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#FFF', fontWeight: '600', fontSize: '14px', border: '1px solid rgba(255,255,255,0.15)',
                flexShrink: 0
              }}>
                {!currentGroup.userAvatar && initialLetter(currentGroup.userName)}
              </div>
              <div>
                <div style={{ color: '#FFFFFF', fontSize: '14px', fontWeight: '600', lineHeight: 1.2 }}>
                  {currentGroup.userName}
                </div>
                <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: '12px' }}>
                  {formatTimeAgo(currentStory.createdAt)}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              {isOwner && (
                <button className="story-header-btn" onClick={handleDelete} title="Delete story">
                  🗑️
                </button>
              )}
              <button className="story-header-btn" onClick={onClose} title="Close">
                ✕
              </button>
            </div>
          </div>

          {/* Bottom Gradient */}
          <div style={{
            position: 'absolute', bottom: 0, left: 0, right: 0, height: '180px',
            background: 'linear-gradient(transparent, rgba(0,0,0,0.75))',
            zIndex: 15, pointerEvents: 'none'
          }} />

          {/* Caption */}
          {currentStory.caption && currentStory.mediaType !== 'text' && (
            <div style={{
              position: 'absolute', bottom: isOwner ? '64px' : '68px', left: 0, right: 0,
              padding: '0 20px', color: '#FFFFFF', fontSize: '15px', fontWeight: '400',
              textShadow: '0 1px 6px rgba(0,0,0,0.9)', zIndex: 20, textAlign: 'center',
              lineHeight: 1.4
            }}>
              {currentStory.caption}
            </div>
          )}

          {/* Viewers Button (Owner Only) */}
          {isOwner && (
            <div style={{
              position: 'absolute', bottom: '20px', left: 0, right: 0,
              display: 'flex', justifyContent: 'center', zIndex: 20
            }}>
              <button 
                onClick={(e) => { e.stopPropagation(); setIsPaused(true); setShowViewers(true); }}
                style={{
                  background: 'transparent', border: 'none', color: '#FFFFFF',
                  fontSize: '13px', fontWeight: '500', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: '6px',
                  textShadow: '0 1px 4px rgba(0,0,0,0.8)', opacity: 0.8
                }}
              >
                👁 {liveViewers.length} viewers
                {storyReactions.length > 0 && <span style={{ marginLeft: '12px' }}>❤️ {storyReactions.length}</span>}
              </button>
            </div>
          )}

          {/* Floating Emojis */}
          {floatingEmojis.map(item => (
            <div key={item.id} className="floating-emoji">
              {item.emoji}
            </div>
          ))}

          {/* Reply Bar (Viewer Only) */}
          {!isOwner && (
            <div 
              style={{
                position: 'absolute', bottom: 0, left: 0, right: 0,
                padding: '12px 16px', zIndex: 20,
                background: 'linear-gradient(transparent, rgba(0,0,0,0.8))',
                display: 'flex', flexDirection: 'column', gap: '10px'
              }}
              onClick={e => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 8px' }}>
                {['❤️', '🔥', '😂', '😮', '😢'].map(emoji => (
                  <button
                    key={emoji}
                    onClick={() => handleReact(emoji)}
                    disabled={sendingReply}
                    className="btn-press"
                    style={{
                      background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '50%',
                      width: '40px', height: '40px', fontSize: '20px', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      backdropFilter: 'blur(10px)'
                    }}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <input
                  type="text"
                  placeholder="Reply to story..."
                  value={replyText}
                  onChange={e => setReplyText(e.target.value)}
                  onFocus={() => setIsPaused(true)}
                  onBlur={() => setIsPaused(false)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSendReply(replyText);
                    }
                  }}
                  style={{
                    flex: 1, background: 'rgba(255,255,255,0.2)', border: '1px solid rgba(255,255,255,0.3)',
                    borderRadius: '20px', padding: '10px 16px', color: '#FFF', fontSize: '14px', outline: 'none',
                    backdropFilter: 'blur(10px)'
                  }}
                />
                <button
                  onClick={() => handleSendReply(replyText)}
                  disabled={!replyText.trim() || sendingReply}
                  style={{
                    background: 'transparent', border: 'none', color: '#FFF', fontSize: '18px',
                    cursor: replyText.trim() ? 'pointer' : 'default', opacity: replyText.trim() ? 1 : 0.5
                  }}
                >
                  ↑
                </button>
              </div>
            </div>
          )}

          {/* Toast */}
          {showToast && (
            <div style={{
              position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
              background: 'rgba(0,0,0,0.7)', color: '#FFF', padding: '10px 20px', borderRadius: '20px',
              fontSize: '14px', fontWeight: '500', backdropFilter: 'blur(10px)', zIndex: 100
            }}>
              Sent
            </div>
          )}

          {/* Viewers Bottom Sheet */}
          {showViewers && (
            <div className="story-viewers-sheet">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 style={{ color: '#FFFFFF', margin: 0, fontSize: '15px', fontWeight: '600' }}>Viewers</h3>
                <button 
                  onClick={() => { setShowViewers(false); setIsPaused(false); }}
                  style={{ background: 'transparent', border: 'none', color: '#888888', cursor: 'pointer', fontSize: '18px' }}
                >
                  ✕
                </button>
              </div>
              {liveViewers.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {liveViewers.map(v => (
                    <div key={v.userId} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{
                        width: '36px', height: '36px', borderRadius: '50%', background: '#262626',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: '#FFF', fontSize: '13px', fontWeight: '600', flexShrink: 0
                      }}>
                        {initialLetter(v.userName)}
                      </div>
                      <span style={{ color: '#FFFFFF', fontSize: '14px' }}>{v.userName}</span>
                      {storyReactions.find(r => r.userId === v.userId) && (
                        <span style={{ marginLeft: 'auto', fontSize: '16px' }}>
                          {storyReactions.find(r => r.userId === v.userId).emoji}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ color: '#888888', textAlign: 'center', fontSize: '14px' }}>No views yet.</p>
              )}
            </div>
          )}

        </div>
      </div>
    </>
  );
}
