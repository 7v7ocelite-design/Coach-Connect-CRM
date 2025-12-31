// @ts-nocheck
import express, { type Request, Response, NextFunction } from "express";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import Stripe from 'stripe';
import { WebhookHandlers } from "./webhookHandlers";
import crypto from "crypto";
import { storage } from "./storage";
import XLSX from "xlsx";
import { readFileSync, existsSync } from "fs";
import { type InsertCoach } from "@shared/schema";
import pg from "pg";
import { startCoachingNewsJob } from './jobs/coaching-news-job';

const app = express();
const httpServer = createServer(app);

declare module "express-session" {
  interface SessionData {
    userId?: string;
    adminId?: string;
    isAdmin?: boolean;
  }
}

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

async function seedCoachesIfEmpty() {
  try {
    const coaches = await storage.getCoaches();
    if (coaches.length > 0) {
      console.log(`[seed] Database already has ${coaches.length} coaches, skipping seed`);
      return;
    }

    console.log('[seed] Database is empty, importing coaches from Excel...');
    
    const excelPath = "attached_assets/New_College_Coaches_Report-2025-12-11-10-18-53_1765484183501.xlsx";
    if (!existsSync(excelPath)) {
      console.warn('[seed] Excel file not found, skipping seed');
      return;
    }

    const buffer = readFileSync(excelPath);
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as any[][];

    const results = { added: 0, skipped: 0, errors: 0 };

    for (let i = 9; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length < 5) continue;

      const name = row[1]?.toString().trim();
      const school = row[4]?.toString().trim();
      const division = row[5]?.toString().trim() || "FBS";
      const phone = row[6]?.toString().trim() || null;
      const position = row[7]?.toString().trim() || "Staff";
      const twitter = row[8]?.toString().trim() || null;
      const email = row[9]?.toString().trim() || null;

      if (!name || !school || name.toUpperCase().includes('SUBTOTAL') || name.toUpperCase().includes('TOTAL')) {
        results.skipped++;
        continue;
      }

      const cleanTwitter = twitter ? twitter.split('\r\n')[0].replace('(Follows)', '').trim() : null;

      try {
        const coachData: InsertCoach = {
          name,
          school,
          division,
          position,
          email: email || null,
          phone: phone || null,
          twitter: cleanTwitter,
          isPremium: true,
          priority: "Medium",
          followUps: 0,
          conference: null,
          notes: null,
        };

        await storage.createCoach(coachData);
        results.added++;

        if (results.added % 100 === 0) {
          console.log(`[seed] Progress: ${results.added} coaches added...`);
        }
      } catch (err: any) {
        if (err.message?.includes('duplicate') || err.code === '23505') {
          results.skipped++;
        } else {
          results.errors++;
        }
      }
    }

    console.log(`[seed] Import complete! Added: ${results.added}, Skipped: ${results.skipped}, Errors: ${results.errors}`);
  } catch (error) {
    console.error('[seed] Failed to seed coaches:', error);
  }
}

async function initStripe() {
  const databaseUrl = process.env.DATABASE_URL;
  const host = databaseUrl ? new URL(databaseUrl).hostname : "(missing)";
  console.log('[BOOT] DATABASE_URL present =', Boolean(databaseUrl));
  console.log('[BOOT] DB host =', host);
  
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  console.log('[BOOT] STRIPE_SECRET_KEY present =', Boolean(stripeSecretKey));
  
  if (!stripeSecretKey) {
    console.warn('[STRIPE] STRIPE_SECRET_KEY not set - checkout will not work');
    return;
  }

  try {
    const stripe = new Stripe(stripeSecretKey);
    const balance = await stripe.balance.retrieve();
    console.log('[STRIPE] Connection verified - currency:', balance.available[0]?.currency || 'usd');
  } catch (error: any) {
    console.error('[STRIPE] Failed to verify connection:', error?.message || error);
  }
}

(async () => {
  // Add immediate health check endpoint FIRST (before any expensive operations)
  // This ensures deployments can pass health checks quickly
  app.get('/health', (_req, res) => {
    res.status(200).send('OK');
  });
  
  // Also respond to root with a quick health check for deployment systems
  app.get('/', (req, res, next) => {
    // If it's a health check (no accept header for HTML), respond immediately
    const acceptHeader = req.headers.accept || '';
    if (!acceptHeader.includes('text/html')) {
      return res.status(200).send('OK');
    }
    // Otherwise, let it fall through to the static file serving
    next();
  });

  // Main Stripe webhook endpoint
  app.post(
    '/api/stripe/webhook',
    express.raw({ type: 'application/json' }),
    async (req, res) => {
      const sig = req.headers['stripe-signature'];
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

      if (!sig) {
        console.error('[WEBHOOK] Missing stripe-signature header');
        return res.status(400).send('Webhook Error: Missing stripe-signature');
      }

      if (!webhookSecret) {
        console.error('[WEBHOOK] STRIPE_WEBHOOK_SECRET not configured');
        return res.status(500).send('Webhook Error: Webhook secret not configured');
      }

      try {
        if (!Buffer.isBuffer(req.body)) {
          console.error('[WEBHOOK] req.body is not a Buffer');
          return res.status(500).send('Webhook Error: Invalid body');
        }

        const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
        if (!stripeSecretKey) {
          return res.status(500).send('Webhook Error: Stripe not configured');
        }

        const stripe = new Stripe(stripeSecretKey);
        const signature = Array.isArray(sig) ? sig[0] : sig;
        const event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
        
        console.log('[WEBHOOK] Event received:', event.type);

        await WebhookHandlers.handleStripeEvent(event);

        res.json({ received: true });
      } catch (error: any) {
        console.error('[WEBHOOK] Error:', error.message);
        res.status(400).send(`Webhook Error: ${error.message}`);
      }
    }
  );

  app.use(
    express.json({
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    }),
  );

  app.use(express.urlencoded({ extended: false }));

  // Trust proxy for production (needed for secure cookies behind reverse proxy)
  if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }

  // Session middleware with PostgreSQL storage for persistence across restarts
  const PgSession = connectPgSimple(session);
  const pgPool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
  });
  
  app.use(session({
    store: new PgSession({
      pool: pgPool,
      tableName: 'user_sessions',
      createTableIfMissing: true,
    }),
    secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
  }));

  app.use((req, res, next) => {
    const start = Date.now();
    const path = req.path;
    let capturedJsonResponse: Record<string, any> | undefined = undefined;

    const originalResJson = res.json;
    res.json = function (bodyJson, ...args) {
      capturedJsonResponse = bodyJson;
      return originalResJson.apply(res, [bodyJson, ...args]);
    };

    res.on("finish", () => {
      const duration = Date.now() - start;
      if (path.startsWith("/api")) {
        let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
        if (capturedJsonResponse) {
          logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
        }

        log(logLine);
      }
    });

    next();
  });

  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  const port = parseInt(process.env.PORT || "5000", 10);
  
  console.log(`[startup] Starting server on port ${port}...`);
  console.log(`[startup] NODE_ENV: ${process.env.NODE_ENV}`);
  
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    async () => {
      log(`serving on port ${port}`);
      console.log(`[startup] Server successfully listening on 0.0.0.0:${port}`);
      
      // Run expensive initialization AFTER server is listening
      // This allows health checks to pass immediately
      try {
        await initStripe();
        await seedCoachesIfEmpty();
        
        // Start the Intel Scheduler for background jobs (Twitter, News, AI processing)
        const { startScheduler } = await import('./services/intel-scheduler');
        startScheduler();
        console.log('[startup] Intel Scheduler started (every 15 minutes)');
        
        // Start Coaching News Job (scans for coaching changes every 6 hours)
        startCoachingNewsJob();
        console.log('[startup] Coaching News Job started (every 6 hours)');
        
        console.log(`[startup] Initialization complete`);
      } catch (error) {
        console.error('[startup] Initialization error:', error);
      }
    },
  );
})();