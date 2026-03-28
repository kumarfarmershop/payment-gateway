# Authentication Setup Guide

## Overview
JWT-based authentication has been added to your payment gateway system with user registration, login, and protected routes.

## Installation

### 1. Install Dependencies
```bash
cd backend
npm install jsonwebtoken bcryptjs
```

### 2. Configure Environment Variables
Create a `.env` file in the `backend` directory:
```bash
cp .env.example .env
```

Update the values in `.env`:
```env
# JWT Secret for Authentication (CHANGE THIS!)
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production

# Razorpay Configuration
RAZORPAY_KEY_ID=your_key_id_here
RAZORPAY_KEY_SECRET=your_key_secret_here

# Server Configuration
PORT=5000
FRONTEND_URL=http://localhost:3000
```

## API Endpoints

### Register User
**POST** `/api/auth/register`

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "securepassword123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "User registered successfully",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "user_1234567890_abc123",
    "name": "John Doe",
    "email": "john@example.com"
  }
}
```

### Login User
**POST** `/api/auth/login`

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "securepassword123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "user_1234567890_abc123",
    "name": "John Doe",
    "email": "john@example.com"
  }
}
```

### Get User Profile (Protected)
**GET** `/api/auth/profile`

**Headers:**
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response:**
```json
{
  "success": true,
  "user": {
    "id": "user_1234567890_abc123",
    "name": "John Doe",
    "email": "john@example.com",
    "createdAt": "2025-03-28T10:00:00.000Z"
  }
}
```

## Usage Examples

### Using cURL

**Register:**
```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"John Doe","email":"john@example.com","password":"securepassword123"}'
```

**Login:**
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com","password":"securepassword123"}'
```

**Get Profile:**
```bash
curl -X GET http://localhost:5000/api/auth/profile \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### Using JavaScript/Fetch

```javascript
// Register
const register = async (name, email, password) => {
  const response = await fetch('http://localhost:5000/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  const data = await response.json();
  if (data.token) {
    localStorage.setItem('token', data.token);
  }
  return data;
};

// Login
const login = async (email, password) => {
  const response = await fetch('http://localhost:5000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await response.json();
  if (data.token) {
    localStorage.setItem('token', data.token);
  }
  return data;
};

// Get Profile
const getProfile = async () => {
  const token = localStorage.getItem('token');
  const response = await fetch('http://localhost:5000/api/auth/profile', {
    headers: { 'Authorization': `Bearer ${token}` },
  });
  return await response.json();
};

// Logout
const logout = () => {
  localStorage.removeItem('token');
};
```

## Protecting Payment Routes

To require authentication for payment operations, add the `authMiddleware` to your routes:

```javascript
import { authMiddleware } from './middleware/auth.js';

// Protected payment route
app.post("/create-payment", authMiddleware, async (req, res) => {
  // req.user contains userId and email
  const userId = req.user.userId;
  // ... rest of your payment logic
});
```

## Security Best Practices

1. **Change the JWT_SECRET**: Never use the default secret in production
2. **Use HTTPS**: Always serve your API over HTTPS in production
3. **Token Expiration**: Tokens expire after 7 days by default
4. **Password Requirements**: Minimum 6 characters (consider increasing)
5. **Rate Limiting**: Consider adding rate limiting to auth endpoints
6. **Input Validation**: Add more robust validation for production use

## Database Structure

Users are stored in `database.json`:
```json
{
  "users": [
    {
      "id": "user_1234567890_abc123",
      "name": "John Doe",
      "email": "john@example.com",
      "password": "$2a$10$hashedpassword...",
      "createdAt": "2025-03-28T10:00:00.000Z"
    }
  ],
  "orders": [],
  "transactions": []
}
```

## Testing

Start the server:
```bash
npm run dev
```

Test the endpoints using the examples above or tools like Postman/Insomnia.
