import { formatMessageTime } from '../utils/formatTime.js';
import { useMemo, useState } from 'react';

const EMOJI_OPTIONS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

function initialFromName(name) {
  if (!name || typeof name !== 'string') return '?';
  return name.charAt(0).toUpperCase();
}

function formatBytes(bytes) {
  if (!bytes) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * @param {{
 *   message: Record<string, unknown>,
 *   currentUserId: string,
 *   senderName: string,
 *   verified?: boolean,
 *   onDestruct?: (messageId: string) => void,
 *   onReact?: (messageId: string, emoji: string) => void,
 *   timeLeft?: number
 * }} props
 */
export default function MessageCard({
  message,
  currentUserId,
  senderName,
  senderAvatar,
  verified,
  onDestruct,
  onReact,
  timeLeft,
  isNew,
}) {
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [imgErr, setImgErr] = useState(false);

  const senderId = String(message.senderId ?? '');
  const isSent = senderId === String(currentUserId);
  const displayName = senderName || 'Unknown';
  const text = message.message ?? '';
  const createdAt = message.createdAt;
  const isSelfDestruct = Boolean(message.selfDestruct);
  const hasCountdown = Number.isFinite(timeLeft) && timeLeft >= 0;
  const progressPercent = hasCountdown
    ? Math.max(0, Math.min(100, (Number(timeLeft) / Number(message.destructAfter || 1)) * 100))
    : 100;
  
  const reactions = Array.isArray(message.reactions) ? message.reactions : [];
  const isFile = message.isFile;
  const isImage = isFile && message.fileType?.startsWith('image/');
  const rawFileUrl = message.fileUrl || '';

  let pathPart = '';
  if (rawFileUrl) {
    let cleanUrl = rawFileUrl;
    if (rawFileUrl.startsWith('http://') || rawFileUrl.startsWith('https://')) {
      try {
        const parsed = new URL(rawFileUrl);
        cleanUrl = parsed.pathname;
      } catch (e) {
        cleanUrl = rawFileUrl;
      }
    }

    if (cleanUrl.startsWith('/api/uploads/')) {
      pathPart = cleanUrl.replace('/api/uploads/', '/uploads/');
    } else if (cleanUrl.startsWith('/uploads/')) {
      pathPart = cleanUrl;
    } else if (!cleanUrl.includes('/')) {
      pathPart = '/uploads/' + cleanUrl;
    } else {
      pathPart = cleanUrl;
    }
  }

  const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
  const resolvedUrl = pathPart ? `${backendUrl}${pathPart}` : '';

  // Group reactions by emoji
  const groupedReactions = useMemo(() => {
    const groups = {};
    reactions.forEach((r) => {
      if (!groups[r.emoji]) {
        groups[r.emoji] = { count: 0, hasReacted: false };
      }
      groups[r.emoji].count += 1;
      if (String(r.userId) === String(currentUserId)) {
        groups[r.emoji].hasReacted = true;
      }
    });
    return groups;
  }, [reactions, currentUserId]);

  return (
    <div className={`lazo-msg-row ${isSent ? 'lazo-msg-row--sent' : 'lazo-msg-row--received'} ${isNew ? (isSent ? 'bubble-sent' : 'bubble-received') : ''}`}>
      {/* Avatar column for received messages */}
      {!isSent && (
        <div className="lazo-msg-avatar-col">
          {senderAvatar ? (
            <img
              src={senderAvatar.startsWith('http') ? senderAvatar : `${backendUrl}${senderAvatar}`}
              alt=""
              className={`lazo-msg-avatar lazo-msg-avatar-photo ${!senderName || senderName === 'Unknown' ? 'avatar-shimmer' : ''}`}
            />
          ) : (
            <div className={`lazo-msg-avatar ${!senderName || senderName === 'Unknown' ? 'avatar-shimmer' : ''}`}>
              {initialFromName(displayName)}
            </div>
          )}
        </div>
      )}

      <div className="lazo-msg-content">
        {/* Sender name for received */}
        {!isSent && (
          <div className="lazo-msg-sender-name">{displayName}</div>
        )}

        {/* Bubble */}
        <div 
          className={`lazo-bubble ${isSent ? 'lazo-bubble--sent' : 'lazo-bubble--received'}`}
          style={(!text && isFile && isImage) ? { background: 'transparent', border: 'none', padding: 0, backdropFilter: 'none' } : {}}
        >
          {/* Story Reply Context */}
          {message.replyToStoryId && message.replyToStoryMedia && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: '8px', 
              padding: '6px', marginBottom: text ? '8px' : 0, 
              background: 'rgba(0,0,0,0.2)', borderRadius: '8px',
              borderLeft: '3px solid #00F0FF'
            }}>
              <img 
                src={message.replyToStoryMedia.startsWith('http') ? message.replyToStoryMedia : `${backendUrl}${message.replyToStoryMedia.replace('/api/', '/')}`} 
                alt="Story reply"
                style={{ width: '40px', height: '60px', objectFit: 'cover', borderRadius: '4px' }}
              />
              <div style={{ fontSize: '11px', color: '#AAA', fontStyle: 'italic' }}>Replying to story</div>
            </div>
          )}

          {text && <div>{text}</div>}

          {/* Image attachment */}
          {isFile && isImage && (
            imgErr ? (
              <div style={{ padding: '8px 0', fontSize: '13px', opacity: 0.6 }}>
                ⚠️ Failed to load image
              </div>
            ) : (
              <img 
                src={resolvedUrl} 
                alt={message.fileName || 'Attachment'} 
                className="lazo-bubble-image" 
                onClick={() => setIsLightboxOpen(true)}
                onError={() => setImgErr(true)}
              />
            )
          )}

          {/* Non-image file attachment */}
          {isFile && !isImage && (
            <div className="lazo-bubble-file">
              <div className="lazo-bubble-file-info">
                <div className="lazo-bubble-file-name" title={message.fileName}>{message.fileName}</div>
                <div className="lazo-bubble-file-size">{formatBytes(message.fileSize)}</div>
              </div>
              <a 
                href={resolvedUrl} 
                download={message.fileName} 
                className="lazo-bubble-file-download" 
                target="_blank" 
                rel="noreferrer"
                title="Download file"
              >
                ↓
              </a>
            </div>
          )}
        </div>

        {/* Meta row: timestamp, verified, read receipt, destruct */}
        <div className="lazo-msg-meta">
          <time className="lazo-msg-time" dateTime={createdAt ? String(createdAt) : undefined}>
            {formatMessageTime(createdAt)}
          </time>
          {verified !== undefined && (
            <span className="lazo-msg-verified" title={verified ? 'Integrity verified' : 'Integrity tampered'}>
              {verified ? '✓' : '⚠'}
            </span>
          )}
          {isSent && (
            <span className="lazo-msg-read">
              {message.isRead ? '✓✓' : '✓'}
            </span>
          )}
          {isSelfDestruct && hasCountdown && (
            <span className="lazo-msg-destruct">
              🔥 {timeLeft}s
              <span className="lazo-destruct-bar">
                <span className="lazo-destruct-bar-fill" style={{ width: `${progressPercent}%` }} />
              </span>
            </span>
          )}
          {isSelfDestruct && !hasCountdown && (
            <button
              type="button"
              onClick={() => onDestruct?.(String(message.id))}
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '11px', color: '#888888', padding: 0 }}
            >
              🔥
            </button>
          )}
        </div>

        {/* Reactions */}
        {Object.keys(groupedReactions).length > 0 && (
          <div className="lazo-reactions-row">
            {Object.entries(groupedReactions).map(([emoji, data]) => (
              <button
                key={emoji}
                className={`lazo-reaction-pill ${data.hasReacted ? 'has-reacted' : ''}`}
                onClick={() => onReact?.(String(message.id), emoji)}
                title={data.hasReacted ? 'Click to remove' : 'Click to react'}
              >
                <span>{emoji}</span>
                <span>{data.count}</span>
              </button>
            ))}
          </div>
        )}

        {/* Emoji picker (shows on hover) */}
        <div className="lazo-emoji-picker">
          {EMOJI_OPTIONS.map(emoji => (
            <button 
              key={emoji}
              className="lazo-emoji-btn btn-press"
              onClick={() => onReact?.(String(message.id), emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      {/* Lightbox */}
      {isLightboxOpen && (
        <div className="lazo-lightbox" onClick={() => setIsLightboxOpen(false)}>
          <button className="lazo-lightbox-close" onClick={() => setIsLightboxOpen(false)}>×</button>
          {imgErr ? (
            <div style={{ color: '#fff', fontSize: '1.2rem', textAlign: 'center' }}>⚠️ Failed to load image</div>
          ) : (
            <img 
              src={resolvedUrl} 
              alt="Fullscreen" 
              onClick={(e) => e.stopPropagation()} 
            />
          )}
        </div>
      )}
    </div>
  );
}
