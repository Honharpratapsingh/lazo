import { api } from './auth.js';

/**
 * Get all active stories.
 * Uses the shared `api` instance from auth.js which has the
 * auto-refresh interceptor for expired access tokens.
 */
export const getStories = (token) =>
  api.get('/api/stories', { headers: { Authorization: `Bearer ${token}` } });

/**
 * Create a single story (single media file + caption).
 */
export const createStory = (formData, token, onProgress) =>
  api.post('/api/stories', formData, {
    headers: { Authorization: `Bearer ${token}` },
    onUploadProgress: onProgress
  });

/**
 * Create multiple stories from multiple files in one request.
 * Each file becomes its own Story document on the backend.
 */
export const createStories = (formData, token, onProgress) =>
  api.post('/api/stories/batch', formData, {
    headers: { Authorization: `Bearer ${token}` },
    onUploadProgress: onProgress
  });

/**
 * Mark a story as viewed.
 */
export const viewStory = (storyId, token) =>
  api.post(`/api/stories/${storyId}/view`, {}, { headers: { Authorization: `Bearer ${token}` } });

/**
 * Delete a story.
 */
export const deleteStory = (storyId, token) =>
  api.delete(`/api/stories/${storyId}`, { headers: { Authorization: `Bearer ${token}` } });

/**
 * React to a story.
 */
export const reactToStory = (storyId, emoji, token) =>
  api.post(`/api/stories/${storyId}/react`, { emoji }, { headers: { Authorization: `Bearer ${token}` } });

/**
 * Get S3 presigned URL for direct upload.
 */
export const getPresignedUrl = (fileName, fileType, token) =>
  api.get(`/api/stories/presign?fileName=${encodeURIComponent(fileName)}&fileType=${encodeURIComponent(fileType)}`, {
    headers: { Authorization: `Bearer ${token}` }
  });

/**
 * Upload file directly to S3 using a presigned URL.
 */
export const uploadToS3 = async (presignedUrl, file, onProgress) => {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', presignedUrl, true);
    xhr.setRequestHeader('Content-Type', file.type);
    
    if (onProgress) {
      xhr.upload.onprogress = onProgress;
    }
    
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error(`S3 upload failed: ${xhr.statusText}`));
      }
    };
    xhr.onerror = () => reject(new Error('S3 upload error'));
    xhr.send(file);
  });
};
