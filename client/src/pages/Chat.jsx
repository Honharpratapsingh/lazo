import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import MessageCard from '../components/MessageCard.jsx';
import TypingIndicator from '../components/TypingIndicator.jsx';
import AIPanel from '../components/AIPanel.jsx';
import { MessageListSkeleton } from '../components/SkeletonLoader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { useCall } from '../context/CallContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { destructMessage, getMessages, markAsRead, sendMessage, reactToMessage, uploadFile } from '../api/messages.js';
import { getUsers } from '../api/users.js';
import {
  decryptMessage,
  encryptMessage,
  generateHash,
  verifyIntegrity,
} from '../utils/encrypt.js';
import { useToast, ToastContainer } from '../utils/toastUtils.jsx';
import dashboardBg from '../assets/dashboard-bg.jpg';

export default function Chat() {
  const { userId } = useParams();
  const { user, accessToken, getErrorMessage } = useAuth();
  const { socket, isConnected, onlineUsers } = useSocket();
  const { startCall } = useCall();
  const { settings } = useSettings();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [selfDestruct, setSelfDestruct] = useState(false);
  const [destructAfter, setDestructAfter] = useState(3);
  const [isPeerTyping, setIsPeerTyping] = useState(false);
  const [peerName, setPeerName] = useState('Conversation');
  const [peerAvatar, setPeerAvatar] = useState(null);
  const [timeLeftByMessage, setTimeLeftByMessage] = useState({});
  const [showAIPanel, setShowAIPanel] = useState(false);
  
  // File upload state
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const bottomRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const isScrolledUpRef = useRef(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [unreadWhileScrolled, setUnreadWhileScrolled] = useState(0);
  const [isSendingPulse, setIsSendingPulse] = useState(false);
  const typingDebounceRef = useRef(null);
  const pendingDestructRef = useRef(new Set());
  const newMessageIdsRef = useRef(new Set());
  const currentUserId = user?.id ? String(user.id) : '';
  const isPeerOnline = onlineUsers.includes(String(userId));

  const { toasts, removeToast, showWarning } = useToast();

  // Fetch peer name and avatar from API
  useEffect(() => {
    if (!userId || !accessToken) return;
    let cancelled = false;
    getUsers(accessToken)
      .then((res) => {
        if (cancelled) return;
        const users = res.data?.data;
        if (Array.isArray(users)) {
          const peer = users.find((u) => String(u.id) === String(userId));
          if (peer) {
            setPeerName(peer.name);
            setPeerAvatar(peer.avatar || null);
          }
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [userId, accessToken]);

  const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    setUnreadWhileScrolled(0);
  }, []);

  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    isScrolledUpRef.current = scrollHeight - scrollTop - clientHeight > 200;
    setShowScrollBtn(isScrolledUpRef.current);
    if (!isScrolledUpRef.current) {
      setUnreadWhileScrolled(0);
    }
  };

  const removeMessageLocal = useCallback((messageId) => {
    const id = String(messageId);
    setMessages((prev) => prev.filter((m) => String(m.id) !== id));
    setTimeLeftByMessage((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  useEffect(() => {
    if (!userId || !accessToken) return;

    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await getMessages(userId, accessToken, 1, 100);
        if (cancelled) return;
        const list = res.data?.data?.messages;
        setMessages(Array.isArray(list) ? list : []);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [userId, accessToken, getErrorMessage]);

  useEffect(() => {
    if (!loading && !isScrolledUpRef.current) scrollToBottom();
  }, [messages, loading, scrollToBottom]);

  useEffect(() => {
    if (!socket || !userId || !user?.id) return;

    const secret = import.meta.env.VITE_ENCRYPTION_SECRET || '';

    const addIncomingMessage = async (message) => {
      const senderId = String(message.senderId ?? '');
      const receiverId = String(message.receiverId ?? '');
      const isConversationMessage =
        (senderId === String(userId) && receiverId === currentUserId) ||
        (senderId === currentUserId && receiverId === String(userId));

      if (!isConversationMessage) return;

      const decryptedText = message.message ? await decryptMessage(
        message.message,
        message.iv,
        secret,
        receiverId
      ) : '';
      
      const verified = message.message ? await verifyIntegrity(decryptedText, message.hash) : true;

      // Deduplication guard: skip if message with same _id already exists
      const msgId = String(message._id || message.id || '');
      setMessages((prev) => {
        if (msgId && prev.some((m) => String(m._id || m.id) === msgId)) {
          return prev;
        }
        newMessageIdsRef.current.add(msgId);
        if (isScrolledUpRef.current) {
          setUnreadWhileScrolled(c => c + 1);
        }
        return [...prev, { ...message, id: msgId, decryptedText, verified }];
      });
    };

    const onReceiveMessage = (message) => {
      addIncomingMessage(message);
    };

    const onMessageSent = (message) => {
      addIncomingMessage(message);
    };

    const onUserTyping = ({ senderId }) => {
      if (String(senderId) === String(userId)) {
        setIsPeerTyping(true);
      }
    };

    const onUserStopTyping = ({ senderId }) => {
      if (String(senderId) === String(userId)) {
        setIsPeerTyping(false);
      }
    };

    const onMessageRead = ({ messageId, readAt }) => {
      setMessages((prev) =>
        prev.map((msg) =>
          String(msg.id) === String(messageId)
            ? { ...msg, isRead: true, readAt: readAt || new Date().toISOString() }
            : msg
        )
      );
    };

    const onMessageDestroyed = ({ messageId }) => {
      if (!messageId) return;
      removeMessageLocal(messageId);
      showWarning('A message was destroyed');
    };

    const onReactionUpdated = ({ messageId, reactions }) => {
      setMessages((prev) =>
        prev.map((msg) =>
          String(msg.id) === String(messageId)
            ? { ...msg, reactions }
            : msg
        )
      );
    };

    socket.on('receiveMessage', onReceiveMessage);
    socket.on('messageSent', onMessageSent);
    socket.on('userTyping', onUserTyping);
    socket.on('userStopTyping', onUserStopTyping);
    socket.on('messageRead', onMessageRead);
    socket.on('messageDestroyed', onMessageDestroyed);
    socket.on('reactionUpdated', onReactionUpdated);

    return () => {
      socket.off('receiveMessage', onReceiveMessage);
      socket.off('messageSent', onMessageSent);
      socket.off('userTyping', onUserTyping);
      socket.off('userStopTyping', onUserStopTyping);
      socket.off('messageRead', onMessageRead);
      socket.off('messageDestroyed', onMessageDestroyed);
      socket.off('reactionUpdated', onReactionUpdated);
      setIsPeerTyping(false);
    };
  }, [socket, userId, user?.id, removeMessageLocal, showWarning]);

  useEffect(() => {
    if (!socket || !userId) return;

    if (!draft.trim()) {
      socket.emit('stopTyping', { receiverId: userId });
      if (typingDebounceRef.current) {
        clearTimeout(typingDebounceRef.current);
        typingDebounceRef.current = null;
      }
      return;
    }

    if (typingDebounceRef.current) clearTimeout(typingDebounceRef.current);
    typingDebounceRef.current = setTimeout(() => {
      socket.emit('typing', { receiverId: userId });
    }, 500);

    return () => {
      if (typingDebounceRef.current) {
        clearTimeout(typingDebounceRef.current);
        typingDebounceRef.current = null;
      }
    };
  }, [draft, socket, userId]);

  useEffect(() => {
    if (!accessToken) return;

    messages.forEach((msg) => {
      const id = String(msg.id ?? '');
      if (!id || !msg.selfDestruct) return;

      const isReceived = String(msg.senderId) !== currentUserId;
      if (isReceived && !msg.readAt && !pendingDestructRef.current.has(`read:${id}`)) {
        pendingDestructRef.current.add(`read:${id}`);
        const readAt = new Date().toISOString();
        setMessages((prev) =>
          prev.map((m) => (String(m.id) === id ? { ...m, isRead: true, readAt } : m))
        );
        if (socket && isConnected) {
          socket.emit('markRead', { messageId: id, senderId: String(msg.senderId) });
        } else {
          markAsRead(id, accessToken).catch(() => {});
        }
      }
    });
  }, [messages, accessToken, currentUserId, socket, isConnected]);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();

      setMessages((prevMessages) => {
        prevMessages.forEach((msg) => {
          if (!msg.selfDestruct || !msg.readAt || !msg.destructAfter) return;
          const id = String(msg.id ?? '');
          if (!id) return;

          const deadline = new Date(msg.readAt).getTime() + Number(msg.destructAfter) * 1000;
          const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));

          setTimeLeftByMessage((prev) => {
            if (prev[id] === remaining) return prev;
            return { ...prev, [id]: remaining };
          });

          if (remaining <= 0 && !pendingDestructRef.current.has(`destroy:${id}`)) {
            pendingDestructRef.current.add(`destroy:${id}`);
            removeMessageLocal(id);
            destructMessage(id, accessToken).catch(() => {});
          }
        });

        return prevMessages;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [accessToken, removeMessageLocal]);

  const handleManualDestruct = useCallback(
    (messageId) => {
      if (!accessToken || !messageId) return;
      const id = String(messageId);
      removeMessageLocal(id);
      destructMessage(id, accessToken).catch(() => {});
    },
    [accessToken, removeMessageLocal]
  );

  const handleAIResult = useCallback((result) => {
    setDraft(result);
  }, []);

  const handleReact = useCallback(async (messageId, emoji) => {
    if (!accessToken) return;
    try {
      await reactToMessage(messageId, emoji, accessToken);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, [accessToken, getErrorMessage]);

  // --- File selection: stage the file for preview, do NOT upload yet ---
  function formatBytes(bytes) {
    if (!bytes) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  const clearSelectedFile = useCallback(() => {
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setSelectedFile(null);
    setFilePreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [filePreviewUrl]);

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset the input so the same file can be re-selected
    e.target.value = '';

    if (file.size > 10 * 1024 * 1024) {
      setError('File must be smaller than 10MB');
      return;
    }

    // Stage the file (create a preview URL for images)
    setSelectedFile(file);
    setError('');

    if (file.type.startsWith('image/')) {
      setFilePreviewUrl(URL.createObjectURL(file));
    } else {
      setFilePreviewUrl(null);
    }
  };

  // Cleanup object URL on unmount
  useEffect(() => {
    return () => {
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    };
  }, [filePreviewUrl]);

  async function handleSend(e) {
    if (e) e.preventDefault();
    const text = draft.trim();
    if (sending || (!text && !selectedFile)) return;

    if (!isUploading) {
      setIsSendingPulse(true);
      setTimeout(() => setIsSendingPulse(false), 300);
    }
    if (!userId || !accessToken || sending || isUploading) return;

    setError('');

    let fileData = null;

    // Step 1 — Upload file first if one is staged
    if (selectedFile) {
      setIsUploading(true);
      setUploadProgress(0);
      try {
        const formData = new FormData();
        formData.append('file', selectedFile);

        const uploadRes = await uploadFile(formData, accessToken, (progressEvent) => {
          const p = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1));
          setUploadProgress(p);
        });

        fileData = uploadRes.data?.data;
        if (!fileData) {
          setError('Upload succeeded but returned no file data');
          setIsUploading(false);
          setUploadProgress(0);
          return;
        }
      } catch (err) {
        setError(getErrorMessage(err));
        setIsUploading(false);
        setUploadProgress(0);
        return;
      }
      setIsUploading(false);
      setUploadProgress(0);
    }

    // Step 2 — Send the message (with optional file metadata)
    setSending(true);
    try {
      const secret = import.meta.env.VITE_ENCRYPTION_SECRET || '';
      const { ciphertext, iv } = await encryptMessage(text || '', secret, userId);
      const hash = await generateHash(text || '');

      const payload = {
        receiverId: userId,
        message: ciphertext,
        iv,
        hash,
        selfDestruct,
        destructAfter: selfDestruct ? destructAfter : null,
      };

      if (fileData) {
        payload.isFile = true;
        payload.fileUrl = fileData.fileUrl;
        payload.fileName = fileData.fileName;
        payload.fileType = fileData.fileType;
        payload.fileSize = fileData.fileSize;
      }

      if (socket && isConnected) {
        socket.emit('sendMessage', payload);
        socket.emit('stopTyping', { receiverId: userId });
        setDraft('');
        clearSelectedFile();
      } else {
        const res = await sendMessage(userId, text || ' ', accessToken, payload);
        const created = res.data?.data;
        if (created) {
          setMessages((prev) => [
            ...prev,
            {
              ...created,
              decryptedText: text,
              verified: true,
            },
          ]);
          setDraft('');
          clearSelectedFile();
        }
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  }

  const hasContent = draft.trim() || selectedFile;

  return (
    <div className="lazo-chat-page page-enter" style={{ position: 'relative', backgroundImage: `url(${dashboardBg})`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed', backgroundRepeat: 'no-repeat' }}>
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(10, 10, 10, 0.88)', zIndex: 0, pointerEvents: 'none' }} />
      <header className="lazo-chat-header" style={{ position: 'relative', zIndex: 2, background: 'rgba(10, 10, 10, 0.92)', backdropFilter: 'blur(10px)' }}>
        <Link to="/dashboard" className="lazo-chat-back" aria-label="Back to dashboard">
          ←
        </Link>
        <div className={`lazo-chat-avatar ${loading ? 'avatar-shimmer' : ''}`}>
          {!loading && peerAvatar ? (
            <img src={peerAvatar.startsWith('http') ? peerAvatar : `${backendUrl}${peerAvatar}`} alt="" className="lazo-chat-avatar-img" />
          ) : (
            !loading ? peerName.charAt(0).toUpperCase() : ''
          )}
        </div>
        <div className="lazo-chat-peer-info">
          <div className="lazo-chat-peer-name">{peerName}</div>
          <div className={`lazo-chat-status ${isPeerOnline ? 'online' : 'offline'}`}>
            <span className={`lazo-chat-status-dot ${isPeerOnline ? 'online-dot' : ''}`} />
            {isPeerOnline ? 'Online' : 'Offline'}
          </div>
        </div>
        <div className="lazo-chat-header-actions">
          <button
            type="button"
            className="chat-call-btn"
            onClick={() => startCall(userId, 'voice', peerName, peerAvatar)}
            aria-label="Voice call"
            title="Voice call"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2z"></path>
            </svg>
          </button>
          <button
            type="button"
            className="chat-call-btn"
            onClick={() => startCall(userId, 'video', peerName, peerAvatar)}
            aria-label="Video call"
            title="Video call"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="23 7 16 12 23 17 23 7"></polygon>
              <rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect>
            </svg>
          </button>
        </div>
      </header>

      {error && (
        <div className="lazo-chat-error" role="alert">{error}</div>
      )}

      <div className="lazo-chat-messages" style={{ position: 'relative', zIndex: 1, overflowY: 'auto' }} ref={scrollContainerRef} onScroll={handleScroll}>
        {loading ? (
          <div style={{ padding: '24px' }}>
            <MessageListSkeleton count={6} />
          </div>
        ) : messages.length === 0 ? (
          <div className="lazo-chat-empty">No messages yet. Send the first message below.</div>
        ) : (
          messages.map((m) => {
            const sid = String(m.senderId ?? '');
            const isSent = sid === currentUserId;
            const senderName = isSent ? (user?.name || 'You') : peerName;
            return (
              <MessageCard
                key={m.id || m._id || `${sid}-${m.createdAt}`}
                message={{ ...m, message: m.decryptedText ?? m.message }}
                currentUserId={currentUserId}
                senderName={senderName}
                senderAvatar={isSent ? user?.avatar : (m.senderAvatar || peerAvatar)}
                verified={m.verified}
                onDestruct={handleManualDestruct}
                onReact={handleReact}
                timeLeft={timeLeftByMessage[String(m.id)]}
                isNew={newMessageIdsRef.current.has(String(m.id || m._id))}
              />
            );
          })
        )}
        {isPeerTyping ? <TypingIndicator senderName={peerName} /> : null}
        <div ref={bottomRef} />
      </div>

      {showScrollBtn && (
        <button
          onClick={scrollToBottom}
          style={{
            position: 'absolute',
            bottom: '80px',
            right: '24px',
            width: '40px',
            height: '40px',
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.12)',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255,255,255,0.15)',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            zIndex: 10,
            animation: 'scrollBtnEnter 200ms ease forwards',
            boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
          }}
          aria-label="Scroll to bottom"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="6 9 12 15 18 9"></polyline>
          </svg>
          {unreadWhileScrolled > 0 && (
            <span className="badge-enter" style={{
              position: 'absolute',
              top: '-4px',
              right: '-4px',
              background: '#ef4444',
              color: '#fff',
              fontSize: '10px',
              fontWeight: 'bold',
              padding: '2px 6px',
              borderRadius: '10px'
            }}>
              {unreadWhileScrolled}
            </span>
          )}
        </button>
      )}

      <ToastContainer toasts={toasts} removeToast={removeToast} />

      {showAIPanel && (
        <AIPanel
          message={draft}
          onUseResult={handleAIResult}
          onClose={() => setShowAIPanel(false)}
          accessToken={accessToken}
        />
      )}

      <footer className="lazo-chat-composer" style={{ position: 'relative', zIndex: 2, background: 'rgba(10, 10, 10, 0.92)', backdropFilter: 'blur(10px)' }}>
        {/* Upload progress bar */}
        {isUploading && (
          <div className="lazo-upload-progress-wrap">
            <div className="lazo-upload-progress-bar" style={{ width: `${uploadProgress}%` }} />
          </div>
        )}

        {/* Staged file preview strip */}
        {selectedFile && !isUploading && (
          <div className="lazo-file-preview-strip">
            {filePreviewUrl ? (
              <img src={filePreviewUrl} alt={selectedFile.name} className="lazo-file-preview-thumb" />
            ) : (
              <div className="lazo-file-preview-pill">
                <span className="lazo-file-preview-icon">📄</span>
                <span className="lazo-file-preview-name" title={selectedFile.name}>{selectedFile.name}</span>
                <span className="lazo-file-preview-size">{formatBytes(selectedFile.size)}</span>
              </div>
            )}
            <button
              type="button"
              className="lazo-file-preview-remove"
              onClick={clearSelectedFile}
              aria-label="Remove selected file"
            >
              ×
            </button>
          </div>
        )}

        <form onSubmit={handleSend} className="lazo-composer-row">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            style={{ display: 'none' }}
            accept="image/jpeg,image/png,image/gif,image/webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/zip,application/x-zip-compressed"
          />
          <button
            type="button"
            className="lazo-attach-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={sending || loading || !accessToken || isUploading}
            aria-label="Upload file"
          >
            📎
          </button>

          <input
            className="lazo-chat-input"
            type="text"
            placeholder="Write a message…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && settings.enterToSend) {
                e.preventDefault();
                handleSend(e);
              }
            }}
            disabled={sending || loading || !accessToken || isUploading}
            maxLength={2000}
          />

          <button
            type="button"
            className="lazo-ai-pill btn-press"
            onClick={() => {
              if (!draft.trim()) {
                showWarning('Please type a message first to use the AI Assistant.');
                return;
              }
              setShowAIPanel(true);
            }}
            disabled={isUploading}
          >
            ✦ AI
          </button>

          <button
            type="button"
            className={`lazo-destruct-pill btn-press ${selfDestruct ? 'is-active' : ''}`}
            onClick={() => setSelfDestruct((prev) => !prev)}
            disabled={isUploading}
          >
            🔥
          </button>

          {selfDestruct && (
            <select
              className="lazo-destruct-select"
              value={destructAfter}
              onChange={(e) => setDestructAfter(Number(e.target.value))}
            >
              <option value={3}>3s</option>
              <option value={5}>5s</option>
              <option value={10}>10s</option>
              <option value={30}>30s</option>
            </select>
          )}

          <button
            type="submit"
            className={`lazo-send-btn btn-press ${hasContent ? 'lazo-send-btn--active' : 'lazo-send-btn--idle'} ${isSendingPulse ? 'send-pulse' : ''}`}
            disabled={sending || !hasContent || isUploading}
          >
            {sending ? '…' : hasContent ? '↑' : '🎤'}
          </button>
        </form>
      </footer>
    </div>
  );
}
