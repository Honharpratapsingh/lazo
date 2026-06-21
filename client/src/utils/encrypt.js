const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function getKey(secret, salt) {
  const secretBytes = textEncoder.encode(String(secret ?? ''));
  const keyMaterial = await crypto.subtle.importKey('raw', secretBytes, 'PBKDF2', false, [
    'deriveKey',
  ]);

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: textEncoder.encode(String(salt ?? '')),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    {
      name: 'AES-CBC',
      length: 256,
    },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptMessage(plaintext, secret, salt) {
  const iv = crypto.getRandomValues(new Uint8Array(16));
  const key = await getKey(secret, salt);
  const plaintextBytes = textEncoder.encode(String(plaintext ?? ''));

  const encrypted = await crypto.subtle.encrypt(
    {
      name: 'AES-CBC',
      iv,
    },
    key,
    plaintextBytes
  );

  return {
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    iv: bytesToBase64(iv),
  };
}

export async function decryptMessage(ciphertext, iv, secret, salt) {
  try {
    const key = await getKey(secret, salt);
    const ciphertextBytes = base64ToBytes(String(ciphertext ?? ''));
    const ivBytes = base64ToBytes(String(iv ?? ''));

    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-CBC',
        iv: ivBytes,
      },
      key,
      ciphertextBytes
    );

    return textDecoder.decode(decrypted);
  } catch (error) {
    return '[Encrypted - Cannot Decrypt]';
  }
}

export async function generateHash(plaintext) {
  const input = textEncoder.encode(String(plaintext ?? ''));
  const digest = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyIntegrity(plaintext, storedHash) {
  const generatedHash = await generateHash(plaintext);
  return generatedHash === String(storedHash ?? '');
}
