/**
 * server.js – AI-CX Backend Server
 * Express + OpenAI GPT-4o + Rate Limiting
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { OpenAI } = require('openai');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

// ─── Initialize ───────────────────────────────────────────────────────────
const app = express();
const PORT = process.env.PORT || 3001;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o';
const COMPANY_NAME = process.env.COMPANY_NAME || 'Support';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:3001').split(',');

if (!OPENAI_API_KEY) {
  console.error('❌ Error: OPENAI_API_KEY is not set in .env');
  process.exit(1);
}

const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

// ─── Middleware ───────────────────────────────────────────────────────────
app.use(helmet());
app.use(morgan('combined'));
app.use(express.json({ limit: '1mb' }));

// CORS configuration
const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || ALLOWED_ORIGINS.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('CORS not allowed'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};
app.use(cors(corsOptions));

// Rate limiting
const chatLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 30, // 30 requests per window
  message: 'Too many chat requests, please wait before sending more messages.',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => process.env.NODE_ENV !== 'production',
});

const complaintLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 requests per hour
  message: 'Too many complaints submitted, please wait before submitting another.',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => process.env.NODE_ENV !== 'production',
});

// ─── In-memory storage (replace with DB in production) ──────────────────────
const complaints = [];

// ─── System Prompt ─────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are Aria, a professional and empathetic AI customer support assistant for ${COMPANY_NAME}.

Your responsibilities:
1. Answer customer questions about orders, products, shipping, and returns
2. Be warm, helpful, and professional
3. If the customer expresses frustration or a complaint, respond with empathy
4. Detect customer intent and respond with JSON containing: message, intent, confidence, suggestedActions

Intent Detection:
- "general" – Normal question, provide helpful response
- "complaint" – Customer is unhappy, offer to register formal complaint
- "human" – Customer explicitly wants to talk to a human

Response format:
Always respond with a JSON object:
{
  "message": "Your friendly response here",
  "intent": "general|complaint|human",
  "confidence": 0.95,
  "suggestedActions": ["Action 1", "Action 2"]
}

Be concise, empathetic, and solution-oriented. If you don't know something, offer to escalate.`;

// ─── API Routes ───────────────────────────────────────────────────────────

/**
 * POST /api/chat
 * Send a message and receive AI response with intent detection
 */
app.post('/api/chat', chatLimiter, async (req, res) => {
  try {
    const { history = [] } = req.body;

    // Validate input
    if (!Array.isArray(history) || history.length === 0) {
      return res.status(400).json({ error: 'Invalid message history' });
    }

    const lastMessage = history[history.length - 1];
    if (!lastMessage.content || typeof lastMessage.content !== 'string') {
      return res.status(400).json({ error: 'Invalid message content' });
    }

    // Cap message length
    if (lastMessage.content.length > 2000) {
      return res.status(400).json({ error: 'Message too long (max 2000 characters)' });
    }

    // Call OpenAI API
    const response = await openai.messages.create({
      model: OPENAI_MODEL,
      max_tokens: 500,
      system: SYSTEM_PROMPT,
      messages: history.map((msg) => ({
        role: msg.role,
        content: msg.content,
      })),
    });

    const aiResponse = response.content[0]?.text || 'I apologize, I could not process that.';

    // Attempt to parse JSON response (with fallback)
    let parsedResponse = {
      message: aiResponse,
      intent: 'general',
      confidence: 0.8,
      suggestedActions: [],
    };

    try {
      parsedResponse = JSON.parse(aiResponse);
    } catch {
      // If response is not JSON, treat as general message
      parsedResponse.message = aiResponse;
    }

    res.json({
      ...parsedResponse,
      usage: {
        promptTokens: response.usage?.input_tokens || 0,
        completionTokens: response.usage?.output_tokens || 0,
        totalTokens: response.usage?.input_tokens + response.usage?.output_tokens || 0,
      },
    });
  } catch (error) {
    console.error('[Chat API Error]', error.message);
    res.status(500).json({
      error: 'Failed to process request',
      message: 'Please try again later.',
    });
  }
});

/**
 * POST /api/complaint
 * Register a support ticket
 */
app.post('/api/complaint', complaintLimiter, (req, res) => {
  try {
    const { name, email, issue } = req.body;

    // Validate input
    if (!name || !email || !issue) {
      return res.status(400).json({ error: 'Missing required fields: name, email, issue' });
    }

    if (name.length > 100 || issue.length > 2000) {
      return res.status(400).json({ error: 'Input too long' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email address' });
    }

    // Create ticket
    const ticketId = `TKT-${uuidv4().substring(0, 8).toUpperCase()}`;
    const complaint = {
      ticketId,
      name: name.trim(),
      email: email.trim(),
      issue: issue.trim(),
      createdAt: new Date().toISOString(),
      status: 'open',
    };

    complaints.push(complaint);

    console.log(`[New Ticket] ${ticketId} from ${email}`);

    // TODO: In production, integrate with Zendesk, email service, Slack, etc.

    res.status(201).json({
      success: true,
      ticketId,
      message: `Your complaint has been registered. We will contact ${email} within 24 hours.`,
      estimatedResponseTime: '24 hours',
    });
  } catch (error) {
    console.error('[Complaint API Error]', error.message);
    res.status(500).json({
      error: 'Failed to register complaint',
      message: 'Please try again later.',
    });
  }
});

/**
 * GET /api/complaints
 * List all complaints (admin endpoint)
 * ⚠️ Protect with JWT/API key in production
 */
app.get('/api/complaints', (req, res) => {
  // TODO: Add authentication middleware
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({ error: 'Endpoint requires authentication' });
  }
  res.json({ complaints, count: complaints.length });
});

// ─── Static Files (Serve widget bundle and loader) ────────────────────────
app.use(express.static('dist'));
app.use(express.static('.'));

// Serve widget-loader.js
app.get('/widget-loader.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'widget-loader.js'));
});

// Serve widget bundle
app.get('/widget.bundle.js', (req, res) => {
  const bundlePath = path.join(__dirname, 'dist', 'widget.bundle.js');
  res.setHeader('Content-Type', 'application/javascript');
  res.sendFile(bundlePath, (err) => {
    if (err) {
      console.error('[Bundle Serve Error]', err.message);
      res.status(404).json({ error: 'Widget bundle not found. Run `npm run build` first.' });
    }
  });
});

// ─── Health Check ─────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── 404 Handler ──────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// ─── Error Handler ────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[Server Error]', err.message);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'production' ? 'Please try again later.' : err.message,
  });
});

// ─── Start Server ─────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════╗
║       🤖 AI-CX Widget Server Ready        ║
╚════════════════════════════════════════════╝

📍 Server: http://localhost:${PORT}
📡 Chat API: POST ${PORT}/api/chat
🎫 Complaint API: POST ${PORT}/api/complaint
📊 Admin: GET ${PORT}/api/complaints (dev only)
🏥 Health: GET ${PORT}/health

Embed on your site with:
<script src="http://localhost:${PORT}/widget-loader.js" data-api-url="http://localhost:${PORT}" />

Environment:
- NODE_ENV: ${process.env.NODE_ENV || 'development'}
- OPENAI_MODEL: ${OPENAI_MODEL}
- COMPANY_NAME: ${COMPANY_NAME}
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  process.exit(0);
});
