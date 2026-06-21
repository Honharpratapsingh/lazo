const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const crypto = require('crypto');

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
});

const S3_BUCKET = process.env.AWS_S3_BUCKET || '';

/**
 * Generate a pre-signed URL for a story upload.
 * @param {string} fileName 
 * @param {string} fileType 
 * @returns {Promise<{ url: string, key: string }>}
 */
async function generatePresignedUrl(fileName, fileType) {
  if (!S3_BUCKET || !process.env.AWS_ACCESS_KEY_ID) {
    throw new Error('AWS credentials or bucket not configured');
  }

  const ext = fileName.split('.').pop() || 'tmp';
  const key = `stories/${crypto.randomUUID()}.${ext}`;

  const command = new PutObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
    ContentType: fileType,
  });

  const url = await getSignedUrl(s3Client, command, { expiresIn: 300 }); // 5 mins
  return { url, key };
}

module.exports = {
  s3Client,
  generatePresignedUrl,
  S3_BUCKET,
};
