# 🚀 Deployment Guide – Render

## Problem Fixed
The original error **"Could not resolve entry module 'index.html'"** was caused by:
1. Missing `vite.config.js` with proper library entry point
2. No `src/main.jsx` entry file
3. Vite expecting an HTML entry point instead of a library build

This has been corrected in the updated files.

---

## Step 1: Prepare Your Repository

1. Replace your files with the corrected versions:
   - `vite.config.js` ← Updated with IIFE library config
   - `src/main.jsx` ← New entry point
   - `widget-loader.js` ← Updated loader
   - `server.js` ← Updated Express server
   - `package.json` ← Updated scripts
   - `.env.example` ← Template (copy to `.env`)

2. **Do NOT commit `.env`** to Git. Create `.env` locally:
   ```bash
   cp .env.example .env
   # Edit .env with your OpenAI API key
   ```

3. Push to GitHub (ignore `.env`):
   ```bash
   git add .
   git commit -m "Fix: Vite build configuration for Render deployment"
   git push origin main
   ```

---

## Step 2: Deploy on Render

### Option A: Connect GitHub (Recommended)
1. Go to **render.com** → Sign in
2. Click **"New +"** → **"Web Service"**
3. Connect your GitHub repository
4. Configure:
   - **Name:** `aicx-widget-server`
   - **Runtime:** `Node`
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Plan:** Free (or higher for production)

### Option B: Use render.yaml
If you have `render.yaml` in your repo root:
1. Push the code to GitHub
2. Render will auto-detect `render.yaml`
3. Click "Deploy" and it will use the config

### Option C: Manual Setup
1. Create a new Web Service
2. Set environment variables in Render dashboard:
   ```
   OPENAI_API_KEY = sk-your-key-here
   NODE_ENV = production
   COMPANY_NAME = Your Company
   OPENAI_MODEL = gpt-4o
   ALLOWED_ORIGINS = https://your-domain.com
   ```

---

## Step 3: Configure Environment Variables

In Render dashboard, set these **Environment Variables**:

| Key | Value | Required |
|-----|-------|----------|
| `OPENAI_API_KEY` | Your OpenAI API key | ✅ Yes |
| `NODE_ENV` | `production` | ✅ Yes |
| `PORT` | `3001` | Auto (do not set) |
| `OPENAI_MODEL` | `gpt-4o` or `gpt-4-turbo` | Optional |
| `COMPANY_NAME` | Your company name | Optional |
| `ALLOWED_ORIGINS` | Comma-separated domains: `https://example.com,https://app.example.com` | Optional |

---

## Step 4: Monitor the Build

Render will:
1. Clone your repo
2. Run `npm install` → installs dependencies
3. Run `npm run build` → builds the widget bundle to `dist/widget.bundle.js`
4. Run `npm start` → starts the Express server

You should see output like:
```
✓ 0 modules transformed.
✓ built in 4.52s

╔════════════════════════════════════════════╗
║       🤖 AI-CX Widget Server Ready        ║
╚════════════════════════════════════════════╝

📍 Server: https://your-app.onrender.com
📡 Chat API: POST /api/chat
...
```

---

## Step 5: Test the Widget

Once deployed, you'll get a URL like: `https://aicx-widget-server.onrender.com`

Test the widget on any website:
```html
<script 
  src="https://aicx-widget-server.onrender.com/widget-loader.js"
  data-api-url="https://aicx-widget-server.onrender.com"
  data-company-name="Acme Corp"
  data-primary-color="#6C63FF"
/>
```

Or test the API:
```bash
curl -X POST https://aicx-widget-server.onrender.com/api/chat \
  -H "Content-Type: application/json" \
  -d '{"history":[{"role":"user","content":"Hello"}]}'
```

---

## Troubleshooting

### Build fails with "Could not resolve entry module"
- ✅ **Fixed:** Updated `vite.config.js` with proper `lib.entry` path
- Ensure `src/main.jsx` exists

### "OPENAI_API_KEY is not set"
- Add it to Render's Environment Variables
- Restart the deployment

### "Cannot GET /widget.bundle.js"
- Run `npm run build` locally to check for build errors
- Ensure `dist/widget.bundle.js` is created
- Check Render build logs

### CORS errors when embedding
- Set `ALLOWED_ORIGINS` to your website domain(s)
- Example: `https://mysite.com,https://www.mysite.com`

### Rate limiting blocks requests
- Free tier has generous limits (30 chats/5min, 5 complaints/hour)
- Disable in development with `NODE_ENV=development`

---

## Production Checklist

- [ ] Set `NODE_ENV=production` on Render
- [ ] Set exact `ALLOWED_ORIGINS` (not `*`)
- [ ] Rotate `OPENAI_API_KEY` periodically
- [ ] Monitor OpenAI usage & costs in your account
- [ ] Implement complaint storage (PostgreSQL via Prisma)
- [ ] Add JWT/API key auth to `GET /api/complaints`
- [ ] Set up Slack/email notifications for new complaints
- [ ] Enable HTTPS only (Render does this automatically)

---

## Next Steps

### Add Database (PostgreSQL)
```bash
npm install @prisma/client
npm install -D prisma
npx prisma init
```

Then in Render:
1. Create a PostgreSQL database
2. Get connection string
3. Set `DATABASE_URL` environment variable
4. Update `server.js` to use Prisma

### Add Slack Notifications
```javascript
// In server.js, after registering a complaint:
await fetch(process.env.SLACK_WEBHOOK_URL, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    text: `🎫 New ticket ${ticketId} from ${email}\n${issue}`,
  }),
});
```

---

## Support

- 📚 Render Docs: https://render.com/docs
- 🤖 OpenAI Docs: https://platform.openai.com/docs
- 💬 Need help? Check your Render deployment logs
