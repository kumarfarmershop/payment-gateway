import { generateSignature, verifySignature } from '../utils/crypto.js';
import { DEFAULT_WEBHOOK_SECRET } from '../constants/index.js';

/**
 * Middleware to validate webhook signature
 * @param {string} secretEnvVar - Environment variable name for webhook secret
 * @returns {Function} Express middleware function
 */
export function validateWebhookSignature(secretEnvVar = 'WEBHOOK_SECRET') {
  return (req, res, next) => {
    const { signature } = req.body;
    const webhookSecret = process.env[secretEnvVar] || DEFAULT_WEBHOOK_SECRET;

    if (!signature) {
      return res.status(401).json({ error: 'Missing signature' });
    }

    const { orderId, status, transactionId, amount } = req.body;
    const isValid = verifySignature(
      { orderId, status, transactionId, amount },
      signature,
      webhookSecret
    );

    if (!isValid) {
      return res.status(401).json({ error: 'Invalid signature' });
    }

    next();
  };
}

/**
 * Middleware to validate Razorpay webhook signature
 * @returns {Function} Express middleware function
 */
export function validateRazorpayWebhook() {
  return async (req, res, next) => {
    const { 
      razorpay_order_id, 
      razorpay_payment_id, 
      razorpay_signature 
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing Razorpay payment details' });
    }

    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || 
                         process.env.RAZORPAY_KEY_SECRET || 
                         DEFAULT_WEBHOOK_SECRET;

    // Import crypto utility here to avoid circular dependency
    const { verifyRazorpaySignature } = await import('../utils/crypto.js');
    
    const isValid = verifyRazorpaySignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      webhookSecret
    );

    if (!isValid) {
      return res.status(401).json({ error: 'Invalid Razorpay signature' });
    }

    next();
  };
}

/**
 * Middleware to check if Razorpay is configured
 * @returns {Function} Express middleware function
 */
export function checkRazorpayConfigured() {
  return (req, res, next) => {
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      return res.status(500).json({ 
        error: 'Razorpay not configured. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in environment variables.' 
      });
    }
    next();
  };
}
