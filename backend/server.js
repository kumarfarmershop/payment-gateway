import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import { initializeRazorpay, createPaymentOrder, verifyPayment, getOrderStatus } from './services/paymentService.js';
import { initDatabasePath, initDatabase, getAllTransactions } from './utils/database.js';
import { checkRazorpayConfigured } from './middleware/auth.js';
import { DEFAULT_CURRENCY } from './constants/index.js';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Express app
const app = express();
app.use(cors());
app.use(express.json());

// Initialize database
initDatabasePath(__dirname);
initDatabase();

// Initialize Razorpay
const razorpay = initializeRazorpay(
  process.env.RAZORPAY_KEY_ID || '',
  process.env.RAZORPAY_KEY_SECRET || ''
);

// Get base URL for payment links
const getBaseUrl = () => process.env.FRONTEND_URL || 'http://localhost:3000';

/**
 * POST /create-payment
 * Create a new payment order
 */
app.post('/create-payment', checkRazorpayConfigured(), async (req, res) => {
  try {
    const { amount, currency = DEFAULT_CURRENCY, customerId, description } = req.body;

    const result = await createPaymentOrder(
      { amount, currency, customerId, description },
      razorpay
    );

    const paymentUrl = `${getBaseUrl()}/pay?orderId=${result.orderId}&razorpayOrderId=${result.razorpayOrderId}&amount=${amount}`;

    res.json({
      success: true,
      orderId: result.orderId,
      razorpayOrderId: result.razorpayOrderId,
      amount: result.amount,
      currency: result.currency,
      key: process.env.RAZORPAY_KEY_ID,
      paymentUrl,
    });
  } catch (error) {
    console.error('Error creating payment:', error);
    res.status(error.message === 'Invalid amount' ? 400 : 500).json({
      error: error.message || 'Internal server error',
      details: error.error?.description || 'Failed to create Razorpay order',
    });
  }
});

/**
 * POST /verify-payment
 * Handle payment verification (webhook endpoint for Razorpay or manual verification)
 */
app.post('/verify-payment', async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const { orderId, status, transactionId, signature, amount } = req.body;

    // Handle Razorpay webhook
    if (razorpay_order_id && razorpay_payment_id && razorpay_signature) {
      const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET;

      const result = await verifyPayment(
        { razorpayOrderId: razorpay_order_id, razorpayPaymentId: razorpay_payment_id, razorpaySignature: razorpay_signature },
        webhookSecret,
        razorpay
      );

      return res.json({
        success: true,
        orderId: result.orderId,
        status: result.status,
        transactionId: result.transactionId,
      });
    }

    // Handle manual verification (for testing or direct API calls)
    if (orderId && transactionId) {
      if (!orderId || !status || !transactionId) {
        return res.status(400).json({ error: 'Missing required fields' });
      }

      // Verify webhook signature if provided
      const webhookSecret = process.env.WEBHOOK_SECRET || DEFAULT_WEBHOOK_SECRET;
      if (signature) {
        const { verifySignature } = await import('./utils/crypto.js');
        const isValid = verifySignature(
          { orderId, status, transactionId, amount },
          signature,
          webhookSecret
        );
        if (!isValid) {
          return res.status(401).json({ error: 'Invalid signature' });
        }
      }

      // Update order using service
      const { updateOrder, createTransaction, findOrderById } = await import('./utils/database.js');
      const order = findOrderById(orderId);

      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const updatedOrder = updateOrder(orderId, {
        status,
        transactionId,
      });

      const transaction = createTransaction({
        transactionId,
        orderId,
        amount: order.amount,
        currency: order.currency,
        status,
      });

      return res.json({
        success: true,
        orderId,
        status,
        transactionId,
      });
    }

    return res.status(400).json({ error: 'Invalid request format' });
  } catch (error) {
    console.error('Error verifying payment:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /verify-razorpay-payment
 * Verify Razorpay payment after checkout (called from frontend)
 */
app.post('/verify-razorpay-payment', async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, orderId } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing Razorpay payment details' });
    }

    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET;

    const result = await verifyPayment(
      { razorpayOrderId: razorpay_order_id, razorpayPaymentId: razorpay_payment_id, razorpaySignature: razorpay_signature },
      webhookSecret,
      razorpay
    );

    res.json({
      success: true,
      orderId: result.orderId,
      status: result.status,
      transactionId: result.transactionId,
      payment: result.payment,
    });
  } catch (error) {
    console.error('Error verifying Razorpay payment:', error);
    res.status(error.message.includes('signature') ? 401 : 
               error.message.includes('not found') ? 404 : 500).json({
      error: 'Failed to verify payment',
      details: error.message,
    });
  }
});

/**
 * GET /order/:orderId
 * Get order status by ID
 */
app.get('/order/:orderId', (req, res) => {
  try {
    const { orderId } = req.params;
    const order = getOrderStatus(orderId);

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json({ success: true, order });
  } catch (error) {
    console.error('Error fetching order:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /transactions
 * Get all transactions (for admin dashboard)
 */
app.get('/transactions', (req, res) => {
  try {
    const transactions = getAllTransactions();
    res.json({ success: true, transactions });
  } catch (error) {
    console.error('Error fetching transactions:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /simulate-payment
 * Simulate payment processor webhook (for testing)
 */
app.post('/simulate-payment', async (req, res) => {
  try {
    const { orderId, status = 'success' } = req.body;

    if (!orderId) {
      return res.status(400).json({ error: 'Order ID required' });
    }

    const { generateSignature } = await import('./utils/crypto.js');
    const { findOrderById, updateOrder, createTransaction } = await import('./utils/database.js');

    // Generate transaction ID
    const transactionId = `TXN-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    // Get order
    const order = findOrderById(orderId);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Generate signature
    const webhookSecret = process.env.WEBHOOK_SECRET || DEFAULT_WEBHOOK_SECRET;
    const signature = generateSignature(
      { orderId, status, transactionId, amount: order.amount },
      webhookSecret
    );

    // Update order
    const updatedOrder = updateOrder(orderId, {
      status,
      transactionId,
    });

    // Create transaction record
    const transaction = createTransaction({
      transactionId,
      orderId,
      amount: order.amount,
      currency: order.currency,
      status,
    });

    res.json({
      success: true,
      message: 'Payment simulated',
      orderId,
      status,
      transactionId,
      signature,
    });
  } catch (error) {
    console.error('Error simulating payment:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Payment Gateway Server running on port ${PORT}`);
  console.log(`💳 Payment Processor: Razorpay`);
  console.log(`📝 API Endpoints:`);
  console.log(`   POST /create-payment - Create a new Razorpay payment order`);
  console.log(`   POST /verify-payment - Verify payment (Razorpay webhook)`);
  console.log(`   POST /verify-razorpay-payment - Verify payment from frontend`);
  console.log(`   GET  /order/:orderId - Get order status`);
  console.log(`   GET  /transactions - Get all transactions`);
  console.log(`   POST /simulate-payment - Simulate payment (testing)`);
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    console.log(`⚠️  WARNING: Razorpay credentials not configured!`);
    console.log(`   Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env file`);
  }
});

