import crypto from 'crypto';

/**
 * Generate HMAC SHA256 signature for webhook verification
 * @param {Object} data - Data to sign
 * @param {string} secret - Secret key for signing
 * @returns {string} Hex-encoded signature
 */
export function generateSignature(data, secret) {
  const payload = JSON.stringify(data);
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

/**
 * Verify webhook signature using timing-safe comparison
 * @param {Object} data - Original data
 * @param {string} signature - Signature to verify
 * @param {string} secret - Secret key used for signing
 * @returns {boolean} True if signature is valid
 */
export function verifySignature(data, signature, secret) {
  const expectedSignature = generateSignature(data, secret);
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}

/**
 * Verify Razorpay payment signature
 * @param {string} orderId - Razorpay order ID
 * @param {string} paymentId - Razorpay payment ID
 * @param {string} signature - Signature to verify
 * @param {string} secret - Secret key for verification
 * @returns {boolean} True if signature is valid
 */
export function verifyRazorpaySignature(orderId, paymentId, signature, secret) {
  const text = `${orderId}|${paymentId}`;
  const generatedSignature = crypto
    .createHmac('sha256', secret)
    .update(text)
    .digest('hex');
  return generatedSignature === signature;
}
