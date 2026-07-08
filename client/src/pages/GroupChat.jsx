import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import MessageCard from '../components/MessageCard.jsx';
import TypingIndicator from '../components/TypingIndicator.jsx';
import AIPanel from '../components/AIPanel.jsx';
import { MessageListSkeleton } from '../components/SkeletonLoader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { destructMessage, getGroupMessages, markAsRead, sendMessage, reactToMessage, uploadFile } from '../api/messages.js';
import { getGroups, addMember, removeMember, deleteGroup } from '../api/groups.js';
import { getUsers } from '../api/users.js';
import { useToast, ToastContainer } from '../utils/toastUtils.jsx';
import groupBg from '../assets/group-bg.jpg';

export default function GroupChat() {
  const { groupId } = useParams();
  const { user, accessToken, getErrorMessage } = useAuth();
  const { socket, isConnected } = useSocket();
  const { settings } = useSettings();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [selfDestruct, setSelfDestruct] = useState(false);
  const [destructAfter, setDestructAfter] = useState(3);
  const [isPeerTyping, setIsPeerTyping] = useState(false);
  const [groupDetails, setGroupDetails] = useState({ name: 'Group Chat', members: [] });
  const [memberAvatars, setMemberAvatars] = useState({});
  const [timeLeftByMessage, setTimeLeftByMessage] = useState({});
  const [showAIPanel, setShowAIPanel] = useState(false);
  
  const [showSettings, setShowSettings] = useState(false);
  const [allUsers, setAllUsers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  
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

  const { toasts, removeToast, showWarning } = useToast();

  useEffect(() => {
    if (!groupId || !accessToken) return;
    let cancelled = false;
    getGroups(accessToken)
      .then((res) => {
        if (cancelled) return;
        const groups = res.data?.data;
        if (Array.isArray(groups)) {
          const group = groups.find((g) => String(g._id) === String(groupId));
          if (group) setGroupDetails(group);
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [groupId, accessToken]);

  // Build member avatar map from users list
  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    getUsers(accessToken)
      .then((res) => {
        if (cancelled) return;
        const users = res.data?.data;
        if (Array.isArray(users)) {
          const avatarMap = {};
          users.forEach((u) => {
            avatarMap[String(u.id)] = u.avatar || null;
          });
          setMemberAvatars(avatarMap);
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [accessToken]);

  useEffect(() => {
    if (showSettings && accessToken) {
      getUsers(accessToken).then(res => {
        setAllUsers(Array.isArray(res.data?.data) ? res.data.data : []);
      }).catch(() => {});
    }
  }, [showSettings, accessToken]);

  const handleAddMember = async (userId) => {
    try {
      const res = await addMember(accessToken, groupId, userId);
      setGroupDetails(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleRemoveMember = async (userId) => {
    try {
      const res = await removeMember(accessToken, groupId, userId);
      if (res.data.data) {
        setGroupDetails(res.data.data);
      } else {
        // group deleted if last member left
        window.location.href = '/dashboard';
      }
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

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
    if (!groupId || !accessToken) return;

    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await getGroupMessages(groupId, accessToken, 1, 100);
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
  }, [groupId, accessToken, getErrorMessage]);

  useEffect(() => {
    if (!loading && !isScrolledUpRef.current) scrollToBottom();
  }, [messages, loading, scrollToBottom]);

  useEffect(() => {
    if (!socket || !groupId || !user?.id) return;

    const addIncomingMessage = (message) => {
      const msgGroupId = String(message.groupId ?? '');
      if (msgGroupId !== String(groupId)) return;

      const msgId = String(message._id || message.id || '');
      setMessages((prev) => {
        if (msgId && prev.some((m) => String(m._id || m.id) === msgId)) {
          return prev;
        }
        newMessageIdsRef.current.add(msgId);
        if (isScrolledUpRef.current) {
          setUnreadWhileScrolled(c => c + 1);
        }
        return [...prev, { ...message, id: msgId, decryptedText: message.message, verified: true }];
      });
    };

    const onReceiveMessage = (message) => addIncomingMessage(message);
    const onMessageSent = (message) => addIncomingMessage(message);

    const onUserTyping = ({ senderId, groupId: typingGroupId }) => {
      if (String(typingGroupId) === String(groupId) && String(senderId) !== currentUserId) {
        setIsPeerTyping(true);
      }
    };

    const onUserStopTyping = ({ senderId, groupId: typingGroupId }) => {
      if (String(typingGroupId) === String(groupId) && String(senderId) !== currentUserId) {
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
  }, [socket, groupId, user?.id, removeMessageLocal, showWarning, currentUserId]);

  useEffect(() => {
    if (!socket || !groupId) return;

    if (!draft.trim()) {
      socket.emit('stopTyping', { groupId });
      if (typingDebounceRef.current) {
        clearTimeout(typingDebounceRef.current);
        typingDebounceRef.current = null;
      }
      return;
    }

    if (typingDebounceRef.current) clearTimeout(typingDebounceRef.current);
    typingDebounceRef.current = setTimeout(() => {
      socket.emit('typing', { groupId });
    }, 500);

    return () => {
      if (typingDebounceRef.current) {
        clearTimeout(typingDebounceRef.current);
        typingDebounceRef.current = null;
      }
    };
  }, [draft, socket, groupId]);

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

    e.target.value = '';

    if (file.size > 10 * 1024 * 1024) {
      setError('File must be smaller than 10MB');
      return;
    }

    setSelectedFile(file);
    setError('');

    if (file.type.startsWith('image/')) {
      setFilePreviewUrl(URL.createObjectURL(file));
    } else {
      setFilePreviewUrl(null);
    }
  };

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

    if (!groupId || !accessToken || sending || isUploading) return;

    setError('');

    let fileData = null;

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

    setSending(true);
    try {
      const payload = {
        groupId,
        message: text,
        iv: '',
        hash: '',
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
        socket.emit('stopTyping', { groupId });
        setDraft('');
        clearSelectedFile();
      } else {
        const res = await sendMessage(null, text || ' ', accessToken, payload);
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

  const myRole = groupDetails.members.find(x => String(x.userId) === currentUserId)?.role;
  const isAdmin = myRole === 'admin';
  const onlineCount = 0; // placeholder — real online tracking can be added later

  return (
    <div className="lazo-chat-page page-enter" style={{ position: 'relative', backgroundImage: `url(${groupBg})`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed', backgroundRepeat: 'no-repeat' }}>
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(10, 10, 10, 0.82)', zIndex: 0, pointerEvents: 'none' }} />
      <header className="lazo-chat-header" style={{ position: 'relative', zIndex: 2, background: 'rgba(10, 10, 10, 0.92)', backdropFilter: 'blur(10px)' }}>
        <Link to="/dashboard" className="lazo-chat-back" aria-label="Back to dashboard">
          ←
        </Link>
        <div className={`lazo-chat-avatar ${loading ? 'avatar-shimmer' : ''}`} style={{ fontSize: '18px' }}>
          {!loading ? (groupDetails.avatar || '💬') : ''}
        </div>
        <div className="lazo-chat-peer-info lazo-chat-peer-clickable" onClick={() => setShowSettings(true)}>
          <div className="lazo-chat-peer-name">{groupDetails.name}</div>
          <div className="lazo-chat-member-count">
            {groupDetails.members.length} members
          </div>
        </div>
        <button className="lazo-settings-icon" aria-label="Settings" onClick={() => setShowSettings(true)}>
          ⚙️
        </button>
      </header>

      {/* ── Settings panel ── */}
      {showSettings && (
        <>
          <div className="lazo-settings-overlay" onClick={() => setShowSettings(false)} />
          <div className="lazo-settings-panel" style={{ background: 'rgba(20, 20, 20, 0.95)', backdropFilter: 'blur(20px)' }}>
            <div className="lazo-settings-header">
              <h2 className="lazo-settings-title">Members</h2>
              <button className="lazo-settings-close" onClick={() => setShowSettings(false)}>×</button>
            </div>

            <div className="lazo-settings-section">
              <div className="lazo-settings-section-title">
                {groupDetails.members.length} members
              </div>
              {groupDetails.members.map(m => {
                const memberIsAdmin = m.role === 'admin';
                const isMe = String(m.userId) === currentUserId;
                return (
                  <div key={m.userId} className="lazo-member-item">
                    <div className="lazo-member-avatar">
                      {m.userName ? m.userName.charAt(0).toUpperCase() : '?'}
                    </div>
                    <div className="lazo-member-info">
                      <div className="lazo-member-name">
                        {m.userName}{isMe && ' (You)'}
                      </div>
                    </div>
                    <span className="lazo-member-role">
                      {memberIsAdmin ? 'Admin' : 'Member'}
                    </span>
                    {isAdmin && !memberIsAdmin && (
                      <button className="lazo-member-remove" onClick={() => handleRemoveMember(m.userId)}>
                        Remove
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {isAdmin && (
              <div className="lazo-settings-section">
                <div className="lazo-settings-section-title">Add Members</div>
                <input
                  type="search"
                  className="lazo-add-member-input"
                  placeholder="Search users to add..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
                {allUsers
                  .filter(u =>
                    !groupDetails.members.find(m => String(m.userId) === String(u.id)) &&
                    (u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                     u.email.toLowerCase().includes(searchQuery.toLowerCase()))
                  )
                  .map(u => (
                    <div key={u.id} className="lazo-add-user-item">
                      <div className="lazo-member-avatar">
                        {u.name ? u.name.charAt(0).toUpperCase() : '?'}
                      </div>
                      <div className="lazo-add-user-info">
                        <div className="lazo-add-user-name">{u.name}</div>
                        <div className="lazo-add-user-email">{u.email}</div>
                      </div>
                      <button className="lazo-add-user-btn" onClick={() => handleAddMember(u.id)}>
                        + Add
                      </button>
                    </div>
                  ))}
              </div>
            )}

            {isAdmin && (
              <div className="lazo-settings-section" style={{ marginTop: 'auto', borderTop: '1px solid #2A2A2A', paddingTop: '20px' }}>
                <button
                  className="lazo-delete-group-btn"
                  onClick={async () => {
                    if (!window.confirm('Are you sure you want to delete this group?')) return;
                    try {
                      await deleteGroup(accessToken, groupId);
                      window.location.href = '/dashboard';
                    } catch (err) {
                      setError(getErrorMessage(err));
                    }
                  }}
                >
                  Delete Group
                </button>
              </div>
            )}
          </div>
        </>
      )}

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
            const member = groupDetails.members.find(mem => String(mem.userId) === sid);
            const senderName = isSent ? (user?.name || 'You') : (member?.userName || 'Member');
            
            return (
              <MessageCard
                key={m.id || m._id || `${sid}-${m.createdAt}`}
                message={{ ...m, message: m.decryptedText ?? m.message }}
                currentUserId={currentUserId}
                senderName={senderName}
                senderAvatar={isSent ? user?.avatar : (m.senderAvatar || memberAvatars[sid] || null)}
                verified={m.verified}
                onDestruct={handleManualDestruct}
                onReact={handleReact}
                timeLeft={timeLeftByMessage[String(m.id)]}
                isNew={newMessageIdsRef.current.has(String(m.id || m._id))}
              />
            );
          })
        )}
        {isPeerTyping ? <TypingIndicator senderName="Someone" /> : null}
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

      <footer className="lazo-chat-composer" style={{ position: 'relative', zIndex: 2, background: 'rgba(10, 10, 10, 0.92)', backdropFilter: 'blur(10px)' }}>
        {isUploading && (
          <div className="lazo-upload-progress-wrap">
            <div className="lazo-upload-progress-bar" style={{ width: `${uploadProgress}%` }} />
          </div>
        )}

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
      
      {showAIPanel && (
        <AIPanel
          message={draft}
          onUseResult={handleAIResult}
          onClose={() => setShowAIPanel(false)}
          accessToken={accessToken}
        />
      )}
    </div>
  );
}
