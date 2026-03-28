import fs from 'fs';
import path from 'path';
import { ORDER_STATUS } from '../constants/index.js';

let DB_PATH;

/**
 * Initialize database file path
 * @param {string} dirname - Directory name where database will be stored
 */
export function initDatabasePath(dirname) {
  DB_PATH = path.join(dirname, 'database.json');
}

/**
 * Get the database file path
 * @returns {string} Database file path
 */
export function getDatabasePath() {
  return DB_PATH;
}

/**
 * Initialize database with empty structure if it doesn't exist
 */
export function initDatabase() {
  if (!fs.existsSync(DB_PATH)) {
    const initialData = {
      orders: [],
      transactions: [],
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initialData, null, 2));
  }
}

/**
 * Read database from file
 * @returns {Object} Database object with orders and transactions arrays
 */
export function readDatabase() {
  try {
    const data = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    initDatabase();
    return { orders: [], transactions: [] };
  }
}

/**
 * Write database to file
 * @param {Object} data - Database object to write
 */
export function writeDatabase(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

/**
 * Find order by ID
 * @param {string} orderId - Order ID to find
 * @returns {Object|null} Order object or null if not found
 */
export function findOrderById(orderId) {
  const db = readDatabase();
  return db.orders.find((o) => o.orderId === orderId) || null;
}

/**
 * Find order by Razorpay order ID
 * @param {string} razorpayOrderId - Razorpay order ID to find
 * @returns {Object|null} Order object or null if not found
 */
export function findOrderByRazorpayId(razorpayOrderId) {
  const db = readDatabase();
  return db.orders.find((o) => o.razorpayOrderId === razorpayOrderId) || null;
}

/**
 * Update order status
 * @param {string} orderId - Order ID to update
 * @param {Object} updates - Fields to update
 * @returns {Object|null} Updated order or null if not found
 */
export function updateOrder(orderId, updates) {
  const db = readDatabase();
  const orderIndex = db.orders.findIndex((o) => o.orderId === orderId);
  
  if (orderIndex === -1) {
    return null;
  }
  
  db.orders[orderIndex] = {
    ...db.orders[orderIndex],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  
  writeDatabase(db);
  return db.orders[orderIndex];
}

/**
 * Create a new order
 * @param {Object} orderData - Order data
 * @returns {Object} Created order
 */
export function createOrder(orderData) {
  const db = readDatabase();
  
  const order = {
    orderId: orderData.orderId,
    razorpayOrderId: orderData.razorpayOrderId,
    amount: parseFloat(orderData.amount),
    currency: orderData.currency,
    customerId: orderData.customerId || null,
    description: orderData.description || 'Payment',
    status: ORDER_STATUS.PENDING,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  
  db.orders.push(order);
  writeDatabase(db);
  
  return order;
}

/**
 * Create a transaction record
 * @param {Object} transactionData - Transaction data
 * @returns {Object} Created transaction
 */
export function createTransaction(transactionData) {
  const db = readDatabase();
  
  const transaction = {
    transactionId: transactionData.transactionId,
    orderId: transactionData.orderId,
    razorpayOrderId: transactionData.razorpayOrderId,
    amount: transactionData.amount,
    currency: transactionData.currency,
    status: transactionData.status,
    paymentMethod: transactionData.paymentMethod || null,
    createdAt: new Date().toISOString(),
  };
  
  db.transactions.push(transaction);
  writeDatabase(db);
  
  return transaction;
}

/**
 * Get all transactions
 * @returns {Array} Array of transactions
 */
export function getAllTransactions() {
  const db = readDatabase();
  return db.transactions;
}
