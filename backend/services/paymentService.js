import Razorpay from 'razorpay';
import { 
  createOrder, 
  findOrderByRazorpayId, 
  findOrderById,
  updateOrder,
  createTransaction 
} from '../utils/database.js';
import { verifyRazorpaySignature } from '../utils/crypto.js';
import { ORDER_STATUS, PAYMENT_STATUS, DEFAULT_CURRENCY } from '../constants/index.js';

/**
 * Initialize Razorpay client
 * @param {string} keyId - Razorpay key ID
 * @param {string} keySecret - Razorpay key secret
 * @returns {Razorpay} Razorpay instance
 */
export function initializeRazorpay(keyId, keySecret) {
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

/**
 * Create a new payment order
 * @param {Object} params - Payment parameters
 * @param {number} params.amount - Amount to charge
 * @param {string} params.currency - Currency code (default: INR)
 * @param {string} params.customerId - Customer identifier
 * @param {string} params.description - Payment description
 * @param {Razorpay} razorpay - Razorpay instance
 * @returns {Object} Order details with Razorpay order info
 */
export async function createPaymentOrder(params, razorpay) {
  const { 
    amount, 
    currency = DEFAULT_CURRENCY, 
    customerId, 
    description 
  } = params;

  // Validate input
  if (!amount || amount <= 0) {
    throw new Error('Invalid amount');
  }

  // Generate unique order ID for our system
  const internalOrderId = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  // Create Razorpay order
  const razorpayOrder = await razorpay.orders.create({
    amount: Math.round(amount * 100), // Convert to paise
    currency: currency,
    receipt: internalOrderId,
    notes: {
      description: description || 'Payment',
      customerId: customerId || null,
    },
  });

  // Create order in database
  const order = createOrder({
    orderId: internalOrderId,
    razorpayOrderId: razorpayOrder.id,
    amount,
    currency,
    customerId,
    description: description || 'Payment',
  });

  return {
    success: true,
    orderId: internalOrderId,
    razorpayOrderId: razorpayOrder.id,
    amount: parseFloat(amount),
    currency: currency,
    order,
  };
}

/**
 * Verify Razorpay payment and update order status
 * @param {Object} params - Verification parameters
 * @param {string} params.razorpayOrderId - Razorpay order ID
 * @param {string} params.razorpayPaymentId - Razorpay payment ID
 * @param {string} params.razorpaySignature - Razorpay signature
 * @param {string} webhookSecret - Webhook secret for verification
 * @param {Razorpay} razorpay - Razorpay instance
 * @returns {Object} Verification result with order status
 */
export async function verifyPayment(params, webhookSecret, razorpay) {
  const { 
    razorpayOrderId, 
    razorpayPaymentId, 
    razorpaySignature 
  } = params;

  // Verify Razorpay signature
  const isValid = verifyRazorpaySignature(
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    webhookSecret
  );

  if (!isValid) {
    throw new Error('Invalid Razorpay signature');
  }

  // Find order by Razorpay order ID
  const order = findOrderByRazorpayId(razorpayOrderId);
  
  if (!order) {
    throw new Error('Order not found');
  }

  // Fetch payment details from Razorpay
  const payment = await razorpay.payments.fetch(razorpayPaymentId);
  
  // Determine order status based on payment status
  const status = (payment.status === PAYMENT_STATUS.CAPTURED || 
                  payment.status === PAYMENT_STATUS.AUTHORIZED) 
    ? ORDER_STATUS.SUCCESS 
    : ORDER_STATUS.FAILED;

  // Update order
  const updatedOrder = updateOrder(order.orderId, {
    status,
    transactionId: razorpayPaymentId,
    razorpayPaymentId,
  });

  // Create transaction record
  const transaction = createTransaction({
    transactionId: razorpayPaymentId,
    orderId: order.orderId,
    razorpayOrderId,
    amount: order.amount,
    currency: order.currency,
    status,
    paymentMethod: payment.method || null,
  });

  return {
    success: true,
    orderId: order.orderId,
    status,
    transactionId: razorpayPaymentId,
    order: updatedOrder,
    transaction,
    payment: {
      id: payment.id,
      status: payment.status,
      method: payment.method,
      amount: payment.amount / 100,
    },
  };
}

/**
 * Get order status
 * @param {string} orderId - Order ID
 * @returns {Object|null} Order details or null
 */
export function getOrderStatus(orderId) {
  const order = findOrderById(orderId);
  return order || null;
}

/**
 * Get all transactions
 * @returns {Array} Array of transactions
 */
export function getAllTransactions() {
  return getAllTransactions();
}
