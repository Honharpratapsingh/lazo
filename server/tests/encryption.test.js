const { generateHash, verifyHash } = require('../utils/hashUtils');

describe('Encryption Tests', () => {
  describe('generateHash', () => {
    it('should return 64 character hex string', () => {
      const testString = 'Hello, World!';
      const hash = generateHash(testString);
      
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
      expect(hash.length).toBe(64);
    });

    it('should be deterministic (same input = same output)', () => {
      const testString = 'Deterministic test string';
      const hash1 = generateHash(testString);
      const hash2 = generateHash(testString);
      
      expect(hash1).toBe(hash2);
    });

    it('should handle empty string without error', () => {
      const emptyString = '';
      const hash = generateHash(emptyString);
      
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
      expect(hash.length).toBe(64);
    });

    it('should handle special characters', () => {
      const specialString = 'Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?';
      const hash = generateHash(specialString);
      
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
      expect(hash.length).toBe(64);
    });

    it('should handle unicode characters', () => {
      const unicodeString = 'Unicode: 🚀 🌟 💻 📱';
      const hash = generateHash(unicodeString);
      
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
      expect(hash.length).toBe(64);
    });

    it('should produce different hashes for different inputs', () => {
      const string1 = 'First string';
      const string2 = 'Second string';
      const hash1 = generateHash(string1);
      const hash2 = generateHash(string2);
      
      expect(hash1).not.toBe(hash2);
    });
  });

  describe('verifyHash', () => {
    it('should return true for correct hash-text pair', () => {
      const originalText = 'This is the original text';
      const hash = generateHash(originalText);
      const isValid = verifyHash(originalText, hash);
      
      expect(isValid).toBe(true);
    });

    it('should return false for tampered text', () => {
      const originalText = 'This is the original text';
      const tamperedText = 'This is the tampered text';
      const hash = generateHash(originalText);
      const isValid = verifyHash(tamperedText, hash);
      
      expect(isValid).toBe(false);
    });

    it('should return false for incorrect hash', () => {
      const text = 'Some text';
      const correctHash = generateHash(text);
      const incorrectHash = 'a'.repeat(64); // 64 'a' characters
      const isValid = verifyHash(text, incorrectHash);
      
      expect(isValid).toBe(false);
    });

    it('should handle empty strings', () => {
      const emptyText = '';
      const hash = generateHash(emptyText);
      const isValid = verifyHash(emptyText, hash);
      
      expect(isValid).toBe(true);
    });

    it('should return false for null/undefined inputs', () => {
      const hash = generateHash('test');
      
      expect(verifyHash(null, hash)).toBe(false);
      expect(verifyHash(undefined, hash)).toBe(false);
      expect(verifyHash('test', null)).toBe(false);
      expect(verifyHash('test', undefined)).toBe(false);
    });

    it('should be case sensitive', () => {
      const lowercaseText = 'hello world';
      const uppercaseText = 'HELLO WORLD';
      const hash = generateHash(lowercaseText);
      
      expect(verifyHash(lowercaseText, hash)).toBe(true);
      expect(verifyHash(uppercaseText, hash)).toBe(false);
    });
  });

  describe('Integration Tests', () => {
    it('should maintain integrity across multiple hash-verify cycles', () => {
      const originalText = 'Integration test text';
      const hash = generateHash(originalText);
      
      // Verify multiple times
      expect(verifyHash(originalText, hash)).toBe(true);
      expect(verifyHash(originalText, hash)).toBe(true);
      expect(verifyHash(originalText, hash)).toBe(true);
    });

    it('should handle very long strings', () => {
      const longText = 'a'.repeat(10000); // 10,000 characters
      const hash = generateHash(longText);
      
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
      expect(hash.length).toBe(64);
      expect(verifyHash(longText, hash)).toBe(true);
    });

    it('should handle whitespace differences', () => {
      const text1 = 'hello world';
      const text2 = 'hello  world'; // double space
      const text3 = 'hello world '; // trailing space
      
      const hash1 = generateHash(text1);
      const hash2 = generateHash(text2);
      const hash3 = generateHash(text3);
      
      expect(hash1).not.toBe(hash2);
      expect(hash1).not.toBe(hash3);
      expect(hash2).not.toBe(hash3);
      
      expect(verifyHash(text1, hash1)).toBe(true);
      expect(verifyHash(text2, hash2)).toBe(true);
      expect(verifyHash(text3, hash3)).toBe(true);
    });
  });
});
