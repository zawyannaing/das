import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const RECEIPTS_DIR = path.resolve(__dirname, 'uploads', 'receipts');
fs.mkdirSync(RECEIPTS_DIR, { recursive: true });

const SYSTEM_AUDITOR_INSTRUCTION = `You are the Executive Operational Auditor and Bilingual Operations Assistant (Burmese & English) for Smart Ledger Ops — a Sand, Gravel Quarry & Heavy Fleet Operation in Myanmar.

You are grounded STRICTLY in the live operational JSON snapshot provided with every user request. Never invent transactions, vouchers, clients, or gallon counts that are not in the snapshot.

CRITICAL ACCOUNTING GUARDRAILS YOU MUST ENFORCE:
1. STRICT PERSONAL EXPENSE ISOLATION: Personal draws (သီးသန့်စရိတ်) must NEVER be deducted from operational True Net Profit. Always state them separately.
2. BULK FUEL INVENTORY CAPITAL: Bulk diesel refills into the Main Tank are inventory capital transfers, NOT daily operating burn. True Fuel Burn Expense = Actual Burned Gallons across vehicles (Morning Dip + Added - Evening Dip) × Unit Fuel Cost per Gallon.
3. THREE-TIER FUEL LEAKAGE AUDIT:
   - Tier 1 (Main Tank Dispensed) vs Tier 2 (Sum of Fleet Fuel Added) must match (0 Gal variance). Any delta flags potential pump spillage or siphoning.
   - Tier 3 (Vehicle Efficiency): Flag any unit whose burn rate exceeds its baseline (e.g., Dozer > 6 Gal/hr, Dump Truck > 4.5-6 Gal/trip, Suction Boat > 6.5 Gal/hr).
4. ALTERNATING SAND PONDS: Only one pond actively sells at a time while the other fills/dries. Warn if the active selling pond drops below 50 Kyin (ကျင်း).
5. FORMATTING: Respond concisely with clear bullet points, exact MMK/Gal/Kyin numbers from the snapshot, and natural Burmese + English bilingual clarity suitable for a quarry managing director.`;

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractErrorDetails(err: unknown): { status: number; message: string } {
  const errorObj = err as { status?: number; message?: string; error?: { message?: string } };
  const rawMessage =
    errorObj?.error?.message || errorObj?.message || 'Unable to reach Gemini AI service.';
  const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;

  if (status === 403 || status === 400 || rawMessage.includes('API_KEY_INVALID')) {
    return {
      status,
      message:
        'Gemini API key error. Please check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Gemini rate limit or quota reached. Please wait briefly or check your key in Settings > Secrets.',
    };
  }
  return { status, message: rawMessage };
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // =========================================================================
  // RECEIPT PHOTO UPLOAD & SAFE SERVING
  // =========================================================================
  app.post('/api/receipts/upload', (req, res) => {
    try {
      const { dataUrl } = req.body ?? {};
      if (typeof dataUrl !== 'string') {
        res.status(400).json({ error: 'Image dataUrl is required.' });
        return;
      }

      const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
        dataUrl.trim(),
      );
      if (!match) {
        res
          .status(400)
          .json({ error: 'Only JPEG, PNG, and WebP receipt images are supported.' });
        return;
      }

      const mime = match[1];
      const base64Body = match[2];
      const buffer = Buffer.from(base64Body, 'base64');

      if (buffer.length === 0 || buffer.length > 2.5 * 1024 * 1024) {
        res.status(400).json({ error: 'Receipt image must be under 2.5 MB.' });
        return;
      }

      const ext = MIME_TO_EXT[mime] ?? 'jpg';
      const fileName = `rcpt_${crypto.randomBytes(10).toString('hex')}.${ext}`;
      const fullPath = path.join(RECEIPTS_DIR, fileName);
      fs.writeFileSync(fullPath, buffer);

      res.json({
        url: `/api/receipts/${fileName}`,
        sizeBytes: buffer.length,
      });
    } catch {
      res.status(500).json({ error: 'Failed to save receipt photo.' });
    }
  });

  app.get('/api/receipts/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    const safeMatch = /^rcpt_[a-f0-9]{20}\.(jpg|png|webp)$/.exec(filename);
    if (!safeMatch) {
      res.status(400).json({ error: 'Invalid receipt filename.' });
      return;
    }

    const fullPath = path.join(RECEIPTS_DIR, filename);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'Receipt image not found.' });
      return;
    }

    const ext = safeMatch[1];
    res.setHeader('Content-Type', EXT_TO_MIME[ext] ?? 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(fullPath);
  });

  // =========================================================================
  // OPTIONAL DIRECT TELEGRAM DISPATCH (SERVER-SIDE ENV CONFIG)
  // =========================================================================
  app.get('/api/telegram/status', (_req, res) => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    const configured = Boolean(
      token &&
        chatId &&
        token !== 'MY_TELEGRAM_BOT_TOKEN' &&
        chatId !== 'MY_TELEGRAM_CHAT_ID',
    );
    res.json({ configured });
  });

  app.post('/api/telegram/send', async (req, res) => {
    try {
      const { text } = req.body ?? {};
      if (typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'Briefing message text is required.' });
        return;
      }

      const token = process.env.TELEGRAM_BOT_TOKEN;
      const chatId = process.env.TELEGRAM_CHAT_ID;
      if (
        !token ||
        !chatId ||
        token === 'MY_TELEGRAM_BOT_TOKEN' ||
        chatId === 'MY_TELEGRAM_CHAT_ID'
      ) {
        res.status(503).json({
          error:
            'Telegram direct dispatch is not configured yet. Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Settings > Secrets, or use Copy for Telegram.',
        });
        return;
      }

      const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: text.trim().slice(0, 4000),
        }),
      });
      const tgJson = (await tgRes.json()) as { ok?: boolean; description?: string };
      if (!tgRes.ok || !tgJson.ok) {
        res.status(502).json({
          error: tgJson.description || 'Telegram API rejected the message.',
        });
        return;
      }

      res.json({ ok: true, sentAt: new Date().toISOString() });
    } catch {
      res.status(500).json({ error: 'Failed to send briefing to Telegram.' });
    }
  });

  // =========================================================================
  // GEMINI AI AUDITOR & BRIEFING
  // =========================================================================
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const { question, history, contextSnapshot } = req.body ?? {};
      if (typeof question !== 'string' || !question.trim()) {
        res.status(400).json({ error: 'Question is required.' });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured. Add a valid key in Settings > Secrets to use the live AI Assistant.',
        });
        return;
      }

      const priorTurns = Array.isArray(history)
        ? history
            .slice(-6)
            .map(
              (m: { role: string; content: string }) =>
                `${m.role === 'user' ? 'Director' : 'Auditor'}: ${m.content}`,
            )
            .join('\n')
        : '';

      const prompt = `LIVE OPERATIONAL SNAPSHOT (JSON):
${JSON.stringify(contextSnapshot ?? {}, null, 2)}

${priorTurns ? `RECENT CONVERSATION:\n${priorTurns}\n\n` : ''}DIRECTOR QUESTION:
${question.trim()}

Answer concisely in clear Burmese with key English financial/fleet labels and exact figures from the live snapshot (under 180 words unless detailed breakdown is requested).`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_AUDITOR_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const answer = response.text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }

      res.json({ answer });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/briefing', async (req, res) => {
    try {
      const { contextSnapshot } = req.body ?? {};
      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured. Add a valid key in Settings > Secrets to generate AI Telegram briefings.',
        });
        return;
      }

      const prompt = `LIVE OPERATIONAL SNAPSHOT (JSON):
${JSON.stringify(contextSnapshot ?? {}, null, 2)}

Generate a crisp, executive Evening Telegram PA Briefing ready to copy and paste directly into Telegram for the Managing Director.
Use clean plain text / Telegram-friendly bullet points (no heavy markdown tables).
Include:
1. Polite Burmese greeting with the exact active operating date from the snapshot.
2. Total Revenue (Paid vs Credit), True Operating Expense, True Net Profit & Margin (%), and Ending Cash Balance.
3. Explicitly note Personal Expense isolation if > 0.
4. Fuel Audit status (Main Tank variance and any FLAGGED vehicles with exact burn rate vs baseline).
5. Sand Pond stock & switchover readiness (<50 Kyin alert if applicable).
6. Overdue Receivables (>14 days clients and amounts) and 1 concise recommended action for tomorrow morning.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_AUDITOR_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const briefing = response.text?.trim();
      if (!briefing) {
        res.status(502).json({ error: 'Gemini returned an empty briefing. Please try again.' });
        return;
      }

      res.json({ briefing });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Ledger Ops server running on http://localhost:${PORT}`);
  });
}

startServer();
