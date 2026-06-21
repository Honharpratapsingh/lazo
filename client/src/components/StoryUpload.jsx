import React, { useState, useRef } from 'react';
import { createStory, createStories, getPresignedUrl, uploadToS3 } from '../api/stories';
import imageCompression from 'browser-image-compression';

export default function StoryUpload({ token, onClose, onSuccess }) {
  const [files, setFiles] = useState([]);        // Array of { file, previewUrl }
  const [caption, setCaption] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  
  // Phase 6: Text-only stories
  const [isTextMode, setIsTextMode] = useState(false);
  const [backgroundStyle, setBackgroundStyle] = useState('linear-gradient(135deg, #FF6B6B, #556270)');
  
  const fileInputRef = useRef(null);

  const handleFileSelect = async (e) => {
    const selectedFiles = Array.from(e.target.files);
    if (selectedFiles.length === 0) return;

    const maxSize = 50 * 1024 * 1024; // 50MB
    const oversized = selectedFiles.find(f => f.size > maxSize);
    if (oversized) {
      setError(`"${oversized.name}" exceeds the 50MB limit`);
      return;
    }

    setIsUploading(true);
    const newEntries = [];
    
    for (const f of selectedFiles) {
      let finalFile = f;
      // Phase 7: Compress images
      if (f.type.startsWith('image/')) {
        try {
          const options = {
            maxSizeMB: 1,
            maxWidthOrHeight: 1920,
            useWebWorker: true,
          };
          finalFile = await imageCompression(f, options);
        } catch (err) {
          console.error('Compression error:', err);
        }
      }
      
      newEntries.push({
        file: finalFile,
        previewUrl: URL.createObjectURL(finalFile),
      });
    }

    setFiles(prev => [...prev, ...newEntries]);
    setError('');
    setIsUploading(false);
    // Reset the input so the same file(s) can be re-selected
    e.target.value = '';
  };

  const removeFile = (index) => {
    setFiles(prev => {
      const updated = [...prev];
      URL.revokeObjectURL(updated[index].previewUrl);
      updated.splice(index, 1);
      return updated;
    });
  };

  const handleUpload = async () => {
    if (!isTextMode && files.length === 0) return;
    if (isTextMode && !caption.trim()) {
      setError('Please enter some text for your story');
      return;
    }

    setIsUploading(true);
    setError('');

    const onProgress = (progressEvent) => {
      const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
      setUploadProgress(percentCompleted);
    };

    try {
      const useS3 = import.meta.env.VITE_USE_S3 === 'true';

      if (isTextMode) {
        const formData = new FormData();
        formData.append('isText', 'true');
        formData.append('caption', caption);
        formData.append('backgroundStyle', backgroundStyle);
        await createStory(formData, token, onProgress);
      } else if (useS3) {
        // Upload to S3 one by one
        for (let i = 0; i < files.length; i++) {
          const file = files[i].file;
          const { data } = await getPresignedUrl(file.name, file.type, token);
          
          // Custom progress for multi-file S3 upload
          const s3Progress = (e) => {
            if (e.lengthComputable) {
              const filePercent = (e.loaded / e.total) * 100;
              const overallPercent = Math.round(((i * 100) + filePercent) / files.length);
              setUploadProgress(overallPercent);
            }
          };
          
          await uploadToS3(data.url, file, s3Progress);
          
          const formData = new FormData();
          formData.append('mediaUrl', data.mediaUrl);
          formData.append('mediaType', file.type.startsWith('video') ? 'video' : 'image');
          if (files.length === 1) {
            formData.append('caption', caption);
          } else {
            formData.append('caption', caption || ''); // Same caption for all batch
          }
          await createStory(formData, token);
        }
      } else if (files.length === 1) {
        // Single file — use the original single-upload endpoint
        const formData = new FormData();
        formData.append('media', files[0].file);
        formData.append('caption', caption);
        await createStory(formData, token, onProgress);
      } else {
        // Multiple files — use the batch endpoint
        const formData = new FormData();
        files.forEach(entry => {
          formData.append('media', entry.file);
        });
        formData.append('caption', caption);
        await createStories(formData, token, onProgress);
      }

      console.log('[StoryUpload] Upload successful');
      // Revoke all object URLs
      files.forEach(entry => URL.revokeObjectURL(entry.previewUrl));
      onSuccess();
    } catch (err) {
      console.error('[StoryUpload] Upload failed:', err);
      const msg = err.response?.data?.message || err.message || 'Failed to upload story';
      setError(msg);
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const hasFiles = files.length > 0;

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, width: '100%', height: '100%',
      background: 'rgba(0,0,0,0.85)',
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)',
      zIndex: 1000,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }} onClick={!isUploading ? onClose : undefined}>
      <div className="modal-enter" style={{
        background: '#141414',
        border: '1px solid #2A2A2A',
        borderRadius: '24px',
        padding: '24px',
        width: '380px',
        maxWidth: '92vw',
        maxHeight: '90vh',
        overflowY: 'auto',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
        fontFamily: '"Inter", sans-serif'
      }} onClick={(e) => e.stopPropagation()}>

        {/* Header with title and close button */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{ width: '32px' }} /> {/* Spacer for centering */}
          <h2 style={{
            margin: 0, fontWeight: 600, fontSize: '17px',
            color: '#FFFFFF', textAlign: 'center', flex: 1
          }}>New Story</h2>
          <button
            onClick={onClose}
            disabled={isUploading}
            title="Close"
            style={{
              width: '32px', height: '32px', borderRadius: '50%',
              background: 'rgba(255,255,255,0.08)', border: 'none',
              color: '#FFFFFF', display: 'flex', alignItems: 'center',
              justifyContent: 'center', cursor: isUploading ? 'not-allowed' : 'pointer',
              fontSize: '16px', fontWeight: 'bold', flexShrink: 0,
              transition: 'background 0.2s'
            }}
            onMouseEnter={(e) => { if (!isUploading) e.target.style.background = 'rgba(255,255,255,0.18)'; }}
            onMouseLeave={(e) => { e.target.style.background = 'rgba(255,255,255,0.08)'; }}
          >
            ✕
          </button>
        </div>

        {/* Toggle Mode */}
        {!isUploading && (
          <div style={{ display: 'flex', background: 'rgba(255,255,255,0.1)', borderRadius: '12px', padding: '4px', marginBottom: '20px' }}>
            <button
              onClick={() => setIsTextMode(false)}
              style={{
                flex: 1, padding: '8px', borderRadius: '8px', border: 'none',
                background: !isTextMode ? 'rgba(255,255,255,0.2)' : 'transparent',
                color: !isTextMode ? '#FFF' : '#AAA', fontSize: '14px', fontWeight: '500',
                cursor: 'pointer', transition: 'all 0.2s'
              }}
            >
              Photo / Video
            </button>
            <button
              onClick={() => setIsTextMode(true)}
              style={{
                flex: 1, padding: '8px', borderRadius: '8px', border: 'none',
                background: isTextMode ? 'rgba(255,255,255,0.2)' : 'transparent',
                color: isTextMode ? '#FFF' : '#AAA', fontSize: '14px', fontWeight: '500',
                cursor: 'pointer', transition: 'all 0.2s'
              }}
            >
              Text Only
            </button>
          </div>
        )}

        {/* Error */}
        {error && <p style={{ color: '#ef4444', fontSize: '14px', margin: '0 0 16px 0', textAlign: 'center' }}>{error}</p>}

        {isTextMode ? (
          <div style={{
            display: 'flex', flexDirection: 'column', gap: '16px'
          }}>
            <textarea
              placeholder="Type your story..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              maxLength={150}
              disabled={isUploading}
              style={{
                width: '100%', height: '220px', background: backgroundStyle, border: 'none',
                borderRadius: '16px', padding: '24px', color: '#FFF', fontSize: '24px',
                fontWeight: '600', textAlign: 'center', resize: 'none', outline: 'none',
                textShadow: '0 2px 8px rgba(0,0,0,0.4)', boxSizing: 'border-box',
                fontFamily: 'inherit'
              }}
            />
            
            {/* Color Palette */}
            {!isUploading && (
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', overflowX: 'auto', padding: '4px' }}>
                {[
                  'linear-gradient(135deg, #FF6B6B, #556270)',
                  'linear-gradient(135deg, #8A2387, #E94057, #F27121)',
                  'linear-gradient(135deg, #12c2e9, #c471ed, #f64f59)',
                  'linear-gradient(135deg, #a18cd1, #fbc2eb)',
                  'linear-gradient(135deg, #09203f, #537895)'
                ].map(grad => (
                  <button
                    key={grad}
                    onClick={() => setBackgroundStyle(grad)}
                    style={{
                      width: '36px', height: '36px', borderRadius: '50%', background: grad,
                      border: backgroundStyle === grad ? '3px solid #FFF' : '2px solid transparent',
                      cursor: 'pointer', flexShrink: 0, padding: 0
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Main Preview / Add Area */
          !hasFiles ? (
            <div 
              onClick={() => !isUploading && fileInputRef.current?.click()}
              style={{
                border: '2px dashed rgba(255,255,255,0.18)',
                borderRadius: '16px',
                padding: '40px 20px',
                textAlign: 'center',
                cursor: isUploading ? 'not-allowed' : 'pointer',
                minHeight: '160px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                transition: 'border-color 0.2s',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.35)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.18)'; }}
            >
              <span style={{ fontSize: '36px' }}>📷</span>
              <span style={{ color: '#888888', fontSize: '14px' }}>Tap to add photos or videos</span>
              <span style={{ color: '#555555', fontSize: '12px' }}>You can select multiple files</span>
            </div>
          ) : (
          <>
            {/* Thumbnail Strip */}
            <div style={{
              display: 'flex',
              gap: '8px',
              overflowX: 'auto',
              padding: '4px 0',
              scrollbarWidth: 'none',
              msOverflowStyle: 'none',
            }}>
              <style>{`.story-thumb-strip::-webkit-scrollbar { display: none; }`}</style>
              {files.map((entry, idx) => (
                <div key={idx} style={{
                  position: 'relative',
                  flexShrink: 0,
                  width: files.length === 1 ? '100%' : '110px',
                  height: files.length === 1 ? '220px' : '140px',
                  borderRadius: '12px',
                  overflow: 'hidden',
                  border: '1px solid rgba(255,255,255,0.08)',
                }}>
                  {entry.file.type.startsWith('video/') ? (
                    <video
                      src={entry.previewUrl}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      muted
                    />
                  ) : (
                    <img
                      src={entry.previewUrl}
                      alt={`Preview ${idx + 1}`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  )}
                  {/* Remove button */}
                  {!isUploading && (
                    <button
                      onClick={() => removeFile(idx)}
                      style={{
                        position: 'absolute', top: '6px', right: '6px',
                        width: '24px', height: '24px', borderRadius: '50%',
                        background: 'rgba(0,0,0,0.7)', border: 'none',
                        color: '#FFFFFF', fontSize: '12px', fontWeight: 'bold',
                        cursor: 'pointer', display: 'flex', alignItems: 'center',
                        justifyContent: 'center', lineHeight: 1,
                      }}
                      title="Remove"
                    >
                      ✕
                    </button>
                  )}
                  {/* File number badge for multi */}
                  {files.length > 1 && (
                    <div style={{
                      position: 'absolute', bottom: '6px', left: '6px',
                      background: 'rgba(0,0,0,0.65)', color: '#FFFFFF',
                      fontSize: '11px', padding: '2px 7px', borderRadius: '8px',
                      fontWeight: '600'
                    }}>
                      {idx + 1}
                    </div>
                  )}
                </div>
              ))}

              {/* Add More button */}
              {!isUploading && (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    flexShrink: 0,
                    width: files.length === 1 ? '100%' : '110px',
                    height: files.length === 1 ? '48px' : '140px',
                    borderRadius: '12px',
                    border: '2px dashed rgba(255,255,255,0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: '#888888',
                    fontSize: files.length === 1 ? '14px' : '24px',
                    transition: 'border-color 0.2s',
                    gap: '8px',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.35)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)'; }}
                >
                  {files.length === 1 ? (
                    <span style={{ fontSize: '14px', color: '#888888' }}>+ Add more photos</span>
                  ) : (
                    '+'
                  )}
                </div>
              )}
            </div>

            {/* File count indicator */}
            {files.length > 1 && (
              <div style={{ textAlign: 'center', color: '#888888', fontSize: '12px' }}>
                {files.length} {files.length === 1 ? 'file' : 'files'} selected — each will become a separate story
              </div>
            )}
          </>
        ))}
        {/* END isTextMode Ternary */}

        {/* Hidden file input — supports multiple */}
        <input 
          type="file" 
          ref={fileInputRef} 
          style={{ display: 'none' }} 
          accept="image/jpeg, image/png, image/webp, video/mp4, video/quicktime"
          onChange={handleFileSelect}
          disabled={isUploading}
          multiple
        />

        {/* Caption */}
        {hasFiles && !isTextMode && (
          <input 
            type="text" 
            placeholder="Add a caption..."
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            maxLength={150}
            disabled={isUploading}
            style={{
              background: '#1E1E1E',
              border: '1px solid #2A2A2A',
              borderRadius: '12px',
              padding: '12px',
              color: '#F5F5F5',
              width: '100%',
              boxSizing: 'border-box',
              outline: 'none',
              fontFamily: '"Inter", sans-serif',
              fontSize: '14px'
            }}
          />
        )}

        {/* Progress Bar */}
        {isUploading && (
          <div style={{ width: '100%', height: '4px', borderRadius: '2px', background: 'rgba(255,255,255,0.10)', overflow: 'hidden' }}>
            <div style={{ width: `${uploadProgress}%`, height: '100%', background: '#FFFFFF', transition: 'width 0.3s ease' }} />
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {(hasFiles || isTextMode) && (
            <button 
              className="btn-press"
              onClick={handleUpload}
              disabled={isUploading || (isTextMode && !caption.trim())}
              style={{
                background: '#FFFFFF',
                color: '#0A0A0A',
                width: '100%',
                height: '48px',
                borderRadius: '16px',
                border: 'none',
                fontWeight: '600',
                fontSize: '15px',
                cursor: (isUploading || (isTextMode && !caption.trim())) ? 'not-allowed' : 'pointer',
                fontFamily: '"Inter", sans-serif',
                opacity: (isUploading || (isTextMode && !caption.trim())) ? 0.7 : 1,
                transition: 'opacity 0.2s'
              }}
            >
              {isUploading 
                ? `Uploading... ${uploadProgress}%` 
                : isTextMode
                  ? 'Share Story'
                  : files.length > 1 
                    ? `Share ${files.length} Stories` 
                    : 'Share Story'}
            </button>
          )}
          
          <button 
            onClick={onClose}
            disabled={isUploading}
            style={{
              background: 'transparent',
              color: '#888888',
              width: '100%',
              height: '44px',
              border: 'none',
              fontWeight: '500',
              fontSize: '15px',
              cursor: isUploading ? 'not-allowed' : 'pointer',
              fontFamily: '"Inter", sans-serif'
            }}
          >
            Cancel
          </button>
        </div>

      </div>
    </div>
  );
}
