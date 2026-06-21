import { api } from './auth.js';
import {
  decryptMessage,
  encryptMessage,
  generateHash,
  verifyIntegrity,
} from '../utils/encrypt.js';

function authHeaders(accessToken) {
  return {
    Authorization: `Bearer ${accessToken}`,
  };
}

/**
 * @param {string} receiverId
 * @param {string} plaintext
 * @param {string} accessToken
 * @param {{ selfDestruct?: boolean, destructAfter?: number | null }} [options]
 */
export async function sendMessage(receiverId, plaintext, accessToken, options = {}) {
  const secret = import.meta.env.VITE_ENCRYPTION_SECRET || '';
  
  let ciphertext = '';
  let iv = '';
  let hash = '';

  if (options.groupId) {
    ciphertext = plaintext || '';
  } else {
    const salt = String(receiverId ?? '');
    const encrypted = plaintext
      ? await encryptMessage(plaintext, secret, salt)
      : { ciphertext: '', iv: '' };
    ciphertext = encrypted.ciphertext;
    iv = encrypted.iv;
    hash = plaintext ? await generateHash(plaintext) : '';
  }
  const selfDestruct = Boolean(options.selfDestruct);
  const destructAfter =
    selfDestruct && options.destructAfter !== null && options.destructAfter !== undefined
      ? Number(options.destructAfter)
      : null;

  const body = { message: ciphertext, iv, hash, selfDestruct, destructAfter };
  if (options.groupId) {
    body.groupId = options.groupId;
  } else {
    body.receiverId = receiverId;
  }

  // Forward file metadata if present
  if (options.isFile) {
    body.isFile = true;
    body.fileUrl = options.fileUrl || '';
    body.fileName = options.fileName || '';
    body.fileType = options.fileType || '';
    body.fileSize = options.fileSize || 0;
  }
  
  if (options.replyToStoryId) {
    body.replyToStoryId = options.replyToStoryId;
    body.replyToStoryMedia = options.replyToStoryMedia || '';
  }

  return api.post(
    '/api/messages/send',
    body,
    { headers: authHeaders(accessToken) }
  );
}

/**
 * @param {string} userId
 * @param {string} accessToken
 * @param {number} [page]
 * @param {number} [limit]
 */
export async function getMessages(userId, accessToken, page = 1, limit = 50) {
  const secret = import.meta.env.VITE_ENCRYPTION_SECRET || '';
  const response = await api.get(`/api/messages/${userId}`, {
    params: { page, limit },
    headers: authHeaders(accessToken),
  });

  const list = response?.data?.data?.messages;
  if (!Array.isArray(list)) return response;

  const enhancedMessages = await Promise.all(
    list.map(async (message) => {
      const salt = String(message.receiverId ?? userId ?? '');
      const decryptedText = await decryptMessage(message.message, message.iv, secret, salt);
      const verified = await verifyIntegrity(decryptedText, message.hash);

      return {
        ...message,
        decryptedText,
        verified,
      };
    })
  );

  return {
    ...response,
    data: {
      ...response.data,
      data: {
        ...response.data?.data,
        messages: enhancedMessages,
      },
    },
  };
}

/**
 * @param {string} messageId
 * @param {string} accessToken
 */
export function deleteMessage(messageId, accessToken) {
  return api.delete(`/api/messages/${messageId}`, {
    headers: authHeaders(accessToken),
  });
}

/**
 * @param {string} messageId
 * @param {string} accessToken
 */
export function markAsRead(messageId, accessToken) {
  return api.patch(
    `/api/messages/${messageId}/read`,
    {},
    { headers: authHeaders(accessToken) }
  );
}

/**
 * @param {string} messageId
 * @param {string} accessToken
 */
export function destructMessage(messageId, accessToken) {
  return api.delete(`/api/messages/${messageId}/destruct`, {
    headers: authHeaders(accessToken),
  });
}

/**
 * @param {string} messageId
 * @param {string} emoji
 * @param {string} accessToken
 */
export function reactToMessage(messageId, emoji, accessToken) {
  return api.patch(
    `/api/messages/${messageId}/react`,
    { emoji },
    { headers: authHeaders(accessToken) }
  );
}

/**
 * Upload a file to the server.
 * @param {FormData} formData
 * @param {string} accessToken
 * @param {function} onUploadProgress
 */
export function uploadFile(formData, accessToken, onUploadProgress) {
  return api.post('/api/messages/upload', formData, {
    headers: authHeaders(accessToken),
    onUploadProgress,
  });
}

/**
 * @param {string} groupId
 * @param {string} accessToken
 * @param {number} [page]
 * @param {number} [limit]
 */
export async function getGroupMessages(groupId, accessToken, page = 1, limit = 50) {
  const response = await api.get(`/api/messages/group`, {
    params: { groupId, page, limit },
    headers: authHeaders(accessToken),
  });

  const list = response?.data?.data?.messages;
  if (!Array.isArray(list)) return response;

  const enhancedMessages = list.map((message) => {
    return {
      ...message,
      decryptedText: message.message, // plaintext for groups
      verified: true,
    };
  });

  return {
    ...response,
    data: {
      ...response.data,
      data: {
        ...response.data?.data,
        messages: enhancedMessages,
      },
    },
  };
}
