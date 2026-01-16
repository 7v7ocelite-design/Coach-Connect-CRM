// @ts-nocheck
import type { Express, Request, Response, NextFunction } from "express";
import rateLimit from "express-rate-limit";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import { eq, and, or, like, ilike, desc, inArray, gte, sql, isNotNull } from "drizzle-orm";
import {
  insertCoachSchema,
  insertCoachingChangeSchema,
  insertRosterOpportunitySchema,
  insertOpportunityAlertSchema,
  type InsertCoach,
  type Coach,
  coachingNews,
  aiAgentLogs,
  twitterRawTweets,
  twitterMonitoredAccounts,
  intelExtractions,
  userProfiles,
  userWatchlist,
  schools,
  coaches,
  depthChartPlayers,
  users,
  playerLeads,
  savedCoaches,
  adminNotes,
  adminActions,
  userNotifications,
  coachInteractions,
  pageViews,
} from "@shared/schema";
import multer from "multer";
import { parse } from "csv-parse/sync";
import ExcelJS from "exceljs";
import Papa from "papaparse";
import Anthropic from "@anthropic-ai/sdk";
import { getStripeClient, getStripePublishableKey } from "./stripeClient";
import { PORTAL_KNOWLEDGE } from "./portal-knowledge";
import { ApifyClient } from "apify-client";
import { sportsDataService } from "./sportsdata-service";
import * as cheerio from "cheerio";
import crypto from "crypto";
import { promisify } from "util";
import Parser from "rss-parser";
import {
  findPotentialDuplicates,
  mergeCoachRecords,
  detectCoachingMove,
  handleCoachingMove,
} from "./services/coach-dedup";
// Extend Express Request type for passport
declare global {
  namespace Express {
    interface Request {
      isAuthenticated?: () => boolean;
      user?: any;
    }
  }
}
import NodeCache from "node-cache";
import { google } from "googleapis";

// Helper to create OAuth client for user Gmail
const createUserOAuth2Client = () => {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${process.env.APP_URL || 'https://cfbportal.live'}/api/auth/gmail/callback`
  );
};

// RSS Parser and Cache for Portal News
const rssParser = new Parser();
const newsCache = new NodeCache({ stdTTL: 900 }); // 15 min cache

// Helper function to clean school names - remove polluted text from Green Book parsing
function cleanSchoolName(name: string | null | undefined): string {
  if (!name) return "";
  const stopWords = [
    "Nickname",
    "Level Of Play",
    "Conference",
    "Colors",
    "NCAA",
    "NAIA",
    "Address",
  ];
  let cleaned = name;
  for (const word of stopWords) {
    const idx = cleaned.indexOf(word);
    if (idx > 0) {
      cleaned = cleaned.substring(0, idx).trim();
    }
  }
  return cleaned;
}

// RSS Feeds by Division - Focus on Transfer Portal, Coaching Changes, NIL
const RSS_FEEDS = {
  fbs: [
    {
      name: "ESPN CFB",
      url: "https://www.espn.com/espn/rss/ncf/news",
      logo: "🏈",
      division: "FBS",
    },
    {
      name: "CBS Sports",
      url: "https://www.cbssports.com/rss/headlines/college-football/",
      logo: "📺",
      division: "FBS",
    },
    {
      name: "On3 NIL",
      url: "https://www.on3.com/nil/news/rss/",
      logo: "💰",
      division: "FBS",
    },
  ],
  fcs: [
    {
      name: "HERO Sports FCS",
      url: "https://herosports.com/fcs/feed/",
      logo: "🦸",
      division: "FCS",
    },
    {
      name: "FCS Football",
      url: "https://www.fcsfootball.com/feed/",
      logo: "🏟️",
      division: "FCS",
    },
    {
      name: "Stats Perform FCS",
      url: "https://www.statsperform.com/rss/fcs-football/",
      logo: "📊",
      division: "FCS",
    },
  ],
  d2: [
    {
      name: "D2Football",
      url: "https://www.d2football.com/feed/",
      logo: "🏆",
      division: "D2",
    },
    {
      name: "NCAA D2",
      url: "https://www.ncaa.com/news/football/d2/rss.xml",
      logo: "🎖️",
      division: "D2",
    },
  ],
  d3: [
    {
      name: "D3football",
      url: "https://www.d3football.com/rss.xml",
      logo: "🎓",
      division: "D3",
    },
    {
      name: "NCAA D3",
      url: "https://www.ncaa.com/news/football/d3/rss.xml",
      logo: "📚",
      division: "D3",
    },
  ],
};

// Keywords to filter for relevant transfer portal / coaching / NIL news
const PORTAL_KEYWORDS = [
  "transfer",
  "portal",
  "commit",
  "decommit",
  "flip",
  "enters",
  "coach",
  "hire",
  "hired",
  "fired",
  "firing",
  "coaching change",
  "new head coach",
  "nil",
  "name image likeness",
  "collective",
  "deal",
  "recruit",
  "recruiting",
  "offer",
  "visit",
  "signing",
  "departure",
  "leaves",
  "leaving",
  "exit",
  "announce",
];

function isRelevantArticle(title: string, snippet: string): boolean {
  const text = `${title} ${snippet}`.toLowerCase();
  return PORTAL_KEYWORDS.some((keyword) => text.includes(keyword));
}

// ===== RATE LIMITING CONFIGURATION =====

// Strict rate limiting for authentication endpoints (prevent brute force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per 15 minutes per IP
  message: {
    error: "Too many authentication attempts. Please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Strict rate limiting for coaches endpoint (prevent scraping)
const coachesLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 requests per minute per IP
  message: { error: "Too many requests. Please slow down." },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiting for AI chat endpoint (expensive API calls)
const chatLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 messages per minute per IP
  message: { error: "Too many chat messages. Please wait a moment." },
  standardHeaders: true,
  legacyHeaders: false,
});

const upload = multer({ storage: multer.memoryStorage() });

// ===== SMART SEARCH MAPPINGS =====

// State name to abbreviation mapping
const STATE_MAP: Record<string, string> = {
  alabama: "AL",
  alaska: "AK",
  arizona: "AZ",
  arkansas: "AR",
  california: "CA",
  colorado: "CO",
  connecticut: "CT",
  delaware: "DE",
  florida: "FL",
  georgia: "GA",
  hawaii: "HI",
  idaho: "ID",
  illinois: "IL",
  indiana: "IN",
  iowa: "IA",
  kansas: "KS",
  kentucky: "KY",
  louisiana: "LA",
  maine: "ME",
  maryland: "MD",
  massachusetts: "MA",
  michigan: "MI",
  minnesota: "MN",
  mississippi: "MS",
  missouri: "MO",
  montana: "MT",
  nebraska: "NE",
  nevada: "NV",
  "new hampshire": "NH",
  "new jersey": "NJ",
  "new mexico": "NM",
  "new york": "NY",
  "north carolina": "NC",
  "north dakota": "ND",
  ohio: "OH",
  oklahoma: "OK",
  oregon: "OR",
  pennsylvania: "PA",
  "rhode island": "RI",
  "south carolina": "SC",
  "south dakota": "SD",
  tennessee: "TN",
  texas: "TX",
  utah: "UT",
  vermont: "VT",
  virginia: "VA",
  washington: "WA",
  "west virginia": "WV",
  wisconsin: "WI",
  wyoming: "WY",
};

// Abbreviation to state name mapping (reverse)
const ABBREV_TO_STATE: Record<string, string> = Object.fromEntries(
  Object.entries(STATE_MAP).map(([name, abbrev]) => [
    abbrev.toLowerCase(),
    name,
  ]),
);

// Division aliases
const DIVISION_ALIASES: Record<string, string[]> = {
  d1: ["FBS", "FCS"],
  "d-1": ["FBS", "FCS"],
  "division 1": ["FBS", "FCS"],
  "division i": ["FBS", "FCS"],
  di: ["FBS", "FCS"],
  d2: ["D2", "Division II", "DII"],
  "d-2": ["D2", "Division II", "DII"],
  "division 2": ["D2", "Division II", "DII"],
  "division ii": ["D2", "Division II", "DII"],
  dii: ["D2", "Division II", "DII"],
  d3: ["D3", "Division III", "DIII"],
  "d-3": ["D3", "Division III", "DIII"],
  "division 3": ["D3", "Division III", "DIII"],
  "division iii": ["D3", "Division III", "DIII"],
  diii: ["D3", "Division III", "DIII"],
  fbs: ["FBS"],
  fcs: ["FCS"],
  naia: ["NAIA"],
};

// Helper function to normalize state input
function normalizeState(input: string): string | null {
  const lower = input.toLowerCase().trim();
  if (STATE_MAP[lower]) return STATE_MAP[lower];
  if (lower.length === 2 && ABBREV_TO_STATE[lower]) return lower.toUpperCase();
  return null;
}

// Helper function to get division matches
function getDivisionMatches(input: string): string[] {
  const lower = input.toLowerCase().trim();
  return DIVISION_ALIASES[lower] || [];
}

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

const scryptAsync = promisify(crypto.scrypt);

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${derivedKey.toString("hex")}`;
}

async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const [salt, hash] = storedHash.split(":");
  if (!salt || !hash) return false;
  const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;
  const storedBuffer = Buffer.from(hash, "hex");
  return crypto.timingSafeEqual(derivedKey, storedBuffer);
}

function hashPasswordSync(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

// Admin authentication middleware
function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const isAdmin = req.session?.isAdmin === true || !!req.session?.adminId;

  if (isAdmin) {
    next();
  } else {
    console.log("[AUTH] Admin check failed:", {
      isAdmin: req.session?.isAdmin,
      adminId: req.session?.adminId,
      userId: req.session?.userId,
    });
    res.status(401).json({ error: "Admin authentication required" });
  }
}

// User authentication middleware (requires logged-in user or admin)
function requireUser(req: Request, res: Response, next: NextFunction) {
  if (req.session?.userId || req.session?.isAdmin) {
    next();
  } else {
    res.status(401).json({ error: "Authentication required" });
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express,
): Promise<Server> {
  // Database health check endpoint (secured - no internal details exposed)
  app.get("/api/health/db", async (req, res) => {
    try {
      const isHealthy = await storage.healthCheck();
      res.json({ ok: isHealthy });
    } catch {
      res.json({ ok: false });
    }
  });

  // Test database connection with details
  app.get("/api/test-db-connection", async (req, res) => {
    try {
      // Test 1: Check if we can query the coaches table
      const coaches = await storage.getCoaches({});
      const coachCount = coaches.length;

      // Test 2: Sample coaches
      const sampleCoaches = coaches.slice(0, 5).map((c) => {
        return {
          name: `${c.firstName} ${c.lastName}`,
          school: c.schoolName || "N/A",
          position: c.positionTitle || "N/A",
        };
      });

      // Test 3: Check if health check passes
      const healthOk = await storage.healthCheck();

      res.json({
        success: true,
        connection: "OK",
        tests: {
          coachCount: coachCount,
          sampleCoaches: sampleCoaches,
          healthCheck: healthOk,
        },
        message: "Database connection verified!",
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        connection: "FAILED",
        error: error.message,
        hint: "Check DATABASE_URL in Replit Secrets and Supabase connection settings",
      });
    }
  });

  // TEST: Google Search API
  app.get("/api/test/google-search", async (req, res) => {
    const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
    const GOOGLE_CX = process.env.GOOGLE_SEARCH_ENGINE_ID;

    console.log("API Key exists:", !!GOOGLE_API_KEY);
    console.log("API Key preview:", GOOGLE_API_KEY?.substring(0, 10) + "...");
    console.log("CX exists:", !!GOOGLE_CX);
    console.log("CX value:", GOOGLE_CX);

    if (!GOOGLE_API_KEY || !GOOGLE_CX) {
      return res.status(500).json({
        error: "Missing credentials",
        hasApiKey: !!GOOGLE_API_KEY,
        hasCX: !!GOOGLE_CX,
      });
    }

    try {
      const url = new URL("https://www.googleapis.com/customsearch/v1");
      url.searchParams.set("key", GOOGLE_API_KEY);
      url.searchParams.set("cx", GOOGLE_CX);
      url.searchParams.set("q", "Alabama football coach");
      url.searchParams.set("num", "3");

      const response = await fetch(url.toString());
      const data = await response.json();

      if (!response.ok) {
        return res.status(response.status).json({
          error: "Google API Error",
          details: data,
        });
      }

      res.json({
        success: true,
        resultCount: data.items?.length || 0,
        results: data.items?.slice(0, 3).map((item: any) => ({
          title: item.title,
          link: item.link,
        })),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // TEST: Twitter API
  app.get("/api/test/twitter", async (req, res) => {
    const BEARER_TOKEN = process.env.TWITTER_BEARER_TOKEN;

    console.log(
      "Bearer Token preview:",
      BEARER_TOKEN?.substring(0, 20) + "...",
    );

    if (!BEARER_TOKEN) {
      return res.status(500).json({
        error: "Missing TWITTER_BEARER_TOKEN in secrets",
      });
    }

    try {
      // Test: Get user by username
      const testHandle = "CoachPrime"; // Deion Sanders

      const response = await fetch(
        `https://api.twitter.com/2/users/by/username/${testHandle}?user.fields=description,public_metrics`,
        {
          headers: {
            Authorization: `Bearer ${BEARER_TOKEN}`,
          },
        },
      );

      const data = await response.json();

      console.log("Twitter API Status:", response.status);
      console.log("Twitter API Response:", JSON.stringify(data, null, 2));

      if (!response.ok) {
        return res.status(response.status).json({
          error: "Twitter API Error",
          status: response.status,
          details: data,
        });
      }

      res.json({
        success: true,
        user: data.data,
      });
    } catch (error: any) {
      console.error("Twitter test error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // ===== TWITTER INTEL ROUTES =====

  // Check Twitter configuration status
  app.get("/api/twitter/status", async (req, res) => {
    const { isTwitterConfigured, getMonitoredAccounts, getUnprocessedTweets } =
      await import("./services/twitter-service");

    const configured = isTwitterConfigured();
    let accountCount = 0;
    let unprocessedCount = 0;

    if (configured) {
      try {
        const accounts = await getMonitoredAccounts();
        const unprocessed = await getUnprocessedTweets(100);
        accountCount = accounts.length;
        unprocessedCount = unprocessed.length;
      } catch (e) {
        console.error("[Twitter] Error checking status:", e);
      }
    }

    res.json({
      configured,
      monitoredAccounts: accountCount,
      unprocessedTweets: unprocessedCount,
    });
  });

  // Get monitored Twitter accounts
  app.get("/api/twitter/accounts", requireAdmin, async (req, res) => {
    try {
      const { getMonitoredAccounts } = await import(
        "./services/twitter-service"
      );
      const accounts = await getMonitoredAccounts();
      res.json({ accounts });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Add a new monitored account
  app.post("/api/twitter/accounts", requireAdmin, async (req, res) => {
    try {
      const { username, displayName, accountType } = req.body;
      if (!username) {
        return res.status(400).json({ error: "Username is required" });
      }

      const { addMonitoredAccount } = await import(
        "./services/twitter-service"
      );
      const added = await addMonitoredAccount(
        username,
        displayName,
        accountType,
      );
      res.json({
        success: added,
        message: added ? "Account added" : "Account already exists",
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Delete a monitored account
  app.delete("/api/twitter/accounts/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { deleteMonitoredAccount } = await import(
        "./services/twitter-service"
      );
      const deleted = await deleteMonitoredAccount(id);
      res.json({ success: deleted });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Toggle account active status
  app.patch("/api/twitter/accounts/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { isActive } = req.body;
      const { toggleAccountActive } = await import(
        "./services/twitter-service"
      );
      const updated = await toggleAccountActive(id, isActive);
      res.json({ success: updated });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Fetch tweets from all monitored accounts
  app.post("/api/twitter/fetch", requireAdmin, async (req, res) => {
    try {
      const { fetchAllMonitoredAccounts, isTwitterConfigured } = await import(
        "./services/twitter-service"
      );

      if (!isTwitterConfigured()) {
        return res.status(400).json({
          error: "Twitter API not configured. Please set TWITTER_BEARER_TOKEN.",
        });
      }

      const results = await fetchAllMonitoredAccounts();
      const totalTweets = results.reduce((sum, r) => sum + r.count, 0);

      res.json({
        success: true,
        results,
        totalNewTweets: totalTweets,
        message: `Fetched ${totalTweets} new tweets from ${results.length} accounts`,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get unprocessed tweets
  app.get("/api/twitter/tweets/unprocessed", requireAdmin, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const { getUnprocessedTweets } = await import(
        "./services/twitter-service"
      );
      const tweets = await getUnprocessedTweets(limit);
      res.json({ tweets });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Mark tweet as processed
  app.post(
    "/api/twitter/tweets/:id/process",
    requireAdmin,
    async (req, res) => {
      try {
        const { id } = req.params;
        const { isRelevant, notes } = req.body;

        const { markTweetProcessed } = await import(
          "./services/twitter-service"
        );
        await markTweetProcessed(id, isRelevant, notes);

        res.json({ success: true });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // ===== USER ACTIVITY STATS ROUTES =====

  // Get user activity stats
  app.get("/api/user/activity-stats", async (req, res) => {
    const userId =
      req.session?.userId ||
      (req.session?.isAdmin ? req.session?.adminId : null);

    if (!userId) {
      return res.json({ viewedCount: 0, savedCount: 0, contactedCount: 0 });
    }

    try {
      const { userActivityStats } = await import("@shared/schema");

      const stats = await db
        .select()
        .from(userActivityStats)
        .where(eq(userActivityStats.userId, userId))
        .limit(1);

      if (stats[0]) {
        return res.json({
          viewedCount: stats[0].viewedCount || 0,
          savedCount: stats[0].savedCount || 0,
          contactedCount: stats[0].contactedCount || 0,
        });
      }

      return res.json({ viewedCount: 0, savedCount: 0, contactedCount: 0 });
    } catch (error: any) {
      console.error("Activity stats error:", error);
      return res.json({ viewedCount: 0, savedCount: 0, contactedCount: 0 });
    }
  });

  // Track coach view
  app.post("/api/user/track-view/:coachId", async (req, res) => {
    const userId =
      req.session?.userId ||
      (req.session?.isAdmin ? req.session?.adminId : null);

    if (!userId) {
      return res.json({ success: false });
    }

    try {
      const { userActivityStats } = await import("@shared/schema");
      const { coachId } = req.params;

      const existing = await db
        .select()
        .from(userActivityStats)
        .where(eq(userActivityStats.userId, userId))
        .limit(1);

      if (existing[0]) {
        const viewedIds = (existing[0].viewedCoachIds as string[]) || [];
        if (!viewedIds.includes(coachId)) {
          await db
            .update(userActivityStats)
            .set({
              viewedCount: (existing[0].viewedCount || 0) + 1,
              viewedCoachIds: [...viewedIds, coachId],
              updatedAt: new Date(),
            })
            .where(eq(userActivityStats.userId, userId));
        }
      } else {
        await db.insert(userActivityStats).values({
          userId,
          viewedCount: 1,
          savedCount: 0,
          contactedCount: 0,
          viewedCoachIds: [coachId],
          contactedCoachIds: [],
        });
      }

      return res.json({ success: true });
    } catch (error: any) {
      console.error("Track view error:", error);
      return res.json({ success: false });
    }
  });

  // Track coach contact
  app.post("/api/user/track-contact/:coachId", async (req, res) => {
    const userId =
      req.session?.userId ||
      (req.session?.isAdmin ? req.session?.adminId : null);

    if (!userId) {
      return res.json({ success: false });
    }

    try {
      const { userActivityStats } = await import("@shared/schema");
      const { coachId } = req.params;

      const existing = await db
        .select()
        .from(userActivityStats)
        .where(eq(userActivityStats.userId, userId))
        .limit(1);

      if (existing[0]) {
        const contactedIds = (existing[0].contactedCoachIds as string[]) || [];
        if (!contactedIds.includes(coachId)) {
          await db
            .update(userActivityStats)
            .set({
              contactedCount: (existing[0].contactedCount || 0) + 1,
              contactedCoachIds: [...contactedIds, coachId],
              updatedAt: new Date(),
            })
            .where(eq(userActivityStats.userId, userId));
        }
      } else {
        await db.insert(userActivityStats).values({
          userId,
          viewedCount: 0,
          savedCount: 0,
          contactedCount: 1,
          viewedCoachIds: [],
          contactedCoachIds: [coachId],
        });
      }

      return res.json({ success: true });
    } catch (error: any) {
      console.error("Track contact error:", error);
      return res.json({ success: false });
    }
  });

  // Update saved count (called when saving/unsaving)
  app.post("/api/user/update-saved-count", async (req, res) => {
    const userId =
      req.session?.userId ||
      (req.session?.isAdmin ? req.session?.adminId : null);

    if (!userId) {
      return res.json({ success: false });
    }

    try {
      const { userActivityStats } = await import("@shared/schema");
      const { delta } = req.body; // +1 or -1

      const existing = await db
        .select()
        .from(userActivityStats)
        .where(eq(userActivityStats.userId, userId))
        .limit(1);

      if (existing[0]) {
        const newCount = Math.max(0, (existing[0].savedCount || 0) + delta);
        await db
          .update(userActivityStats)
          .set({ savedCount: newCount, updatedAt: new Date() })
          .where(eq(userActivityStats.userId, userId));
      } else if (delta > 0) {
        await db.insert(userActivityStats).values({
          userId,
          viewedCount: 0,
          savedCount: delta,
          contactedCount: 0,
          viewedCoachIds: [],
          contactedCoachIds: [],
        });
      }

      return res.json({ success: true });
    } catch (error: any) {
      console.error("Update saved count error:", error);
      return res.json({ success: false });
    }
  });

  // ===== COACH TWEETS & NEWS ROUTES =====

  // Get tweets for a specific coach by Twitter handle
  app.get("/api/coaches/tweets/:handle", async (req, res) => {
    const { handle } = req.params;

    try {
      const { coachTweetsCache } = await import("@shared/schema");

      // Check cache first
      const cached = await db
        .select()
        .from(coachTweetsCache)
        .where(eq(coachTweetsCache.twitterHandle, handle.toLowerCase()))
        .limit(1);

      if (cached[0] && new Date(cached[0].expiresAt) > new Date()) {
        return res.json({ tweets: cached[0].tweets, cached: true });
      }

      // Fetch from Twitter API
      const TWITTER_BEARER = process.env.TWITTER_BEARER_TOKEN;
      if (!TWITTER_BEARER) {
        return res.json({ tweets: [], error: "Twitter API not configured" });
      }

      // Get user ID from handle
      const userRes = await fetch(
        `https://api.twitter.com/2/users/by/username/${handle.replace("@", "")}`,
        { headers: { Authorization: `Bearer ${TWITTER_BEARER}` } },
      );

      if (!userRes.ok) {
        return res.json({ tweets: [], error: "User not found" });
      }

      const userData = await userRes.json();
      const userId = userData.data?.id;

      if (!userId) {
        return res.json({ tweets: [] });
      }

      // Get recent tweets
      const tweetsRes = await fetch(
        `https://api.twitter.com/2/users/${userId}/tweets?max_results=5&tweet.fields=created_at,public_metrics`,
        { headers: { Authorization: `Bearer ${TWITTER_BEARER}` } },
      );

      const tweetsData = await tweetsRes.json();
      const tweets = tweetsData.data || [];

      // Cache the results
      await db
        .insert(coachTweetsCache)
        .values({
          twitterHandle: handle.toLowerCase(),
          tweets: tweets,
          fetchedAt: new Date(),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
        })
        .onConflictDoUpdate({
          target: coachTweetsCache.twitterHandle,
          set: {
            tweets: tweets,
            fetchedAt: new Date(),
            expiresAt: new Date(Date.now() + 60 * 60 * 1000),
          },
        });

      return res.json({ tweets, cached: false });
    } catch (error: any) {
      console.error("Twitter fetch error:", error);
      return res.json({ tweets: [], error: "Failed to fetch tweets" });
    }
  });

  // Get news for a specific coach/school
  app.get("/api/coaches/news", async (req, res) => {
    const { coach, school } = req.query;

    if (!coach || !school) {
      return res.json({ news: [] });
    }

    try {
      const { coachNewsCache } = await import("@shared/schema");

      // Check cache first
      const cached = await db
        .select()
        .from(coachNewsCache)
        .where(eq(coachNewsCache.schoolName, school as string))
        .limit(1);

      if (cached[0] && new Date(cached[0].expiresAt) > new Date()) {
        return res.json({ news: cached[0].newsItems, cached: true });
      }

      // Fetch from Google Search API
      const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
      const SEARCH_ENGINE_ID = process.env.GOOGLE_SEARCH_ENGINE_ID;

      if (!GOOGLE_API_KEY || !SEARCH_ENGINE_ID) {
        return res.json({ news: [], error: "Google API not configured" });
      }

      const query = `${coach} ${school} football`;
      const searchUrl = `https://www.googleapis.com/customsearch/v1?key=${GOOGLE_API_KEY}&cx=${SEARCH_ENGINE_ID}&q=${encodeURIComponent(query)}&num=5&dateRestrict=m3`;

      const searchRes = await fetch(searchUrl);
      const searchData = await searchRes.json();

      const news = (searchData.items || []).map((item: any) => ({
        title: item.title,
        url: item.link,
        snippet: item.snippet,
        source: new URL(item.link).hostname.replace("www.", ""),
        date: item.pagemap?.metatags?.[0]?.["article:published_time"] || null,
      }));

      // Cache the results
      await db
        .insert(coachNewsCache)
        .values({
          schoolName: school as string,
          newsItems: news,
          fetchedAt: new Date(),
          expiresAt: new Date(Date.now() + 6 * 60 * 60 * 1000), // 6 hours
        })
        .onConflictDoUpdate({
          target: coachNewsCache.schoolName,
          set: {
            newsItems: news,
            fetchedAt: new Date(),
            expiresAt: new Date(Date.now() + 6 * 60 * 60 * 1000),
          },
        });

      return res.json({ news, cached: false });
    } catch (error: any) {
      console.error("News fetch error:", error);
      return res.json({ news: [], error: "Failed to fetch news" });
    }
  });

  // ===== AI INTEL PARSER ROUTES =====

  // Process unprocessed tweets with AI
  app.post("/api/intel/process", requireAdmin, async (req, res) => {
    try {
      const limit = parseInt(req.body.limit) || 10;
      const { processUnprocessedTweets } = await import(
        "./services/ai-intel-parser"
      );
      const results = await processUnprocessedTweets(limit);
      res.json({ success: true, results });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get pending intel extractions for review
  app.get("/api/intel/pending", requireAdmin, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      const { getPendingIntelExtractions } = await import(
        "./services/ai-intel-parser"
      );
      const extractions = await getPendingIntelExtractions(limit);
      res.json({ extractions });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Approve an intel extraction
  app.post("/api/intel/:id/approve", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const adminId = req.session?.adminId || "admin";
      const { approveIntelExtraction } = await import(
        "./services/ai-intel-parser"
      );
      await approveIntelExtraction(id, adminId);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Reject an intel extraction
  app.post("/api/intel/:id/reject", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const adminId = req.session?.adminId || "admin";
      const { rejectIntelExtraction } = await import(
        "./services/ai-intel-parser"
      );
      await rejectIntelExtraction(id, adminId);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ===== KEYWORD SEARCH ROUTES =====

  // Get available search keywords
  app.get("/api/intel/keywords", async (req, res) => {
    const { PORTAL_KEYWORDS, COACHING_KEYWORDS } = await import(
      "./services/twitter-service"
    );
    res.json({
      portal: PORTAL_KEYWORDS,
      coaching: COACHING_KEYWORDS,
    });
  });

  // Fetch tweets by portal keywords
  app.post("/api/intel/search/portal", requireAdmin, async (req, res) => {
    try {
      const { fetchPortalKeywordTweets, isTwitterConfigured } = await import(
        "./services/twitter-service"
      );

      if (!isTwitterConfigured()) {
        return res.status(400).json({
          error: "Twitter API not configured. Please set TWITTER_BEARER_TOKEN.",
        });
      }

      const count = await fetchPortalKeywordTweets();
      res.json({
        success: true,
        tweetsFound: count,
        message: `Found ${count} new portal-related tweets`,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Fetch tweets by coaching keywords
  app.post("/api/intel/search/coaching", requireAdmin, async (req, res) => {
    try {
      const { fetchCoachingKeywordTweets, isTwitterConfigured } = await import(
        "./services/twitter-service"
      );

      if (!isTwitterConfigured()) {
        return res.status(400).json({
          error: "Twitter API not configured. Please set TWITTER_BEARER_TOKEN.",
        });
      }

      const count = await fetchCoachingKeywordTweets();
      res.json({
        success: true,
        tweetsFound: count,
        message: `Found ${count} new coaching-related tweets`,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Run full keyword search (both portal and coaching)
  app.post("/api/intel/search/all", requireAdmin, async (req, res) => {
    try {
      const {
        fetchPortalKeywordTweets,
        fetchCoachingKeywordTweets,
        isTwitterConfigured,
      } = await import("./services/twitter-service");

      if (!isTwitterConfigured()) {
        return res.status(400).json({
          error: "Twitter API not configured. Please set TWITTER_BEARER_TOKEN.",
        });
      }

      const portalCount = await fetchPortalKeywordTweets();
      const coachingCount = await fetchCoachingKeywordTweets();

      res.json({
        success: true,
        portalTweets: portalCount,
        coachingTweets: coachingCount,
        totalTweets: portalCount + coachingCount,
        message: `Found ${portalCount + coachingCount} new tweets (${portalCount} portal, ${coachingCount} coaching)`,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get credibility info for an account
  app.get("/api/intel/credibility/:username", async (req, res) => {
    try {
      const { username } = req.params;
      const { getCredibilityScore, getCredibilityBadge } = await import(
        "./services/credibility-scoring"
      );
      const credibility = getCredibilityScore(username);
      const badge = getCredibilityBadge(credibility);
      res.json({ ...credibility, badge });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get opportunity inference for a position
  app.get("/api/intel/opportunities/:position", async (req, res) => {
    try {
      const { position } = req.params;
      const { inferOpportunities, getOpportunityBadge } = await import(
        "./services/opportunity-inference"
      );
      const opportunity = inferOpportunities(position);
      if (opportunity) {
        const badge = getOpportunityBadge(opportunity);
        res.json({ ...opportunity, badge });
      } else {
        res.json({
          positions: [],
          opportunityLevel: null,
          reason: "No opportunities inferred for this position",
        });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ===== TRANSFER PORTAL BOT ROUTES =====

  // Create a new chat session
  app.post("/api/chat/sessions", async (req, res) => {
    try {
      const { createChatSession } = await import(
        "./services/transfer-portal-bot"
      );
      const userId = req.session?.userId || null;
      const sessionId = await createChatSession(userId);
      res.json({ success: true, sessionId });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get user's chat sessions
  app.get("/api/chat/sessions", async (req, res) => {
    try {
      const userId = req.session?.userId;
      if (!userId) {
        return res.json({ sessions: [] });
      }
      const { getUserSessions } = await import(
        "./services/transfer-portal-bot"
      );
      const sessions = await getUserSessions(userId);
      res.json({ sessions });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get chat history for a session
  app.get("/api/chat/sessions/:sessionId/messages", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const { getChatHistory } = await import("./services/transfer-portal-bot");
      const messages = await getChatHistory(sessionId);
      res.json({ messages });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Send a message to the bot
  app.post("/api/chat/sessions/:sessionId/messages", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const { message } = req.body;

      if (!message || typeof message !== "string") {
        return res.status(400).json({ error: "Message is required" });
      }

      const { sendMessage } = await import("./services/transfer-portal-bot");
      const userId = req.session?.userId;
      const response = await sendMessage(sessionId, message, userId);
      res.json(response);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Delete a chat session
  app.delete("/api/chat/sessions/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const { deleteSession } = await import("./services/transfer-portal-bot");
      const deleted = await deleteSession(sessionId);
      res.json({ success: deleted });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ===== INTEL SCHEDULER ROUTES =====

  // Get scheduler status
  app.get("/api/intel/scheduler/status", requireAdmin, async (req, res) => {
    try {
      const { getSchedulerStatus } = await import("./services/intel-scheduler");
      const status = getSchedulerStatus();
      res.json({ success: true, ...status });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Start the scheduler
  app.post("/api/intel/scheduler/start", requireAdmin, async (req, res) => {
    try {
      const { startScheduler } = await import("./services/intel-scheduler");
      startScheduler();
      res.json({ success: true, message: "Scheduler started" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Stop the scheduler
  app.post("/api/intel/scheduler/stop", requireAdmin, async (req, res) => {
    try {
      const { stopScheduler } = await import("./services/intel-scheduler");
      stopScheduler();
      res.json({ success: true, message: "Scheduler stopped" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Run one cycle manually
  app.post("/api/intel/scheduler/run-now", requireAdmin, async (req, res) => {
    try {
      const { runIntelCycle } = await import("./services/intel-scheduler");
      const results = await runIntelCycle();
      res.json({ success: true, results });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ===== GOOGLE SEARCH ROUTES =====

  // Search for coach Twitter handle
  app.post(
    "/api/google/search/coach-twitter",
    requireAdmin,
    async (req, res) => {
      try {
        const { coachName, schoolName } = req.body;
        if (!coachName || !schoolName) {
          return res
            .status(400)
            .json({ error: "coachName and schoolName required" });
        }
        const { googleSearch } = await import("./services/google-search");
        if (!googleSearch.isConfigured()) {
          return res
            .status(400)
            .json({ error: "Google Search API not configured" });
        }
        const result = await googleSearch.findCoachTwitter(
          coachName,
          schoolName,
        );
        res.json(result);
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // Search for coach email
  app.post("/api/google/search/coach-email", requireAdmin, async (req, res) => {
    try {
      const { coachName, schoolName } = req.body;
      if (!coachName || !schoolName) {
        return res
          .status(400)
          .json({ error: "coachName and schoolName required" });
      }
      const { googleSearch } = await import("./services/google-search");
      if (!googleSearch.isConfigured()) {
        return res
          .status(400)
          .json({ error: "Google Search API not configured" });
      }
      const result = await googleSearch.findCoachEmail(coachName, schoolName);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Search for school staff page
  app.get(
    "/api/google/search/staff-page/:schoolName",
    requireAdmin,
    async (req, res) => {
      try {
        const { schoolName } = req.params;
        const { googleSearch } = await import("./services/google-search");
        if (!googleSearch.isConfigured()) {
          return res
            .status(400)
            .json({ error: "Google Search API not configured" });
        }
        const url = await googleSearch.findSchoolStaffPage(schoolName);
        res.json({ url });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // Search coaching news
  app.get(
    "/api/google/search/coaching-news",
    requireAdmin,
    async (req, res) => {
      try {
        const schoolName = req.query.school as string | undefined;
        const { googleSearch } = await import("./services/google-search");
        if (!googleSearch.isConfigured()) {
          return res
            .status(400)
            .json({ error: "Google Search API not configured" });
        }
        const results = await googleSearch.searchCoachingNews(schoolName);
        res.json({ results });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // ===== GMAIL API ROUTES =====

  // Get Gmail OAuth URL (primary endpoint)
  app.get("/api/gmail/auth-url", async (req, res) => {
    try {
      const { gmailService } = await import("./services/gmail");
      if (!gmailService.isConfigured()) {
        return res.status(400).json({ error: "Gmail API not configured" });
      }
      const url = gmailService.getAuthUrl();
      res.json({ url });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Initiate Google OAuth (Redirects to Google Consent Screen)
  app.get("/api/auth/google", async (req, res) => {
    try {
      // Ensure admin is logged in before linking Gmail
      if (!(req.session as any)?.isAdmin) {
        return res.redirect("/admin/login?error=auth_required");
      }
      
      const { gmailService } = await import("./services/gmail");
      if (!gmailService.isConfigured()) {
        return res.redirect("/admin/settings?error=gmail_not_configured");
      }
      
      // Generate the Google Auth URL and redirect the user immediately
      const url = gmailService.getAuthUrl();
      res.redirect(url);
    } catch (error: any) {
      console.error("[Gmail] OAuth URL error:", error);
      res.redirect("/admin/settings?error=oauth_init_failed");
    }
  });

  // Gmail OAuth callback
  app.get("/api/auth/google/callback", async (req, res) => {
    const { code } = req.query;

    if (!code || typeof code !== "string") {
      return res.redirect("/admin/settings?error=missing_code");
    }

    try {
      const { gmailService } = await import("./services/gmail");
      const tokens = await gmailService.getTokensFromCode(code);

      if (req.session) {
        (req.session as any).gmailAccessToken = tokens.accessToken;
        (req.session as any).gmailRefreshToken = tokens.refreshToken;
        (req.session as any).gmailConnected = true;
      }

      res.redirect("/admin/settings?gmail=connected");
    } catch (error) {
      console.error("[Gmail] OAuth error:", error);
      res.redirect("/admin/settings?error=oauth_failed");
    }
  });

  // Check Gmail connection status
  app.get("/api/gmail/status", (req, res) => {
    res.json({
      connected: (req.session as any)?.gmailConnected || false,
    });
  });

  // Send email via Gmail
  app.post("/api/gmail/send", async (req, res) => {
    try {
      const { to, subject, body } = req.body;

      if (!to || !subject || !body) {
        return res
          .status(400)
          .json({ error: "to, subject, and body required" });
      }

      const accessToken = (req.session as any)?.gmailAccessToken;
      if (!accessToken) {
        return res.status(401).json({ error: "Gmail not connected" });
      }

      const { gmailService } = await import("./services/gmail");
      const result = await gmailService.sendEmail(
        accessToken,
        to,
        subject,
        body,
      );

      if (result.success) {
        res.json({ success: true, messageId: result.messageId });
      } else {
        res.status(500).json({ error: result.error });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Disconnect Gmail
  app.post("/api/gmail/disconnect", (req, res) => {
    if (req.session) {
      delete (req.session as any).gmailAccessToken;
      delete (req.session as any).gmailRefreshToken;
      delete (req.session as any).gmailConnected;
    }
    res.json({ success: true });
  });

  // Test Gmail connection by sending a test email
  app.post("/api/gmail/test", async (req, res) => {
    try {
      const accessToken = (req.session as any)?.gmailAccessToken;
      if (!accessToken) {
        return res.json({ success: false, error: "Gmail not connected" });
      }

      const { gmailService } = await import("./services/gmail");
      const result = await gmailService.sendEmail(
        accessToken,
        "test@ocelitefootball.com",
        "CFB Pipeline - Gmail Test",
        "This is a test email from CFB Pipeline to verify Gmail integration is working correctly."
      );

      if (result.success) {
        res.json({ success: true, message: "Test email sent successfully!" });
      } else {
        res.json({ success: false, error: result.error || "Failed to send test email" });
      }
    } catch (error: any) {
      console.error("[Gmail] Test error:", error);
      res.json({ success: false, error: error.message });
    }
  });

  // ===== LIVE NEWS ROUTES =====

  // Get live news feed
  app.get("/api/news/live", async (req, res) => {
    const { division, limit } = req.query;

    try {
      const { liveNewsService } = await import("./services/live-news");
      const news = await liveNewsService.fetchLiveNews({
        division: division as string,
        limit: limit ? parseInt(limit as string) : 50,
      });

      res.json({ success: true, news });
    } catch (error: any) {
      console.error("[LiveNews] Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get live stats
  app.get("/api/news/stats", async (req, res) => {
    try {
      const { liveNewsService } = await import("./services/live-news");
      const stats = await liveNewsService.getLiveStats();
      res.json({ success: true, stats });
    } catch (error: any) {
      console.error("[LiveNews] Stats error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Refresh news (force fetch)
  app.post("/api/news/refresh", async (req, res) => {
    try {
      const { liveNewsService } = await import("./services/live-news");
      const news = await liveNewsService.fetchLiveNews({ limit: 100 });
      res.json({ success: true, count: news.length });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ===== AI NEWS INGESTION ROUTES =====

  // Get AI-processed news from database
  app.get("/api/news/ai", async (req, res) => {
    const { division, limit } = req.query;

    try {
      const { newsIngestionService } = await import(
        "./services/news-ingestion"
      );
      const news = await newsIngestionService.getLatestNews(
        division as string,
        limit ? parseInt(limit as string) : 50,
      );

      res.json({ success: true, news, count: news.length });
    } catch (error: any) {
      console.error("[AINews] Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Trigger full AI news ingestion (admin only)
  app.post("/api/news/ai/ingest", requireAdmin, async (req, res) => {
    try {
      const { newsIngestionService } = await import(
        "./services/news-ingestion"
      );
      const results = await newsIngestionService.ingestAll();

      res.json({
        success: true,
        message: "News ingestion completed",
        ...results,
      });
    } catch (error: any) {
      console.error("[AINews] Ingest error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Ingest FCS-specific news (admin only)
  app.post("/api/news/ai/ingest-fcs", requireAdmin, async (req, res) => {
    try {
      const { newsIngestionService } = await import(
        "./services/news-ingestion"
      );
      const results = await newsIngestionService.ingestFCS();

      res.json({
        success: true,
        message: "FCS news ingestion completed",
        ...results,
      });
    } catch (error: any) {
      console.error("[AINews] FCS ingest error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Clear news cache
  app.post("/api/news/ai/clear-cache", requireAdmin, async (req, res) => {
    try {
      const { newsIngestionService } = await import(
        "./services/news-ingestion"
      );
      newsIngestionService.clearCache();
      res.json({ success: true, message: "Cache cleared" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ===== ADMIN AUTH ROUTES =====

  // Check admin session status
  app.get("/api/admin/check", (req, res) => {
    console.log("[ADMIN CHECK] Session ID:", req.sessionID);
    console.log("[ADMIN CHECK] Session data:", {
      isAdmin: req.session?.isAdmin,
      adminId: req.session?.adminId,
    });
    res.json({
      isAdmin: req.session?.isAdmin || false,
      adminId: req.session?.adminId || null,
    });
  });

  // ============================================
  // FULL INTEGRATION AUDIT API
  // ============================================
  app.get("/api/admin/integrations-audit", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    const audit: any = {
      timestamp: new Date().toISOString(),
      integrations: {}
    };

    // 1. APIFY
    audit.integrations["apify"] = {
      name: "Apify (Web Scrapers)",
      configured: !!process.env.APIFY_API_TOKEN,
      token_preview: process.env.APIFY_API_TOKEN?.substring(0, 10) + "..." || "NOT SET",
      actors: {
        depth_charts: "ourlads-fbs-depth-charts",
        twitter_scraper: "twitter-scraper",
        coach_twitter: "coach-twitter-monitor"
      },
      webhook_endpoints: [
        "POST /api/automation/ingest-depth-charts",
        "POST /api/automation/twitter-leads"
      ],
      status: process.env.APIFY_API_TOKEN ? "✅ Configured" : "❌ Missing Token"
    };

    // 2. N8N
    audit.integrations["n8n"] = {
      name: "n8n (Workflow Automation)",
      configured: !!process.env.N8N_WEBHOOK_URL,
      webhook_url: process.env.N8N_WEBHOOK_URL ? "SET" : "NOT SET",
      expected_workflows: [
        "Twitter Lead Processing",
        "Coaching News Intelligence",
        "Coach Twitter Activity Monitor",
        "Depth Chart Signal Processing"
      ],
      status: process.env.N8N_WEBHOOK_URL ? "✅ Configured" : "⚠️ Optional"
    };

    // 3. TWITTER API
    const twitterConfigured = !!(
      process.env.TWITTER_BEARER_TOKEN ||
      (process.env.TWITTER_API_KEY && process.env.TWITTER_API_SECRET)
    );
    audit.integrations["twitter"] = {
      name: "Twitter API",
      configured: twitterConfigured,
      bearer_token: process.env.TWITTER_BEARER_TOKEN ? "✅ Set" : "❌ Missing",
      api_key: process.env.TWITTER_API_KEY ? "✅ Set" : "❌ Missing",
      api_secret: process.env.TWITTER_API_SECRET ? "✅ Set" : "❌ Missing",
      access_token: process.env.TWITTER_ACCESS_TOKEN ? "✅ Set" : "❌ Missing",
      access_secret: process.env.TWITTER_ACCESS_SECRET ? "✅ Set" : "❌ Missing",
      endpoints_using: [
        "GET /api/coaches/twitter-handles",
        "GET /api/twitter-signals",
        "POST /api/admin/scan-coach-movements"
      ],
      status: twitterConfigured ? "✅ Configured" : "❌ Missing Credentials"
    };

    // 4. GOOGLE SEARCH API
    const googleConfigured = !!(process.env.GOOGLE_API_KEY && process.env.GOOGLE_SEARCH_ENGINE_ID);
    audit.integrations["google_search"] = {
      name: "Google Custom Search API",
      configured: googleConfigured,
      api_key: process.env.GOOGLE_API_KEY ? "✅ Set" : "❌ Missing",
      search_engine_id: process.env.GOOGLE_SEARCH_ENGINE_ID ? "✅ Set" : "❌ Missing",
      endpoints_using: [
        "POST /api/admin/scan-coach-movements",
        "GET /api/news/coaching"
      ],
      status: googleConfigured ? "✅ Configured" : "❌ Missing Credentials"
    };

    // 5. GMAIL API
    const gmailConfigured = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
    const gmailConnected = !!(req.session as any)?.gmailAccessToken;
    audit.integrations["gmail"] = {
      name: "Gmail API (OAuth)",
      configured: gmailConfigured,
      client_id: process.env.GOOGLE_CLIENT_ID ? "✅ Set" : "❌ Missing",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ? "✅ Set" : "❌ Missing",
      oauth_connected: gmailConnected ? "✅ Active Session" : "❌ Not Connected",
      endpoints_using: [
        "GET /api/auth/google",
        "GET /api/auth/google/callback",
        "POST /api/gmail/send",
        "GET /api/gmail/status"
      ],
      status: gmailConnected ? "✅ Connected & Ready" : (gmailConfigured ? "⚠️ Configured but not connected" : "❌ Not Configured")
    };

    // 6. STRIPE
    const stripeConfigured = !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PUBLISHABLE_KEY);
    audit.integrations["stripe"] = {
      name: "Stripe Payments",
      configured: stripeConfigured,
      secret_key: process.env.STRIPE_SECRET_KEY ? "✅ Set" : "❌ Missing",
      publishable_key: process.env.STRIPE_PUBLISHABLE_KEY ? "✅ Set" : "❌ Missing",
      webhook_secret: process.env.STRIPE_WEBHOOK_SECRET ? "✅ Set" : "⚠️ Missing (webhooks won't work)",
      endpoints_using: [
        "POST /api/checkout",
        "POST /api/stripe-webhook",
        "GET /api/subscription/status"
      ],
      status: stripeConfigured ? "✅ Configured" : "❌ Missing Credentials"
    };

    // 7. DATABASE (PostgreSQL/Supabase)
    const dbConfigured = !!process.env.DATABASE_URL;
    let dbStatus = "❌ Not Configured";
    let dbSchoolCount = 0;
    if (dbConfigured) {
      try {
        const stats = await storage.getAdminStats();
        dbSchoolCount = stats.totalCoaches;
        dbStatus = "✅ Connected";
      } catch {
        dbStatus = "❌ Connection Failed";
      }
    }
    audit.integrations["database"] = {
      name: "PostgreSQL Database",
      configured: dbConfigured,
      host: process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL).hostname : "NOT SET",
      coaches_count: dbSchoolCount,
      status: dbStatus
    };

    // 8. ANTHROPIC CLAUDE AI
    const anthropicConfigured = !!process.env.ANTHROPIC_API_KEY;
    audit.integrations["anthropic"] = {
      name: "Anthropic Claude AI",
      configured: anthropicConfigured,
      api_key: process.env.ANTHROPIC_API_KEY ? "✅ Set" : "❌ Missing",
      endpoints_using: [
        "POST /api/ai/ask",
        "POST /api/ai/portal-advice",
        "POST /api/ai/school-fit",
        "POST /api/admin/gm-discovery/crawl"
      ],
      status: anthropicConfigured ? "✅ Configured" : "❌ Missing API Key"
    };

    // Summary
    const configured = Object.values(audit.integrations).filter((i: any) => i.configured).length;
    const total = Object.keys(audit.integrations).length;
    audit.summary = {
      configured_count: configured,
      total_count: total,
      health_score: `${Math.round((configured / total) * 100)}%`,
      critical_missing: Object.entries(audit.integrations)
        .filter(([_, v]: [string, any]) => !v.configured && v.status.includes("❌"))
        .map(([k, _]) => k)
    };

    res.json(audit);
  });

  // Admin system status endpoint - real-time service health
  app.get("/api/admin/system-status", (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    // Direct check of Replit Secrets (process.env)
    const status = {
      // Payment processing
      stripe: !!process.env.STRIPE_SECRET_KEY && !!process.env.STRIPE_PUBLISHABLE_KEY,
      
      // AI capabilities
      anthropic: !!process.env.ANTHROPIC_API_KEY || !!process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
      
      // Social media
      twitter: !!process.env.TWITTER_BEARER_TOKEN || (!!process.env.TWITTER_API_KEY && !!process.env.TWITTER_API_SECRET),
      
      // Search intelligence
      googleSearch: !!process.env.GOOGLE_API_KEY && !!process.env.GOOGLE_SEARCH_ENGINE_ID,
      
      // Gmail OAuth - TWO states: configured vs connected
      gmailConfig: !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET,
      gmailConnected: !!(req.session as any)?.gmailAccessToken,
      gmailEmail: (req.session as any)?.gmailEmail || null,
      
      // Web scraping
      apify: !!process.env.APIFY_API_TOKEN,
      
      // External database
      supabase: !!process.env.VITE_SUPABASE_URL || !!process.env.SUPABASE_URL,
      
      // Sports data (bonus)
      sportsData: !!process.env.SPORTSDATA_API_KEY,
      
      // Primary database - if this route runs, DB works
      database: true
    };

    console.log('[System Status] Check complete:', status);
    
    res.json({
      timestamp: new Date().toISOString(),
      ...status
    });
  });

  // Admin login
  app.post("/api/admin/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      console.log("[ADMIN LOGIN] Attempt for email:", email);

      if (!email || !password) {
        console.log("[ADMIN LOGIN] Missing email or password");
        return res
          .status(400)
          .json({ error: "Email and password are required" });
      }

      const admin = await storage.getAdminByEmail(email);
      console.log(
        "[ADMIN LOGIN] User found in database:",
        admin ? "YES" : "NO",
      );

      if (!admin) {
        console.log("[ADMIN LOGIN] No admin user found with this email");
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const hashedPassword = hashPasswordSync(password);
      console.log("[ADMIN LOGIN] Entered password hash:", hashedPassword);
      console.log("[ADMIN LOGIN] Stored password hash:", admin.password);
      console.log(
        "[ADMIN LOGIN] Password match:",
        admin.password === hashedPassword,
      );

      if (admin.password !== hashedPassword) {
        console.log("[ADMIN LOGIN] Password mismatch - rejecting login");
        return res.status(401).json({ error: "Invalid credentials" });
      }

      req.session.adminId = admin.id;
      req.session.userId = admin.id; // Also set userId so all endpoints work consistently
      req.session.isAdmin = true;

      // Explicitly save session before responding to ensure persistence
      req.session.save((saveErr) => {
        if (saveErr) {
          console.error("[ADMIN LOGIN] Session save error:", saveErr);
          return res.status(500).json({ error: "Failed to save session" });
        }
        console.log(
          "[ADMIN LOGIN] SUCCESS - Session saved, adminId:",
          admin.id,
        );
        res.json({ success: true, message: "Logged in successfully" });
      });
    } catch (error) {
      console.error("[ADMIN LOGIN] Error:", error);
      res.status(500).json({ error: "Login failed" });
    }
  });

  // Admin logout
  app.post("/api/admin/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Logout failed" });
      }
      res.json({ success: true, message: "Logged out successfully" });
    });
  });

  // GET /api/admin/duplicates - List potential duplicates
  app.get("/api/admin/duplicates", async (req, res) => {
    if (!req.session?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    try {
      const duplicates = await findPotentialDuplicates();
      return res.json({ duplicates });
    } catch (error) {
      console.error("[Admin] Error finding duplicates:", error);
      return res.status(500).json({ error: "Failed to find duplicates" });
    }
  });

  // POST /api/admin/merge-coaches - Merge duplicate coaches
  app.post("/api/admin/merge-coaches", async (req, res) => {
    if (!req.session?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    try {
      const { keepId, archiveIds } = req.body;

      if (!keepId || !archiveIds || !Array.isArray(archiveIds)) {
        return res
          .status(400)
          .json({ error: "keepId and archiveIds[] required" });
      }

      const result = await mergeCoachRecords(keepId, archiveIds);
      return res.json(result);
    } catch (error) {
      console.error("[Admin] Error merging coaches:", error);
      return res.status(500).json({ error: "Failed to merge coaches" });
    }
  });

  // POST /api/admin/coaches/:id/archive - Archive individual coach
  app.post("/api/admin/coaches/:id/archive", async (req, res) => {
    if (!req.session?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    try {
      const { id } = req.params;
      
      await db
        .update(coaches)
        .set({ isArchived: true, archivedAt: new Date() })
        .where(eq(coaches.id, id));
      
      return res.json({ success: true, archived: id });
    } catch (error) {
      console.error("[Admin] Error archiving coach:", error);
      return res.status(500).json({ error: "Failed to archive coach" });
    }
  });

  // POST /api/admin/batch-merge-duplicates - Merge ALL duplicate coaches at once
  app.post("/api/admin/batch-merge-duplicates", async (req, res) => {
    if (!req.session?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    try {
      const { batchMergeAllDuplicates } = await import(
        "./services/coach-dedup"
      );
      const result = await batchMergeAllDuplicates();
      return res.json(result);
    } catch (error) {
      console.error("[Admin] Error batch merging duplicates:", error);
      return res
        .status(500)
        .json({ error: "Failed to batch merge duplicates" });
    }
  });

  // Admin dashboard stats
  app.get("/api/admin/stats", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.isAdmin) {
        return res.status(401).json({ error: "Admin access required" });
      }

      const stats = await storage.getAdminStats();
      const monthlyRevenue = stats.paidSubscribers * 19.99;

      // Get database counts using raw SQL (tables exist in DB but may not all be in Drizzle schema)
      const { sql } = await import("drizzle-orm");
      const { db } = await import("./db");

      let totalCoaches = 0,
        totalSchools = 0,
        coachesAddedThisWeek = 0,
        portalEntriesThisWeek = 0;

      try {
        const coachResult = await db.execute(
          sql`SELECT COUNT(*) as count FROM staff_contacts`,
        );
        totalCoaches = Number((coachResult as any).rows?.[0]?.count || 0);
      } catch {}

      try {
        const schoolResult = await db.execute(
          sql`SELECT COUNT(*) as count FROM schools`,
        );
        totalSchools = Number((schoolResult as any).rows?.[0]?.count || 0);
      } catch {}

      try {
        const weeklyCoachResult = await db.execute(
          sql`SELECT COUNT(*) as count FROM staff_contacts WHERE created_at > NOW() - INTERVAL '7 days'`,
        );
        coachesAddedThisWeek = Number(
          (weeklyCoachResult as any).rows?.[0]?.count || 0,
        );
      } catch {}

      try {
        const weeklyPortalResult = await db.execute(
          sql`SELECT COUNT(*) as count FROM portal_entries WHERE created_at > NOW() - INTERVAL '7 days'`,
        );
        portalEntriesThisWeek = Number(
          (weeklyPortalResult as any).rows?.[0]?.count || 0,
        );
      } catch {}

      res.json({
        ...stats,
        monthlyRevenue,
        coachingAlerts: 0,
        totalCoaches,
        totalSchools,
        coachesAddedThisWeek,
        portalEntriesThisWeek,
      });
    } catch (error) {
      console.error("Error fetching admin stats:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  // Admin Dashboard Overview - comprehensive stats for command center
  app.get("/api/admin/stats/overview", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.isAdmin) {
        return res.status(401).json({ error: "Admin access required" });
      }

      const { sql } = await import("drizzle-orm");
      const { db } = await import("./db");
      const { users, playerLeads, coachInteractions, savedCoaches } =
        await import("@shared/schema");

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Total users
      let totalUsers = 0;
      let newUsersToday = 0;
      let activeSubscriptions = 0;
      try {
        const totalResult = await db.execute(
          sql`SELECT COUNT(*) as count FROM users`,
        );
        totalUsers = Number((totalResult as any).rows?.[0]?.count || 0);

        const todayResult = await db.execute(
          sql`SELECT COUNT(*) as count FROM users WHERE created_at >= ${today.toISOString()}`,
        );
        newUsersToday = Number((todayResult as any).rows?.[0]?.count || 0);

        const subsResult = await db.execute(
          sql`SELECT COUNT(*) as count FROM users WHERE subscription_status = 'active'`,
        );
        activeSubscriptions = Number((subsResult as any).rows?.[0]?.count || 0);
      } catch (e) {
        console.error("[Dashboard] Users query error:", e);
      }

      // New leads today
      let newLeadsToday = 0;
      try {
        const leadsResult = await db.execute(
          sql`SELECT COUNT(*) as count FROM player_leads WHERE created_at >= ${today.toISOString()}`,
        );
        newLeadsToday = Number((leadsResult as any).rows?.[0]?.count || 0);
      } catch (e) {
        console.error("[Dashboard] Leads query error:", e);
      }

      // Admin actions today (coach interactions)
      let adminActionsToday = 0;
      try {
        const actionsResult = await db.execute(
          sql`SELECT COUNT(*) as count FROM coach_interactions WHERE created_at >= ${today.toISOString()}`,
        );
        adminActionsToday = Number(
          (actionsResult as any).rows?.[0]?.count || 0,
        );
      } catch (e) {
        console.error("[Dashboard] Actions query error:", e);
      }

      // MRR estimate ($19.99 per active subscriber)
      const mrrEstimate = activeSubscriptions * 19.99;

      // Recent activity (last 5 user signups or lead conversions)
      let recentActivity: any[] = [];
      try {
        const activityResult = await db.execute(sql`
          SELECT id, name, email, created_at, 'signup' as type 
          FROM users 
          ORDER BY created_at DESC 
          LIMIT 5
        `);
        recentActivity = ((activityResult as any).rows || []).map((r: any) => ({
          id: r.id,
          type: "signup",
          name: r.name || r.email?.split("@")[0] || "User",
          timestamp: r.created_at,
        }));
      } catch (e) {
        console.error("[Dashboard] Activity query error:", e);
      }

      // Concierge queue (users with active subscriptions but no board items)
      let conciergeQueue: any[] = [];
      try {
        const queueResult = await db.execute(sql`
          SELECT u.id as user_id, u.name as user_name, u.email, u.created_at,
            (SELECT COUNT(*) FROM saved_coaches WHERE user_id = u.id) as board_count
          FROM users u
          WHERE u.subscription_status = 'active'
          ORDER BY u.created_at DESC
          LIMIT 10
        `);
        conciergeQueue = ((queueResult as any).rows || []).map((r: any) => ({
          userId: r.user_id,
          userName: r.user_name || r.email?.split("@")[0] || "User",
          email: r.email,
          createdAt: r.created_at,
          hasBoard: Number(r.board_count || 0) > 0,
        }));
      } catch (e) {
        console.error("[Dashboard] Concierge query error:", e);
      }

      // System health check
      const systemHealth = {
        database: true, // We're here so DB is working
        twitter: false, // Will be checked via Twitter service
        stripe: false, // Will be checked via Stripe service
      };

      try {
        // Check if Stripe is configured
        if (process.env.STRIPE_SECRET_KEY) {
          systemHealth.stripe = true;
        }
        // Check Twitter (simplified - just check if token exists)
        if (process.env.TWITTER_BEARER_TOKEN) {
          systemHealth.twitter = true;
        }
      } catch (e) {
        console.error("[Dashboard] Health check error:", e);
      }

      res.json({
        totalUsers,
        newUsersToday,
        activeSubscriptions,
        newLeadsToday,
        adminActionsToday,
        mrrEstimate,
        recentActivity,
        conciergeQueue,
        systemHealth,
      });
    } catch (error) {
      console.error("Error fetching dashboard overview:", error);
      res.status(500).json({ error: "Failed to fetch dashboard overview" });
    }
  });

  // Add portal entry
  app.post("/api/portal/entries", requireAdmin, async (req, res) => {
    try {
      const { sql } = await import("drizzle-orm");
      const { db } = await import("./db");
      const {
        playerName,
        position,
        fromSchool,
        toSchool,
        sourceTweetId,
        sourceIntelId,
        notes,
      } = req.body;

      if (!playerName || !fromSchool) {
        return res
          .status(400)
          .json({ error: "Player name and from school are required" });
      }

      await db.execute(sql`
        INSERT INTO portal_entries (player_name, position, from_school, to_school, source_tweet_id, source_intel_id, notes)
        VALUES (${playerName}, ${position || null}, ${fromSchool}, ${toSchool || null}, ${sourceTweetId || null}, ${sourceIntelId || null}, ${notes || null})
      `);

      res.json({ success: true, message: "Portal entry created" });
    } catch (error) {
      console.error("Error creating portal entry:", error);
      res.status(500).json({ error: "Failed to create portal entry" });
    }
  });

  // Portal stats
  app.get("/api/portal/stats", requireAdmin, async (req, res) => {
    try {
      const { sql } = await import("drizzle-orm");
      const { db } = await import("./db");

      let schoolsLosing: any[] = [];
      let recentEntries: any[] = [];

      try {
        // Get schools losing most players in last 7 days
        const schoolsResult = await db.execute(sql`
          SELECT from_school, COUNT(*) as loss_count 
          FROM portal_entries 
          WHERE created_at > NOW() - INTERVAL '7 days' 
          GROUP BY from_school 
          ORDER BY loss_count DESC 
          LIMIT 10
        `);
        schoolsLosing = ((schoolsResult as any).rows || []).map((r: any) => ({
          fromSchool: r.from_school,
          lossCount: Number(r.loss_count),
        }));
      } catch {}

      try {
        // Get recent portal entries
        const entriesResult = await db.execute(sql`
          SELECT id, player_name, position, from_school, to_school, status, created_at 
          FROM portal_entries 
          ORDER BY created_at DESC 
          LIMIT 20
        `);
        recentEntries = ((entriesResult as any).rows || []).map((r: any) => ({
          id: r.id,
          playerName: r.player_name,
          position: r.position,
          fromSchool: r.from_school,
          toSchool: r.to_school,
          status: r.status,
          createdAt: r.created_at,
        }));
      } catch {}

      res.json({
        schoolsLosing,
        recentEntries,
      });
    } catch (error) {
      console.error("Error fetching portal stats:", error);
      res.status(500).json({
        error: "Failed to fetch portal stats",
        schoolsLosing: [],
        recentEntries: [],
      });
    }
  });

  // Portal Activity - public endpoint for portal tracker page
  // Queries intel_extractions where extractionType = 'player_transfer'
  app.get("/api/portal/activity", async (req, res) => {
    try {
      const { sql } = await import("drizzle-orm");
      const { db } = await import("./db");

      const { days = "30", conference, position } = req.query;
      const daysNum = parseInt(days as string) || 30;
      const conferenceFilter =
        conference && conference !== "all" ? (conference as string) : null;
      const positionFilter =
        position && position !== "all" ? (position as string) : null;

      let schoolLosses: any[] = [];
      let recentEntries: any[] = [];
      let positionTotals: any[] = [];
      let conferences: string[] = [];

      // Get available conferences
      try {
        const confResult = await db.execute(sql`
          SELECT DISTINCT s.conference 
          FROM schools s 
          WHERE s.conference IS NOT NULL AND s.conference != ''
          ORDER BY s.conference
        `);
        conferences = ((confResult as any).rows || [])
          .map((r: any) => r.conference)
          .filter(Boolean);
      } catch (err) {
        console.error("[Portal Activity] Error fetching conferences:", err);
      }

      try {
        // Schools losing players - join with schools for conference filtering
        let schoolsQuery;
        if (conferenceFilter) {
          schoolsQuery = sql`
            SELECT ie.from_school, ie.position, COUNT(*) as count
            FROM intel_extractions ie
            LEFT JOIN schools s ON LOWER(ie.from_school) = LOWER(s.name)
            WHERE ie.extraction_type = 'player_transfer'
              AND ie.status = 'approved'
              AND ie.from_school IS NOT NULL
              AND ie.created_at > NOW() - ${daysNum} * INTERVAL '1 day'
              AND s.conference = ${conferenceFilter}
            GROUP BY ie.from_school, ie.position
            ORDER BY ie.from_school, count DESC
          `;
        } else {
          schoolsQuery = sql`
            SELECT from_school, position, COUNT(*) as count
            FROM intel_extractions 
            WHERE extraction_type = 'player_transfer'
              AND status = 'approved'
              AND from_school IS NOT NULL
              AND created_at > NOW() - ${daysNum} * INTERVAL '1 day'
            GROUP BY from_school, position
            ORDER BY from_school, count DESC
          `;
        }
        const schoolsResult = await db.execute(schoolsQuery);

        // Group by school with position breakdown
        const schoolMap = new Map<
          string,
          { school: string; total: number; positions: Record<string, number> }
        >();
        for (const row of (schoolsResult as any).rows || []) {
          const school = row.from_school;
          const pos = row.position || "Unknown";
          const count = Number(row.count);

          if (!schoolMap.has(school)) {
            schoolMap.set(school, { school, total: 0, positions: {} });
          }
          const entry = schoolMap.get(school)!;
          entry.total += count;
          entry.positions[pos] = (entry.positions[pos] || 0) + count;
        }
        schoolLosses = Array.from(schoolMap.values())
          .sort((a, b) => b.total - a.total)
          .slice(0, 25);
      } catch (err) {
        console.error("[Portal Activity] Error fetching school losses:", err);
      }

      try {
        // Recent entries - with optional conference filter
        let entriesQuery;
        if (conferenceFilter) {
          entriesQuery = sql`
            SELECT ie.id, ie.player_name, ie.position, ie.from_school, ie.to_school, ie.created_at
            FROM intel_extractions ie
            LEFT JOIN schools s ON LOWER(ie.from_school) = LOWER(s.name)
            WHERE ie.extraction_type = 'player_transfer'
              AND ie.status = 'approved'
              AND ie.created_at > NOW() - ${daysNum} * INTERVAL '1 day'
              AND s.conference = ${conferenceFilter}
            ORDER BY ie.created_at DESC
            LIMIT 50
          `;
        } else {
          entriesQuery = sql`
            SELECT id, player_name, position, from_school, to_school, created_at
            FROM intel_extractions 
            WHERE extraction_type = 'player_transfer'
              AND status = 'approved'
              AND created_at > NOW() - ${daysNum} * INTERVAL '1 day'
            ORDER BY created_at DESC
            LIMIT 50
          `;
        }
        const entriesResult = await db.execute(entriesQuery);
        recentEntries = ((entriesResult as any).rows || []).map((r: any) => ({
          id: r.id,
          playerName: r.player_name || "Unknown",
          position: r.position || "Unknown",
          fromSchool: r.from_school || "Unknown",
          toSchool: r.to_school || null,
          createdAt: r.created_at,
        }));
      } catch (err) {
        console.error("[Portal Activity] Error fetching recent entries:", err);
      }

      try {
        // Position totals - with optional conference filter
        let posQuery;
        if (conferenceFilter) {
          posQuery = sql`
            SELECT ie.position, COUNT(*) as count
            FROM intel_extractions ie
            LEFT JOIN schools s ON LOWER(ie.from_school) = LOWER(s.name)
            WHERE ie.extraction_type = 'player_transfer'
              AND ie.status = 'approved'
              AND ie.position IS NOT NULL
              AND ie.created_at > NOW() - ${daysNum} * INTERVAL '1 day'
              AND s.conference = ${conferenceFilter}
            GROUP BY ie.position
            ORDER BY count DESC
          `;
        } else {
          posQuery = sql`
            SELECT position, COUNT(*) as count
            FROM intel_extractions 
            WHERE extraction_type = 'player_transfer'
              AND status = 'approved'
              AND position IS NOT NULL
              AND created_at > NOW() - ${daysNum} * INTERVAL '1 day'
            GROUP BY position
            ORDER BY count DESC
          `;
        }
        const posResult = await db.execute(posQuery);
        positionTotals = ((posResult as any).rows || []).map((r: any) => ({
          position: r.position,
          count: Number(r.count),
        }));
      } catch (err) {
        console.error("[Portal Activity] Error fetching position totals:", err);
      }

      res.json({
        schoolLosses,
        recentEntries,
        positionTotals,
        conferences,
        filters: { days: daysNum, conference: conferenceFilter },
      });
    } catch (error) {
      console.error("[Portal Activity] Error:", error);
      res.status(500).json({
        error: "Failed to fetch portal activity",
        schoolLosses: [],
        recentEntries: [],
        positionTotals: [],
        conferences: [],
      });
    }
  });

  // Recent users for admin
  app.get("/api/admin/recent-users", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.isAdmin) {
        return res.status(401).json({ error: "Admin access required" });
      }

      const users = await storage.getRecentUsers(10);
      const safeUsers = users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        createdAt: u.createdAt,
        subscriptionStatus: u.subscriptionStatus,
        isAdmin: u.isAdmin,
      }));

      res.json(safeUsers);
    } catch (error) {
      console.error("Error fetching recent users:", error);
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  // Get users who saved a specific coach (admin only)
  app.get("/api/admin/coaches/:id/interested-users", requireAdmin, async (req, res) => {
    try {
      const coachId = req.params.id;
      if (!coachId || coachId === 'undefined' || coachId === 'null') {
        return res.status(400).json({ error: "Invalid coach ID" });
      }

      const interestedUsers = await storage.getInterestedUsersForCoach(coachId);
      res.json(interestedUsers);
    } catch (error) {
      console.error("Error fetching interested users:", error);
      res.status(500).json({ error: "Failed to fetch interested users" });
    }
  });

  // All users for admin with filters
  app.get("/api/admin/users", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.isAdmin) {
        return res.status(401).json({ error: "Admin access required" });
      }

      // Audit log: track admin access to user data
      console.log(
        `[AUDIT] Admin user list accessed by admin session at ${new Date().toISOString()}, filters: status=${req.query.status || "all"}, search=${req.query.search || "none"}`,
      );

      const { status, search } = req.query;
      const users = await storage.getAllUsers({
        status: status as string | undefined,
        search: search as string | undefined,
      });

      // Get all user profiles to join with users
      const allProfiles = await db.select().from(userProfiles);
      const profileMap = new Map(allProfiles.map((p) => [p.userId, p]));

      const safeUsers = users.map((u) => {
        const profile = profileMap.get(u.id);
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          createdAt: u.createdAt,
          subscriptionStatus: u.subscriptionStatus,
          subscriptionCurrentPeriodEnd: u.subscriptionCurrentPeriodEnd,
          stripeCustomerId: u.stripeCustomerId,
          stripeSubscriptionId: u.stripeSubscriptionId,
          isAdmin: u.isAdmin,
          // Profile fields
          firstName: profile?.firstName || null,
          lastName: profile?.lastName || null,
          phone: profile?.phone || null,
          profileEmail: profile?.email || null,
          position: profile?.position || null,
          currentSchool: profile?.currentSchool || null,
          graduationYear: profile?.graduationYear || null,
          height: profile?.height || null,
          weight: profile?.weight || null,
          gpa: profile?.gpa || null,
          twitterHandle: profile?.twitterHandle || null,
          filmLink: profile?.filmLink || null,
          hudlLink: profile?.hudlLink || null,
          bio: profile?.bio || null,
        };
      });

      res.json(safeUsers);
    } catch (error) {
      console.error("Error fetching all users:", error);
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  // Update user subscription status (grant/revoke premium)
  app.patch("/api/admin/users/:userId/subscription", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.isAdmin) {
        return res.status(401).json({ error: "Admin access required" });
      }

      const { userId } = req.params;
      const { status } = req.body;

      if (!["active", "inactive"].includes(status)) {
        return res
          .status(400)
          .json({ error: "Invalid status. Use 'active' or 'inactive'" });
      }

      const updated = await storage.updateUserSubscriptionStatus(
        userId,
        status,
      );
      if (!updated) {
        return res.status(404).json({ error: "User not found" });
      }

      res.json({
        id: updated.id,
        email: updated.email,
        subscriptionStatus: updated.subscriptionStatus,
      });
    } catch (error) {
      console.error("Error updating user subscription:", error);
      res.status(500).json({ error: "Failed to update subscription" });
    }
  });

  // Get sync logs history
  app.get("/api/admin/sync-logs", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.isAdmin) {
        return res.status(401).json({ error: "Admin access required" });
      }

      const logs = await storage.getSyncLogs(20);
      res.json(logs);
    } catch (error) {
      console.error("Error fetching sync logs:", error);
      res.status(500).json({ error: "Failed to fetch sync logs" });
    }
  });

  // Parse coaches with Claude AI
  app.post("/api/admin/parse-coaches", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.isAdmin) {
        return res.status(401).json({ error: "Admin access required" });
      }

      const { text } = req.body;
      if (!text || typeof text !== "string") {
        return res.status(400).json({ error: "Text content is required" });
      }

      const response = await anthropic.messages.create({
        model: "claude-3-haiku-20240307",
        max_tokens: 4096,
        system:
          "Extract college football coach info from the provided text. Return ONLY a valid JSON array with objects containing: first_name, last_name, email, phone, school_name, position_title, division_level, state, social_media. Use null for any missing data. Do not include any explanation, just the JSON array.",
        messages: [{ role: "user", content: text }],
      });

      const content = response.content[0];
      if (content.type !== "text") {
        return res
          .status(500)
          .json({ error: "Unexpected response format from AI" });
      }

      let parsed;
      try {
        const jsonStr = content.text
          .replace(/```json\n?/g, "")
          .replace(/```\n?/g, "")
          .trim();
        parsed = JSON.parse(jsonStr);
      } catch (e) {
        return res.status(400).json({
          error: "Failed to parse AI response as JSON",
          raw: content.text,
        });
      }

      if (!Array.isArray(parsed)) {
        return res.status(400).json({ error: "AI response is not an array" });
      }

      const coaches = await Promise.all(
        parsed.map(async (c: any) => {
          const email = c.email?.toLowerCase() || "";
          const existing = email ? await storage.getCoachByEmail(email) : null;
          return {
            ...c,
            email,
            status: existing
              ? JSON.stringify({
                  firstName: existing.firstName,
                  lastName: existing.lastName,
                  phone: existing.phone,
                  schoolName: existing.schoolName,
                  positionTitle: existing.positionTitle,
                  divisionLevel: existing.divisionLevel,
                  state: existing.state,
                  socialMedia: existing.socialMedia,
                }) ===
                JSON.stringify({
                  firstName: c.first_name,
                  lastName: c.last_name,
                  phone: c.phone,
                  schoolName: c.school_name,
                  positionTitle: c.position_title,
                  divisionLevel: c.division_level,
                  state: c.state,
                  socialMedia: c.social_media,
                })
                ? "unchanged"
                : "updated"
              : "new",
          };
        }),
      );

      res.json({ coaches });
    } catch (error) {
      console.error("Error parsing coaches:", error);
      res.status(500).json({ error: "Failed to parse coaches" });
    }
  });

  // Sync parsed coaches to database
  app.post("/api/admin/sync-coaches", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.isAdmin) {
        return res.status(401).json({ error: "Admin access required" });
      }

      const { coaches: coachData } = req.body;
      if (!Array.isArray(coachData)) {
        return res.status(400).json({ error: "Coaches array is required" });
      }

      let added = 0,
        updated = 0,
        unchanged = 0,
        movementDetected = 0;

      for (const c of coachData) {
        if (!c.email) continue;

        const result = await storage.upsertCoach(
          {
            firstName: c.first_name || "",
            lastName: c.last_name || "",
            email: c.email,
            phone: c.phone || "",
            schoolName: c.school_name,
            positionTitle: c.position_title,
            divisionLevel: c.division_level,
            state: c.state,
            socialMedia: c.social_media,
          },
          "green_book",
        );

        if (result.status === "added") added++;
        else if (result.status === "updated") updated++;
        else if (result.status === "movement_detected") movementDetected++;
        else unchanged++;
      }

      await storage.createSyncLog({
        syncedBy: session.userId || "admin",
        addedCount: added,
        updatedCount: updated,
        unchangedCount: unchanged,
        source: "greenbook",
      });

      res.json({ added, updated, unchanged, movementDetected });
    } catch (error) {
      console.error("Error syncing coaches:", error);
      res.status(500).json({ error: "Failed to sync coaches" });
    }
  });

  // ===== DASHBOARD LAYOUT ROUTES =====

  // Get user's dashboard layout (accepts both user and admin sessions)
  app.get("/api/dashboard-layout", async (req, res) => {
    try {
      const session = req.session as any;
      const userId = session?.userId || session?.adminId;
      if (!userId && !session?.isAdmin) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const effectiveUserId = userId || "admin";
      const layout = await storage.getDashboardLayout(effectiveUserId);
      res.json(layout || null);
    } catch (error) {
      console.error("Error fetching dashboard layout:", error);
      res.status(500).json({ error: "Failed to fetch layout" });
    }
  });

  // Save user's dashboard layout (accepts both user and admin sessions)
  app.post("/api/dashboard-layout", async (req, res) => {
    try {
      const session = req.session as any;
      const userId = session?.userId || session?.adminId;
      if (!userId && !session?.isAdmin) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const effectiveUserId = userId || "admin";
      const { widgetOrder, hiddenWidgets } = req.body;
      if (!Array.isArray(widgetOrder)) {
        return res.status(400).json({ error: "widgetOrder must be an array" });
      }

      const layout = await storage.saveDashboardLayout(
        effectiveUserId,
        widgetOrder,
        hiddenWidgets,
      );
      res.json(layout);
    } catch (error) {
      console.error("Error saving dashboard layout:", error);
      res.status(500).json({ error: "Failed to save layout" });
    }
  });

  // ===== OPPORTUNITY ALERTS ROUTES =====

  // Get active opportunities (public)
  app.get("/api/opportunities", async (req, res) => {
    try {
      const { type } = req.query;
      const alerts = await storage.getOpportunityAlerts({
        type: type as string | undefined,
        activeOnly: true,
      });
      res.json(alerts);
    } catch (error) {
      console.error("Error fetching opportunities:", error);
      res.status(500).json({ error: "Failed to fetch opportunities" });
    }
  });

  // Get all opportunities for admin
  app.get("/api/admin/opportunities", requireAdmin, async (req, res) => {
    try {
      const alerts = await storage.getOpportunityAlerts({ activeOnly: false });
      res.json(alerts);
    } catch (error) {
      console.error("Error fetching admin opportunities:", error);
      res.status(500).json({ error: "Failed to fetch opportunities" });
    }
  });

  // Get school names for autocomplete
  app.get("/api/admin/schools", requireAdmin, async (req, res) => {
    try {
      const schools = await storage.getSchoolNames();
      res.json(schools);
    } catch (error) {
      console.error("Error fetching schools:", error);
      res.status(500).json({ error: "Failed to fetch schools" });
    }
  });

  // Create opportunity alert
  app.post("/api/admin/opportunities", requireAdmin, async (req, res) => {
    try {
      const validated = insertOpportunityAlertSchema.parse(req.body);
      const alert = await storage.createOpportunityAlert(validated);
      res.json(alert);
    } catch (error: any) {
      if (error?.name === "ZodError") {
        return res
          .status(400)
          .json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating opportunity:", error);
      res.status(500).json({ error: "Failed to create opportunity" });
    }
  });

  // Update opportunity alert
  app.patch("/api/admin/opportunities/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const partialSchema = insertOpportunityAlertSchema.partial();
      const validated = partialSchema.parse(req.body);
      const alert = await storage.updateOpportunityAlert(id, validated);
      if (!alert) {
        return res.status(404).json({ error: "Opportunity not found" });
      }
      res.json(alert);
    } catch (error: any) {
      if (error?.name === "ZodError") {
        return res
          .status(400)
          .json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error updating opportunity:", error);
      res.status(500).json({ error: "Failed to update opportunity" });
    }
  });

  // Delete opportunity alert
  app.delete("/api/admin/opportunities/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteOpportunityAlert(id);
      if (!deleted) {
        return res.status(404).json({ error: "Opportunity not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting opportunity:", error);
      res.status(500).json({ error: "Failed to delete opportunity" });
    }
  });

  // ===== SCHOOL POSITION NEEDS ROUTES =====

  // Get all position needs (public - for athletes to browse)
  app.get("/api/position-needs", async (req, res) => {
    try {
      const { position, division, needLevel } = req.query;
      const needs = await storage.getSchoolPositionNeeds({
        position: position as string | undefined,
        division: division as string | undefined,
        needLevel: needLevel as string | undefined,
      });
      res.json(needs);
    } catch (error) {
      console.error("Error fetching position needs:", error);
      res.status(500).json({ error: "Failed to fetch position needs" });
    }
  });

  // Get single position need
  app.get("/api/position-needs/:id", async (req, res) => {
    try {
      const need = await storage.getSchoolPositionNeed(req.params.id);
      if (!need) {
        return res.status(404).json({ error: "Position need not found" });
      }
      res.json(need);
    } catch (error) {
      console.error("Error fetching position need:", error);
      res.status(500).json({ error: "Failed to fetch position need" });
    }
  });

  // Admin: Get all position needs
  app.get("/api/admin/position-needs", requireAdmin, async (req, res) => {
    try {
      const needs = await storage.getSchoolPositionNeeds({});
      res.json(needs);
    } catch (error) {
      console.error("Error fetching position needs:", error);
      res.status(500).json({ error: "Failed to fetch position needs" });
    }
  });

  // Admin: Create position need
  app.post("/api/admin/position-needs", requireAdmin, async (req, res) => {
    try {
      const need = await storage.createSchoolPositionNeed(req.body);
      res.json(need);
    } catch (error) {
      console.error("Error creating position need:", error);
      res.status(500).json({ error: "Failed to create position need" });
    }
  });

  // Admin: Update position need
  app.patch("/api/admin/position-needs/:id", requireAdmin, async (req, res) => {
    try {
      const need = await storage.updateSchoolPositionNeed(
        req.params.id,
        req.body,
      );
      if (!need) {
        return res.status(404).json({ error: "Position need not found" });
      }
      res.json(need);
    } catch (error) {
      console.error("Error updating position need:", error);
      res.status(500).json({ error: "Failed to update position need" });
    }
  });

  // Admin: Delete position need
  app.delete(
    "/api/admin/position-needs/:id",
    requireAdmin,
    async (req, res) => {
      try {
        const deleted = await storage.deleteSchoolPositionNeed(req.params.id);
        if (!deleted) {
          return res.status(404).json({ error: "Position need not found" });
        }
        res.json({ success: true });
      } catch (error) {
        console.error("Error deleting position need:", error);
        res.status(500).json({ error: "Failed to delete position need" });
      }
    },
  );

  // Admin: Verify/unverify AI-detected position need
  app.patch(
    "/api/admin/position-needs/:id/verify",
    requireAdmin,
    async (req, res) => {
      try {
        const { verified } = req.body;
        const need = await storage.updateSchoolPositionNeed(req.params.id, {
          verified,
        });
        if (!need) {
          return res.status(404).json({ error: "Position need not found" });
        }
        res.json(need);
      } catch (error) {
        console.error("Error verifying position need:", error);
        res.status(500).json({ error: "Failed to verify position need" });
      }
    },
  );

  // Admin: Get position needs stats by source
  app.get("/api/admin/position-needs/stats", requireAdmin, async (req, res) => {
    try {
      const stats = await storage.getPositionNeedsStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching position needs stats:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  // Admin: Trigger Twitter portal scan
  app.post("/api/admin/scan/twitter", requireAdmin, async (req, res) => {
    try {
      const { processRecentPortalTweets } = await import(
        "./lib/portal-twitter-monitor"
      );
      const result = await processRecentPortalTweets();
      res.json({
        success: true,
        message: `Processed ${result.processed} tweets, found ${result.entries} portal entries, ${result.commits} commits`,
        ...result,
      });
    } catch (error: any) {
      console.error("Error running Twitter scan:", error);
      res
        .status(500)
        .json({ error: error.message || "Failed to run Twitter scan" });
    }
  });

  // Admin: Trigger Google News scan for a specific school
  app.post("/api/admin/scan/news/school", requireAdmin, async (req, res) => {
    try {
      const { schoolName } = req.body;
      if (!schoolName) {
        return res.status(400).json({ error: "schoolName is required" });
      }
      const { scanSingleSchool } = await import("./lib/news-position-scanner");
      const result = await scanSingleSchool(schoolName);
      res.json(result);
    } catch (error: any) {
      console.error("Error scanning school news:", error);
      res
        .status(500)
        .json({ error: error.message || "Failed to scan school news" });
    }
  });

  // Admin: Trigger bulk news scan (top schools)
  app.post("/api/admin/scan/news/bulk", requireAdmin, async (req, res) => {
    try {
      const { limit = 20 } = req.body;
      const { scanAllSchoolsForNeeds } = await import(
        "./lib/news-position-scanner"
      );
      const result = await scanAllSchoolsForNeeds(Math.min(limit, 50));
      res.json({
        success: true,
        message: `Scanned ${result.schoolsScanned} schools, found ${result.totalNewsFound} articles, added ${result.totalNeedsAdded} needs`,
        ...result,
      });
    } catch (error: any) {
      console.error("Error running bulk news scan:", error);
      res
        .status(500)
        .json({ error: error.message || "Failed to run bulk news scan" });
    }
  });

  // Admin: Process coaching change for position needs
  app.post(
    "/api/admin/scan/coaching-change",
    requireAdmin,
    async (req, res) => {
      try {
        const { coachName, fromSchool, toSchool, position, movementType } =
          req.body;
        if (!coachName || !position || !movementType) {
          return res.status(400).json({
            error: "coachName, position, and movementType are required",
          });
        }

        const { handleCoachDeparture, handleNewCoachHire } = await import(
          "./lib/coaching-carousel-needs"
        );

        let result;
        if (movementType === "departure") {
          result = await handleCoachDeparture({
            coachName,
            fromSchool: fromSchool || "",
            toSchool,
            position,
            movementType,
          });
        } else if (movementType === "hire") {
          result = await handleNewCoachHire({
            coachName,
            fromSchool: fromSchool || "",
            toSchool,
            position,
            movementType,
          });
        } else {
          return res
            .status(400)
            .json({ error: "movementType must be 'departure' or 'hire'" });
        }

        res.json({
          success: result.success,
          message: result.success
            ? `Added ${result.needsAdded} needs for positions: ${result.positions.join(", ")}`
            : "No needs added (school not found or invalid position)",
          ...result,
        });
      } catch (error: any) {
        console.error("Error processing coaching change:", error);
        res.status(500).json({
          error: error.message || "Failed to process coaching change",
        });
      }
    },
  );

  // Admin: Test SportsData.io API connection
  app.get("/api/admin/sportsdata/test", requireAdmin, async (req, res) => {
    try {
      const { testConnection } = await import("./lib/sportsdata-client");
      const result = await testConnection();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Admin: Scan single school roster from SportsData.io
  app.post(
    "/api/admin/scan/sportsdata/school",
    requireAdmin,
    async (req, res) => {
      try {
        const { schoolName } = req.body;
        if (!schoolName) {
          return res.status(400).json({ error: "schoolName is required" });
        }

        const { syncSchoolRosterNeeds } = await import(
          "./lib/sportsdata-position-analyzer"
        );
        const result = await syncSchoolRosterNeeds(schoolName);
        res.json(result);
      } catch (error: any) {
        console.error("Error scanning school roster:", error);
        res
          .status(500)
          .json({ error: error.message || "Failed to scan school roster" });
      }
    },
  );

  // Admin: Scan all team rosters from SportsData.io
  app.post(
    "/api/admin/scan/sportsdata/bulk",
    requireAdmin,
    async (req, res) => {
      try {
        const { limit = 20 } = req.body;

        const { syncAllTeamNeeds } = await import(
          "./lib/sportsdata-position-analyzer"
        );
        const result = await syncAllTeamNeeds(Math.min(limit, 50));
        res.json({
          success: true,
          message: `Scanned ${result.teamsScanned} teams, added ${result.totalNeedsAdded} needs, updated ${result.totalNeedsUpdated}`,
          ...result,
        });
      } catch (error: any) {
        console.error("Error running bulk roster scan:", error);
        res
          .status(500)
          .json({ error: error.message || "Failed to run bulk roster scan" });
      }
    },
  );

  // Admin: Detect injury-based opportunities from SportsData.io
  app.post(
    "/api/admin/scan/sportsdata/injuries",
    requireAdmin,
    async (req, res) => {
      try {
        const { detectInjuryOpportunities } = await import(
          "./lib/sportsdata-position-analyzer"
        );
        const result = await detectInjuryOpportunities();
        res.json({
          success: true,
          message: `Found injury opportunities at ${result.schoolsAffected} schools, added ${result.needsAdded} needs`,
          ...result,
        });
      } catch (error: any) {
        console.error("Error detecting injury opportunities:", error);
        res.status(500).json({
          error: error.message || "Failed to detect injury opportunities",
        });
      }
    },
  );

  // ===== OPPORTUNITY MATCHING ROUTES =====

  // GET /api/opportunities - Get user's matched opportunities (formatted response)
  app.get("/api/opportunities", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const profile = await storage.getUserProfile(session.userId);
      if (!profile) {
        return res.status(400).json({ error: "Profile not found" });
      }

      const matches = await storage.getOpportunityMatches(session.userId);

      res.json({
        opportunities: matches.map((match: any) => ({
          id: match.id,
          school: {
            name: match.schoolName,
            division: match.division,
            conference: match.conference,
          },
          position: match.position,
          fitScore: match.fitScore,
          scores: {
            positionNeed: match.positionNeedScore,
            levelFit: match.levelFitScore,
            academicFit: match.academicFitScore,
            geographicFit: match.geographicFitScore,
            schemeFit: match.schemeFitScore,
          },
          reasons: match.matchReasons,
          status: match.status,
          spotsAvailable: match.spotsAvailable,
          scholarshipAvailable: match.scholarshipAvailable,
          createdAt: match.createdAt,
        })),
      });
    } catch (error) {
      console.error("Error fetching opportunities:", error);
      res.status(500).json({ error: "Failed to fetch opportunities" });
    }
  });

  // POST /api/opportunities/refresh - Regenerate matches
  app.post("/api/opportunities/refresh", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { generateMatchesForAthlete } = await import(
        "./lib/opportunity-matcher"
      );
      const matches = await generateMatchesForAthlete(session.userId, storage);

      res.json({
        success: true,
        matchCount: matches.length,
        topMatches: matches.slice(0, 5).map((m: any) => ({
          schoolName: m.schoolName,
          fitScore: m.fitScore,
        })),
      });
    } catch (error: any) {
      console.error("Error refreshing matches:", error);
      if (
        error.message?.includes("profile incomplete") ||
        error.message?.includes("position required")
      ) {
        return res.status(400).json({ error: error.message });
      }
      res.status(500).json({ error: "Failed to refresh matches" });
    }
  });

  // PATCH /api/opportunities/:id - Update match status
  app.patch("/api/opportunities/:id", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const existingMatch = await storage.getOpportunityMatch(req.params.id);
      if (!existingMatch) {
        return res.status(404).json({ error: "Match not found" });
      }
      if (existingMatch.userId !== session.userId) {
        return res
          .status(403)
          .json({ error: "Not authorized to update this match" });
      }

      const { status } = req.body;
      const updates: any = { status };

      if (status === "viewed") {
        updates.viewedAt = new Date();
      } else if (status === "contacted") {
        updates.contactedAt = new Date();
      }

      const match = await storage.updateOpportunityMatch(
        req.params.id,
        updates,
      );
      if (!match) {
        return res.status(404).json({ error: "Match not found" });
      }
      res.json(match);
    } catch (error) {
      console.error("Error updating match:", error);
      res.status(500).json({ error: "Failed to update match" });
    }
  });

  // PATCH /api/opportunities/:id/status - Update match status with validation
  app.patch("/api/opportunities/:id/status", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const existingMatch = await storage.getOpportunityMatch(req.params.id);
      if (!existingMatch) {
        return res.status(404).json({ error: "Match not found" });
      }
      if (existingMatch.userId !== session.userId) {
        return res
          .status(403)
          .json({ error: "Not authorized to update this match" });
      }

      const { status } = req.body;
      const validStatuses = [
        "new",
        "viewed",
        "contacted",
        "applied",
        "dismissed",
      ];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: "Invalid status" });
      }

      const updates: any = { status };
      if (status === "viewed") {
        updates.viewedAt = new Date();
      } else if (status === "contacted") {
        updates.contactedAt = new Date();
      }

      await storage.updateOpportunityMatch(req.params.id, updates);
      res.json({ success: true });
    } catch (error) {
      console.error("Error updating match status:", error);
      res.status(500).json({ error: "Failed to update status" });
    }
  });

  // POST /api/opportunities/:id/dismiss - Dismiss a match
  app.post("/api/opportunities/:id/dismiss", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const existingMatch = await storage.getOpportunityMatch(req.params.id);
      if (!existingMatch) {
        return res.status(404).json({ error: "Match not found" });
      }
      if (existingMatch.userId !== session.userId) {
        return res
          .status(403)
          .json({ error: "Not authorized to dismiss this match" });
      }

      await storage.updateOpportunityMatch(req.params.id, {
        status: "dismissed",
      });
      res.json({ success: true });
    } catch (error) {
      console.error("Error dismissing match:", error);
      res.status(500).json({ error: "Failed to dismiss match" });
    }
  });

  // Legacy routes for backward compatibility
  app.get("/api/my-matches", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const matches = await storage.getOpportunityMatches(session.userId);
      res.json(matches);
    } catch (error) {
      console.error("Error fetching matches:", error);
      res.status(500).json({ error: "Failed to fetch matches" });
    }
  });

  app.patch("/api/my-matches/:id", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const existingMatch = await storage.getOpportunityMatch(req.params.id);
      if (!existingMatch) {
        return res.status(404).json({ error: "Match not found" });
      }
      if (existingMatch.userId !== session.userId) {
        return res
          .status(403)
          .json({ error: "Not authorized to update this match" });
      }

      const { status } = req.body;
      const updates: any = { status };

      if (status === "viewed") {
        updates.viewedAt = new Date();
      } else if (status === "contacted") {
        updates.contactedAt = new Date();
      }

      const match = await storage.updateOpportunityMatch(
        req.params.id,
        updates,
      );
      if (!match) {
        return res.status(404).json({ error: "Match not found" });
      }
      res.json(match);
    } catch (error) {
      console.error("Error updating match:", error);
      res.status(500).json({ error: "Failed to update match" });
    }
  });

  app.post("/api/my-matches/generate", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { generateMatchesForAthlete } = await import(
        "./lib/opportunity-matcher"
      );

      const matches = await generateMatchesForAthlete(session.userId, storage);

      res.json({
        success: true,
        matchesGenerated: matches.length,
        matches,
      });
    } catch (error: any) {
      console.error("Error generating matches:", error);
      if (
        error.message?.includes("profile incomplete") ||
        error.message?.includes("position required")
      ) {
        return res.status(400).json({ error: error.message });
      }
      res.status(500).json({ error: "Failed to generate matches" });
    }
  });

  // ===== AI RESEARCH AGENT ROUTES =====

  const { researchAgent } = await import("./services/research-agent");

  app.get(
    "/api/admin/research/missing-twitter",
    requireAdmin,
    async (req, res) => {
      try {
        const { limit = 50 } = req.query;
        const coachesList = await researchAgent.getCoachesMissingTwitter(
          Number(limit),
        );

        res.json({
          success: true,
          count: coachesList.length,
          coaches: coachesList.map((c) => ({
            id: c.id,
            name: `${c.firstName} ${c.lastName}`,
            school: c.schoolName,
            position: c.positionTitle,
          })),
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  app.post("/api/admin/research/run", requireAdmin, async (req, res) => {
    try {
      const { limit = 10, autoUpdate = false } = req.body;

      const results = await researchAgent.runResearchBatch(
        Math.min(Number(limit), 50),
        Boolean(autoUpdate),
      );

      res.json({
        success: true,
        message: `Processed ${results.processed} coaches`,
        ...results,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/research/coach/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;

      const coach = await storage.getCoach(id);

      if (!coach) {
        return res.status(404).json({ error: "Coach not found" });
      }

      const result = await researchAgent.researchCoach(coach);

      res.json({
        success: true,
        result,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post(
    "/api/admin/research/approve/:coachId",
    requireAdmin,
    async (req, res) => {
      try {
        const { coachId } = req.params;
        const { twitter } = req.body;

        await researchAgent.updateCoachTwitter(coachId, twitter);

        res.json({
          success: true,
          message: `Updated coach with @${twitter}`,
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // Enhanced Research Agent Endpoints

  // Find contact info for a specific coach
  app.get("/api/research/contact/:coachName/:schoolName", async (req, res) => {
    try {
      const { coachName, schoolName } = req.params;
      const contactInfo = await researchAgent.findCoachContactInfo(
        coachName,
        schoolName,
      );
      res.json({ success: true, contact: contactInfo });
    } catch (error: any) {
      console.error("[Research] Contact info error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get portal trends analysis
  app.get("/api/research/portal-trends", async (req, res) => {
    try {
      const { days = 7 } = req.query;
      const trends = await researchAgent.analyzePortalTrends(Number(days));
      res.json({ success: true, trends });
    } catch (error: any) {
      console.error("[Research] Portal trends error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get coaching change insights
  app.get("/api/research/coaching-insights", async (req, res) => {
    try {
      const { limit = 20 } = req.query;
      const insights = await researchAgent.getCoachingChangeInsights(
        Number(limit),
      );
      res.json({ success: true, insights });
    } catch (error: any) {
      console.error("[Research] Coaching insights error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Run full enhanced research
  app.get("/api/research/full", async (req, res) => {
    try {
      const { trendDays = 7, insightsLimit = 20 } = req.query;
      const result = await researchAgent.runEnhancedResearch({
        trendDays: Number(trendDays),
        insightsLimit: Number(insightsLimit),
      });
      res.json({ success: true, ...result });
    } catch (error: any) {
      console.error("[Research] Full research error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // ===== KNOWLEDGE BASE ROUTES (Admin protected) =====
  const { knowledgeBase } = await import("./services/knowledge-base");
  const { aiAssistant } = await import("./services/ai-assistant");

  app.get("/api/knowledge/documents", requireAdmin, async (req, res) => {
    try {
      const documents = await knowledgeBase.listDocuments();
      res.json({ success: true, documents });
    } catch (error: any) {
      console.error("[Knowledge] List error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/knowledge/stats", requireAdmin, async (req, res) => {
    try {
      const stats = await knowledgeBase.getStats();
      res.json({ success: true, stats });
    } catch (error: any) {
      console.error("[Knowledge] Stats error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/knowledge/documents/:id", requireAdmin, async (req, res) => {
    try {
      const doc = await knowledgeBase.getDocument(req.params.id);
      if (!doc) {
        return res.status(404).json({ error: "Document not found" });
      }
      res.json({ success: true, document: doc });
    } catch (error: any) {
      console.error("[Knowledge] Get document error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/knowledge/documents", requireAdmin, async (req, res) => {
    try {
      const { title, content, type, uploadedBy } = req.body;
      if (!title || !content) {
        return res
          .status(400)
          .json({ error: "Title and content are required" });
      }
      const result = await knowledgeBase.addDocument({
        title,
        content,
        type,
        uploadedBy,
      });
      res.json({ success: true, ...result });
    } catch (error: any) {
      console.error("[Knowledge] Add document error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/knowledge/documents/:id", requireAdmin, async (req, res) => {
    try {
      const { title, content, docType } = req.body;
      const doc = await knowledgeBase.updateDocument(req.params.id, {
        title,
        content,
        docType,
      });
      if (!doc) {
        return res.status(404).json({ error: "Document not found" });
      }
      res.json({ success: true, document: doc });
    } catch (error: any) {
      console.error("[Knowledge] Update document error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/knowledge/documents/:id", requireAdmin, async (req, res) => {
    try {
      const deleted = await knowledgeBase.deleteDocument(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Document not found" });
      }
      res.json({ success: true });
    } catch (error: any) {
      console.error("[Knowledge] Delete document error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/ai/ask", async (req, res) => {
    try {
      const { question, position, division } = req.body;
      if (!question) {
        return res.status(400).json({ error: "Question is required" });
      }
      const result = await aiAssistant.answerQuestion(question, {
        playerPosition: position,
        userDivision: division,
      });
      res.json({ success: true, ...result });
    } catch (error: any) {
      console.error("[AI] Ask error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/ai/portal-advice", async (req, res) => {
    try {
      const {
        currentSchool,
        currentDivision,
        position,
        yearsRemaining,
        goals,
      } = req.body;
      const result = await aiAssistant.getPortalAdvice({
        currentSchool,
        currentDivision,
        position,
        yearsRemaining,
        goals,
      });
      res.json({ success: true, ...result });
    } catch (error: any) {
      console.error("[AI] Portal advice error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/ai/school-fit", async (req, res) => {
    try {
      const { playerPosition, playerDivision, targetSchool, targetDivision } =
        req.body;
      if (!playerPosition || !playerDivision || !targetSchool) {
        return res.status(400).json({
          error:
            "playerPosition, playerDivision, and targetSchool are required",
        });
      }
      const result = await aiAssistant.analyzeSchoolFit({
        playerPosition,
        playerDivision,
        targetSchool,
        targetDivision,
      });
      res.json({ success: true, ...result });
    } catch (error: any) {
      console.error("[AI] School fit error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // ===== PORTAL ADVISOR CHATBOT =====

  app.post("/api/ai/advisor", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.userId) {
        return res
          .status(401)
          .json({ error: "Please log in to use the Portal Advisor" });
      }

      const { message, conversationHistory = [] } = req.body;
      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }

      const { getAdvisorResponse } = await import("./lib/portal-advisor");
      const result = await getAdvisorResponse(
        session.userId,
        message,
        conversationHistory,
      );

      res.json(result);
    } catch (error: any) {
      console.error("[Portal Advisor] Error:", error);
      res.status(500).json({ error: "Failed to get advisor response" });
    }
  });

  app.get("/api/ai/advisor/suggested-questions", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session?.userId) {
        return res.json({
          questions: [
            "How do I create a strong transfer portal profile?",
            "What do coaches look for in portal players?",
            "When should I enter the transfer portal?",
            "How does the one-time transfer exception work?",
          ],
        });
      }

      const { getSuggestedQuestions } = await import("./lib/portal-advisor");
      const questions = await getSuggestedQuestions(session.userId);

      res.json({ questions });
    } catch (error: any) {
      console.error("[Portal Advisor] Suggested questions error:", error);
      res.status(500).json({ error: "Failed to get suggested questions" });
    }
  });

  // Initialize admin account (run once on startup)
  (async () => {
    try {
      const adminEmail = "info@ocelitefootball.com";
      const adminPassword = "AuraQuest2023!";
      const hashedPwd = hashPasswordSync(adminPassword);
      await storage.createOrUpdateAdmin(adminEmail, hashedPwd);
      console.log("Admin account initialized");
    } catch (error) {
      console.error("Failed to initialize admin account:", error);
    }
  })();

  // ===== USER AUTH ROUTES =====

  // Helper to check if user has active subscription
  async function getHasActiveSubscription(req: Request): Promise<boolean> {
    if (req.session?.isAdmin === true) {
      return true;
    }
    if (req.session?.userId) {
      const user = await storage.getUser(req.session.userId);
      return user?.subscriptionStatus === "active";
    }
    return false;
  }

  // Redact contact fields from coach (returns new object, does not mutate)
  function redactCoach(coach: Coach): Coach {
    return { ...coach, email: null, phone: null, twitter: null };
  }

  // Register new user
  app.post("/api/auth/register", authLimiter, async (req, res) => {
    try {
      const { email, password, name } = req.body;

      if (!email || typeof email !== "string" || !email.includes("@")) {
        return res.status(400).json({ error: "Valid email is required" });
      }

      if (!password || typeof password !== "string" || password.length < 8) {
        return res
          .status(400)
          .json({ error: "Password must be at least 8 characters" });
      }

      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(400).json({ error: "Email already registered" });
      }

      const hashedPwd = await hashPassword(password);
      const user = await storage.createUser({
        email,
        password: hashedPwd,
        name: name || null,
      });

      req.session.userId = user.id;

      const hasActiveSubscription = user.subscriptionStatus === "active";

      res.status(201).json({
        user: { id: user.id, email: user.email, name: user.name },
        hasActiveSubscription,
        subscriptionStatus: user.subscriptionStatus,
      });
    } catch (error) {
      console.error("Register error:", error);
      res.status(500).json({ error: "Registration failed" });
    }
  });

  // Login user
  app.post("/api/auth/login", authLimiter, async (req, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res
          .status(400)
          .json({ error: "Email and password are required" });
      }

      const user = await storage.getUserByEmail(email);
      if (!user || !user.password) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const isValid = await verifyPassword(password, user.password);
      if (!isValid) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      req.session.userId = user.id;
      console.log(
        "[Login] Session created for user:",
        user.email,
        "Session ID:",
        req.sessionID,
      );

      const hasActiveSubscription = user.subscriptionStatus === "active";

      // Save session explicitly before responding
      req.session.save((err) => {
        if (err) {
          console.error("[Login] Session save error:", err);
        }
        console.log("[Login] Session saved successfully for:", user.email);
        res.json({
          user: { id: user.id, email: user.email, name: user.name },
          hasActiveSubscription,
          subscriptionStatus: user.subscriptionStatus,
        });
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Login failed" });
    }
  });

  // Logout user
  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Logout failed" });
      }
      res.json({ success: true, message: "Logged out successfully" });
    });
  });

  // ============================================
  // USER GMAIL OAUTH - START
  // ============================================
  app.get("/api/auth/gmail", (req, res) => {
    const userId = req.session?.userId;
    
    if (!userId) {
      return res.redirect("/login?error=auth_required");
    }

    const oauth2Client = createUserOAuth2Client();
    
    // Request offline access for refresh token
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: "offline",
      prompt: "consent", // Force consent to get refresh token
      scope: [
        "https://www.googleapis.com/auth/gmail.send",
        "https://www.googleapis.com/auth/userinfo.email"
      ],
      state: `user_${userId}`
    });

    console.log("[User Gmail] Starting OAuth for user:", userId);
    res.redirect(authUrl);
  });

  // ============================================
  // USER GMAIL OAUTH - CALLBACK
  // ============================================
  app.get("/api/auth/gmail/callback", async (req, res) => {
    const { code, state, error } = req.query;

    if (error) {
      console.error("[User Gmail] OAuth error:", error);
      return res.redirect("/settings?error=gmail_denied");
    }

    if (!code || !state) {
      return res.redirect("/settings?error=gmail_failed");
    }

    const userId = String(state).replace("user_", "");
    
    if (!userId) {
      return res.redirect("/settings?error=gmail_failed");
    }

    try {
      const oauth2Client = createUserOAuth2Client();
      const { tokens } = await oauth2Client.getToken(String(code));
      
      oauth2Client.setCredentials(tokens);

      // Get user's Gmail email
      const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
      const userInfo = await oauth2.userinfo.get();
      const gmailEmail = userInfo.data.email;

      // Calculate token expiry
      const tokenExpiry = tokens.expiry_date || (Date.now() + 3600 * 1000);

      // Save to database
      await db
        .update(users)
        .set({
          gmailAccessToken: tokens.access_token,
          gmailRefreshToken: tokens.refresh_token || null,
          gmailTokenExpiry: tokenExpiry,
          gmailConnected: true,
          gmailEmail: gmailEmail
        })
        .where(eq(users.id, userId));

      console.log("[User Gmail] Connected:", gmailEmail, "for user:", userId);
      res.redirect("/settings?gmail=connected");

    } catch (error) {
      console.error("[User Gmail] Callback error:", error);
      res.redirect("/settings?error=gmail_failed");
    }
  });

  // ============================================
  // USER GMAIL STATUS
  // ============================================
  app.get("/api/user/gmail/status", async (req, res) => {
    const userId = req.session?.userId;
    
    if (!userId) {
      return res.json({ connected: false });
    }

    try {
      const [user] = await db
        .select({
          gmailConnected: users.gmailConnected,
          gmailEmail: users.gmailEmail
        })
        .from(users)
        .where(eq(users.id, userId));

      res.json({
        connected: user?.gmailConnected || false,
        email: user?.gmailEmail || null
      });
    } catch (error) {
      res.json({ connected: false });
    }
  });

  // ============================================
  // USER GMAIL DISCONNECT
  // ============================================
  app.post("/api/user/gmail/disconnect", async (req, res) => {
    const userId = req.session?.userId;
    
    if (!userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    try {
      await db
        .update(users)
        .set({
          gmailAccessToken: null,
          gmailRefreshToken: null,
          gmailTokenExpiry: null,
          gmailConnected: false,
          gmailEmail: null
        })
        .where(eq(users.id, userId));

      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to disconnect" });
    }
  });

  // ============================================
  // USER SEND EMAIL VIA GMAIL API
  // ============================================
  app.post("/api/user/gmail/send", async (req, res) => {
    const userId = req.session?.userId;
    
    if (!userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    const { to, subject, body, coachId } = req.body;

    if (!to || !subject || !body) {
      return res.status(400).json({ error: "Missing: to, subject, body" });
    }

    try {
      // Get user's tokens from database
      const [user] = await db
        .select({
          gmailAccessToken: users.gmailAccessToken,
          gmailRefreshToken: users.gmailRefreshToken,
          gmailTokenExpiry: users.gmailTokenExpiry,
          gmailEmail: users.gmailEmail,
          gmailConnected: users.gmailConnected
        })
        .from(users)
        .where(eq(users.id, userId));

      if (!user?.gmailConnected || !user?.gmailAccessToken) {
        return res.status(400).json({ 
          error: "Gmail not connected",
          code: "GMAIL_NOT_CONNECTED"
        });
      }

      // Create OAuth client
      const oauth2Client = createUserOAuth2Client();
      oauth2Client.setCredentials({
        access_token: user.gmailAccessToken,
        refresh_token: user.gmailRefreshToken
      });

      // Check if token expired and refresh
      const now = Date.now();
      if (user.gmailTokenExpiry && now >= user.gmailTokenExpiry - 60000) {
        console.log("[User Gmail] Token expired, refreshing...");
        
        if (!user.gmailRefreshToken) {
          // No refresh token - user needs to reconnect
          await db
            .update(users)
            .set({ gmailConnected: false, gmailAccessToken: null })
            .where(eq(users.id, userId));
            
          return res.status(401).json({
            error: "Gmail session expired. Please reconnect.",
            code: "GMAIL_EXPIRED"
          });
        }

        try {
          const { credentials } = await oauth2Client.refreshAccessToken();
          
          // Update tokens in database
          await db
            .update(users)
            .set({
              gmailAccessToken: credentials.access_token,
              gmailTokenExpiry: credentials.expiry_date || (now + 3600000)
            })
            .where(eq(users.id, userId));

          oauth2Client.setCredentials(credentials);
          console.log("[User Gmail] Token refreshed for user:", userId);
        } catch (refreshError) {
          console.error("[User Gmail] Refresh failed:", refreshError);
          await db
            .update(users)
            .set({ gmailConnected: false })
            .where(eq(users.id, userId));
            
          return res.status(401).json({
            error: "Gmail session expired. Please reconnect.",
            code: "GMAIL_EXPIRED"
          });
        }
      }

      // Create Gmail client and send
      const gmail = google.gmail({ version: "v1", auth: oauth2Client });

      const emailLines = [
        `To: ${to}`,
        `From: ${user.gmailEmail}`,
        `Subject: ${subject}`,
        "Content-Type: text/plain; charset=utf-8",
        "",
        body
      ];
      
      const rawEmail = Buffer.from(emailLines.join("\r\n"))
        .toString("base64")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");

      await gmail.users.messages.send({
        userId: "me",
        requestBody: { raw: rawEmail }
      });

      console.log("[User Gmail] Sent from", user.gmailEmail, "to", to);

      // Log interaction
      if (coachId) {
        try {
          await db.insert(coachInteractions).values({
            coachId: String(coachId),
            userId: String(userId),
            actionType: "email",
            notes: `Subject: ${subject}`
          });
        } catch (e) {
          console.log("[User Gmail] Failed to log interaction");
        }
      }

      res.json({ success: true, from: user.gmailEmail });

    } catch (error: any) {
      console.error("[User Gmail] Send error:", error);
      res.status(500).json({ error: "Failed to send email" });
    }
  });

  // Get current user info
  app.get("/api/me", async (req, res) => {
    try {
      console.log("[/api/me] Session ID:", req.sessionID);
      console.log("[/api/me] Session data:", {
        userId: req.session?.userId,
        isAdmin: req.session?.isAdmin,
        adminId: req.session?.adminId,
      });

      // Check for admin session first
      if (req.session?.isAdmin && req.session?.adminId) {
        const admin = await storage.getUser(req.session.adminId);
        console.log("[/api/me] Admin session found:", admin?.email);
        return res.json({
          user: {
            id: admin?.id || req.session.adminId,
            email: admin?.email || "admin",
            isAdmin: true,
          },
          hasActiveSubscription: true,
          subscriptionStatus: "active",
        });
      }

      if (!req.session?.userId) {
        console.log("[/api/me] No userId in session");
        return res.json({ user: null, hasActiveSubscription: false });
      }

      const user = await storage.getUser(req.session.userId);
      if (!user) {
        return res.json({ user: null, hasActiveSubscription: false });
      }

      // Get additional profile data
      const [profileData] = await db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.userId, user.id))
        .limit(1);

      const hasActiveSubscription = user.subscriptionStatus === "active";

      res.json({
        user: {
          id: user.id,
          email: profileData?.email || user.email,
          loginEmail: user.email,
          isAdmin: user.isAdmin,
          position: user.position,
          gpa: user.gpa,
          eligibilityYears: user.eligibilityYears,
          levelOfPlay: user.levelOfPlay,
          stats: profileData?.stats || user.stats,
          twitterHandle: profileData?.twitterHandle || user.twitterHandle,
          phone: profileData?.phone || user.phone,
          highlightsUrl: profileData?.hudlLink || user.highlightsUrl,
          profileCompleted: user.profileCompleted,
          offersReceived: profileData?.offersReceived || null,
          // Gmail status - but NOT the actual tokens
          gmailConnected: user.gmailConnected || false,
          gmailEmail: user.gmailEmail || null,
        },
        hasActiveSubscription,
        subscriptionStatus: user.subscriptionStatus,
        subscriptionCurrentPeriodEnd: user.subscriptionCurrentPeriodEnd,
      });
    } catch (error) {
      console.error("Get me error:", error);
      res.status(500).json({ error: "Failed to get user info" });
    }
  });

  // Update user profile
  app.patch("/api/user/profile", async (req, res) => {
    try {
      const userId = req.session?.userId;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const {
        position,
        gpa,
        eligibilityYears,
        levelOfPlay,
        stats,
        email,
        twitterHandle,
        phone,
        highlightsUrl,
        offersReceived,
        profileCompleted,
      } = req.body;

      await db
        .update(users)
        .set({
          position: position || null,
          gpa: gpa ? gpa.toString() : null,
          eligibilityYears: eligibilityYears || null,
          levelOfPlay: levelOfPlay || null,
          stats: stats || null,
          twitterHandle: twitterHandle || null,
          phone: phone || null,
          highlightsUrl: highlightsUrl || null,
          profileCompleted: profileCompleted ?? false,
        })
        .where(eq(users.id, userId));

      // Also update user_profiles if exists
      const existingProfile = await db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.userId, userId))
        .limit(1);
      if (existingProfile.length > 0) {
        await db
          .update(userProfiles)
          .set({
            position: position || null,
            email: email || null,
            twitterHandle: twitterHandle || null,
            phone: phone || null,
            hudlLink: highlightsUrl || null,
            stats: stats || null,
            offersReceived: offersReceived || null,
            eligibilityYears: eligibilityYears || null,
          })
          .where(eq(userProfiles.userId, userId));
      } else if (position || email || twitterHandle || phone) {
        await db.insert(userProfiles).values({
          userId: userId,
          position: position || null,
          email: email || null,
          twitterHandle: twitterHandle || null,
          phone: phone || null,
          hudlLink: highlightsUrl || null,
          stats: stats || null,
          offersReceived: offersReceived || null,
          eligibilityYears: eligibilityYears || null,
        });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Update profile error:", error);
      res.status(500).json({ error: "Failed to update profile" });
    }
  });

  // ===== CHAT ENDPOINT =====

  app.post("/api/chat", chatLimiter, async (req, res) => {
    try {
      const { message } = req.body;

      if (!message || typeof message !== "string") {
        return res.status(400).json({ error: "Message is required" });
      }

      const response = await anthropic.messages.create({
        model: "claude-sonnet-4-5-20250514",
        max_tokens: 1024,
        system: `You are an expert AI assistant for CFB Pipeline, helping college football players navigate recruiting and the transfer portal.

${PORTAL_KNOWLEDGE}

EXAMPLE RESPONSES:
- When asked about portal timing: "The main transfer portal window for FBS/FCS football is January 2-16. However, if you're a graduate transfer, you can enter anytime during the academic year. There's also a 15-day exception window if your head coach leaves."
- When asked about chances: "Historically, about 54% of FBS players who enter the portal find a new D1 scholarship. To maximize your chances: 1) Enter with strong film, 2) Target schools that fit your level, 3) Use CFB Pipeline to contact coaches directly with our database of 1,636+ coaches."
- When asked about contacting coaches: "CFB Pipeline subscribers get direct access to coach emails and Twitter handles for 1,636+ coaches. The best approach: 1) Search by your position and target conference, 2) Send personalized emails with your film link, 3) Follow up on Twitter with professional DMs."

Keep responses conversational, helpful, and under 200 words unless detailed information is needed. Be encouraging but honest about the competitive nature of the portal.`,
        messages: [{ role: "user", content: message }],
      });

      const reply =
        response.content[0].type === "text"
          ? response.content[0].text
          : "I couldn't generate a response.";

      res.json({ reply });
    } catch (error) {
      console.error("Chat error:", error);
      res.status(500).json({ error: "Failed to process chat message" });
    }
  });

  // ===== COACH ROUTES =====

  // ============================================
  // COACH TWITTER HANDLES API (for Apify/n8n)
  // ============================================

  app.get("/api/coaches/twitter-handles", async (req, res) => {
    const { limit = 100, prioritize = "gm" } = req.query;

    try {
      let query = db
        .select({
          id: coaches.id,
          firstName: coaches.firstName,
          lastName: coaches.lastName,
          school: coaches.schoolName,
          position: coaches.positionTitle,
          twitter: coaches.socialMedia,
        })
        .from(coaches)
        .where(
          sql`${coaches.socialMedia} IS NOT NULL AND ${coaches.socialMedia} != ''`,
        );

      if (prioritize === "gm") {
        query = query.orderBy(
          sql`CASE 
            WHEN LOWER(${coaches.positionTitle}) LIKE '%director%' THEN 1
            WHEN LOWER(${coaches.positionTitle}) LIKE '%gm%' THEN 1
            WHEN LOWER(${coaches.positionTitle}) LIKE '%general manager%' THEN 1
            WHEN LOWER(${coaches.positionTitle}) LIKE '%coordinator%' THEN 2
            WHEN LOWER(${coaches.positionTitle}) LIKE '%head coach%' THEN 3
            ELSE 4
          END`,
        );
      }

      const results = await query.limit(Number(limit));

      const handles = results
        .map((c) => ({
          id: c.id,
          handle: c.twitter?.replace("@", ""),
          name: `${c.firstName} ${c.lastName}`,
          school: c.school,
          position: c.position,
        }))
        .filter((c) => c.handle);

      res.json({
        count: handles.length,
        handles,
      });
    } catch (error) {
      console.error("Error fetching Twitter handles:", error);
      res.status(500).json({ error: "Failed to fetch handles" });
    }
  });

  // Smart search endpoint with intelligent matching
  app.get("/api/coaches/search", coachesLimiter, async (req, res) => {
    try {
      const { q, division, state, position, gmOnly } = req.query;
      const searchQuery = ((q as string) || "").trim();

      // Get all coaches first
      let allCoaches = await storage.getCoaches({});

      // Apply smart filtering
      let filteredCoaches = allCoaches;

      // Apply GM only filter
      if (gmOnly === "true") {
        filteredCoaches = filteredCoaches.filter(
          (c) => (c as any).isGM === true,
        );
      }

      // Apply division filter (dropdown)
      if (division && division !== "all") {
        const divMatches = getDivisionMatches(division as string);
        if (divMatches.length > 0) {
          filteredCoaches = filteredCoaches.filter((c) =>
            divMatches.some(
              (d) => c.divisionLevel?.toLowerCase() === d.toLowerCase(),
            ),
          );
        } else {
          filteredCoaches = filteredCoaches.filter(
            (c) =>
              c.divisionLevel?.toLowerCase() ===
              (division as string).toLowerCase(),
          );
        }
      }

      // Apply state filter (dropdown)
      if (state && state !== "all") {
        const normalizedState = normalizeState(state as string);
        if (normalizedState) {
          filteredCoaches = filteredCoaches.filter(
            (c) => c.state?.toUpperCase() === normalizedState,
          );
        }
      }

      // Apply position filter (dropdown)
      if (position && position !== "all") {
        filteredCoaches = filteredCoaches.filter((c) =>
          c.positionTitle
            ?.toLowerCase()
            .includes((position as string).toLowerCase()),
        );
      }

      // Apply smart text search if provided
      if (searchQuery) {
        const searchLower = searchQuery.toLowerCase();
        const searchTerms = searchLower
          .split(/\s+/)
          .filter((t) => t.length > 0);

        // Check for division aliases in search (only for standalone division terms)
        const divisionMatches = getDivisionMatches(searchLower);

        // Score and filter coaches
        const scoredCoaches = filteredCoaches.map((coach) => {
          let score = 0;
          const fullName =
            `${coach.firstName || ""} ${coach.lastName || ""}`.toLowerCase();
          const schoolName = (coach.schoolName || "").toLowerCase();
          const positionTitle = (coach.positionTitle || "").toLowerCase();
          const divisionLevel = (coach.divisionLevel || "").toLowerCase();
          const coachState = (coach.state || "").toLowerCase();
          const socialMedia = (coach.socialMedia || "").toLowerCase();

          // Check for division match (high priority)
          let divisionMatch = false;
          if (divisionMatches.length > 0) {
            divisionMatch = divisionMatches.some(
              (d) => divisionLevel === d.toLowerCase(),
            );
            if (divisionMatch) score += 100;
          }

          // Multi-term search (each term must match something in some field)
          let allTermsMatch = true;
          for (const term of searchTerms) {
            // Skip if term is a division alias we already matched
            const termDivisions = getDivisionMatches(term);
            if (termDivisions.length > 0) {
              // This term is a division keyword - check if coach matches
              if (
                !termDivisions.some((d) => divisionLevel === d.toLowerCase())
              ) {
                allTermsMatch = false;
                break;
              }
              score += 50;
              continue;
            }

            // Check if term is a state name/abbreviation - it should match EITHER state OR school name
            const termState = normalizeState(term);

            const termMatches =
              fullName.includes(term) ||
              schoolName.includes(term) ||
              positionTitle.includes(term) ||
              divisionLevel.includes(term) ||
              coachState.includes(term) ||
              socialMedia.includes(term) ||
              (termState && coachState === termState.toLowerCase());

            if (!termMatches) {
              allTermsMatch = false;
              break;
            }

            // Add score based on match quality
            if (fullName.includes(term)) score += 50;
            if (schoolName.includes(term)) score += 40;
            if (positionTitle.includes(term)) score += 30;
            if (divisionLevel.includes(term)) score += 20;
            if (socialMedia.includes(term)) score += 10;
          }

          // Exact match bonuses
          if (fullName === searchLower) score += 200;
          if (schoolName === searchLower) score += 150;
          if (positionTitle === searchLower) score += 100;

          // State match bonus
          const termState = normalizeState(searchLower);
          if (termState && coachState === termState.toLowerCase()) score += 80;

          return { coach, score, matches: allTermsMatch };
        });

        // Filter and sort by relevance
        filteredCoaches = scoredCoaches
          .filter((s) => s.matches)
          .sort((a, b) => b.score - a.score)
          .map((s) => s.coach);
      }

      const hasAccess = await getHasActiveSubscription(req);
      const result = hasAccess
        ? filteredCoaches
        : filteredCoaches.map(redactCoach);

      res.json({
        total: result.length,
        coaches: result,
      });
    } catch (error) {
      console.error("Error in smart search:", error);
      res.status(500).json({ error: "Failed to search coaches" });
    }
  });

  // Get coach counts by state for map view
  app.get("/api/coaches/by-state", async (req, res) => {
    try {
      const coaches = await storage.getCoaches({});
      const stateCounts: Record<string, number> = {};

      coaches.forEach((coach) => {
        const state = coach.state;
        if (state) {
          stateCounts[state] = (stateCounts[state] || 0) + 1;
        }
      });

      res.json({ stateCounts, total: coaches.length });
    } catch (error) {
      console.error("Error fetching coaches by state:", error);
      res.status(500).json({ error: "Failed to fetch coach distribution" });
    }
  });

  // Get all coaches with optional filters
  app.get("/api/coaches", coachesLimiter, async (req, res) => {
    try {
      const { division, search, state, position } = req.query;
      const coaches = await storage.getCoaches({
        division: division as string,
        search: search as string,
        state: state as string,
        position: position as string,
      });

      const hasAccess = await getHasActiveSubscription(req);
      const result = hasAccess ? coaches : coaches.map(redactCoach);

      res.json(result);
    } catch (error) {
      console.error("Error fetching coaches:", error);
      res.status(500).json({ error: "Failed to fetch coaches" });
    }
  });

  // Get single coach
  app.get("/api/coaches/:id", coachesLimiter, async (req, res) => {
    try {
      // Coach IDs are UUIDs (strings), not integers
      const coachId = String(req.params.id).trim();
      if (!coachId || coachId === 'undefined' || coachId === 'null') {
        return res.status(400).json({ error: "Invalid coach ID format" });
      }
      const coach = await storage.getCoach(coachId);
      if (!coach) {
        return res.status(404).json({ error: "Coach not found" });
      }

      const hasAccess = await getHasActiveSubscription(req);
      res.json(hasAccess ? coach : redactCoach(coach));
    } catch (error) {
      console.error("Error fetching coach:", error);
      res.status(500).json({ error: "Failed to fetch coach" });
    }
  });

  // Create new coach (admin only) - uses upsert to prevent duplicates
  app.post("/api/coaches", requireAdmin, async (req, res) => {
    try {
      const validatedData = insertCoachSchema.parse(req.body);
      const result = await storage.upsertCoach(validatedData, "admin_create");
      res.status(result.status === "added" ? 201 : 200).json({
        ...result.coach,
        _status: result.status,
        _movementAlertId: result.movementAlertId,
      });
    } catch (error) {
      console.error("Error creating coach:", error);
      res.status(400).json({ error: "Invalid coach data" });
    }
  });

  // Update coach (admin only)
  app.patch("/api/coaches/:id", requireAdmin, async (req, res) => {
    try {
      const coachId = req.params.id;
      
      if (!coachId || coachId === 'undefined' || coachId === 'null' || coachId.trim() === '') {
        return res.status(400).json({ error: 'Coach ID is required' });
      }

      const updates = req.body;
      console.log('[PATCH Coach] Updating ID:', coachId, 'Updates:', updates);

      const updateData: Record<string, any> = {};
      
      if (updates.firstName !== undefined) updateData.firstName = updates.firstName;
      if (updates.lastName !== undefined) updateData.lastName = updates.lastName;
      if (updates.email !== undefined) updateData.email = updates.email;
      if (updates.phone !== undefined) updateData.phone = updates.phone;
      if (updates.schoolName !== undefined) updateData.schoolName = updates.schoolName;
      if (updates.positionTitle !== undefined) updateData.positionTitle = updates.positionTitle;
      if (updates.twitter !== undefined) updateData.twitter = updates.twitter;
      if (updates.divisionLevel !== undefined) updateData.divisionLevel = updates.divisionLevel;
      if (updates.state !== undefined) updateData.state = updates.state;
      if (updates.bio !== undefined) updateData.bio = updates.bio;
      if (updates.socialMedia !== undefined) updateData.socialMedia = updates.socialMedia;

      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({ error: 'No fields to update' });
      }

      const coach = await storage.updateCoach(coachId, updateData);
      if (!coach) {
        console.log('[PATCH Coach] Coach not found for ID:', coachId);
        return res.status(404).json({ error: 'Coach not found' });
      }
      console.log('[PATCH Coach] Success - updated coach:', coach.id);
      res.json(coach);
    } catch (error: any) {
      console.error("[PATCH Coach] Error:", error.message);
      console.error("[PATCH Coach] Stack:", error.stack);
      res.status(500).json({ error: "Failed to update coach", details: error.message });
    }
  });

  // Delete coach (admin only)
  app.delete("/api/coaches/:id", requireAdmin, async (req, res) => {
    try {
      const coachId = req.params.id;
      if (!coachId || coachId === 'undefined' || coachId === 'null' || coachId.trim() === '') {
        return res.status(400).json({ error: "Coach ID is required" });
      }
      const deleted = await storage.deleteCoach(coachId);
      if (!deleted) {
        return res.status(404).json({ error: "Coach not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting coach:", error);
      res.status(500).json({ error: "Failed to delete coach" });
    }
  });

  // ===== COACHING CAROUSEL / MOVEMENTS ROUTES =====

  app.get("/api/coaching-movements", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      const movements = await storage.getRecentMovements(limit);
      res.json({ success: true, movements });
    } catch (error: any) {
      console.error("Error fetching movements:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/coaches/:id/movements", async (req, res) => {
    try {
      // Coach IDs are UUIDs (strings), not integers
      const coachId = String(req.params.id).trim();
      if (!coachId || coachId === 'undefined' || coachId === 'null') {
        return res.status(400).json({ error: "Invalid coach ID format" });
      }
      const movements = await storage.getMovementsByCoach(coachId);
      res.json({ success: true, movements });
    } catch (error: any) {
      console.error("Error fetching coach movements:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/record-movement", requireAdmin, async (req, res) => {
    try {
      const { coachId, toSchool, toPosition, movementType, notes } = req.body;

      if (!coachId) {
        return res.status(400).json({ error: "coachId is required" });
      }

      const coach = await storage.getCoach(coachId);
      if (!coach) {
        return res.status(404).json({ error: "Coach not found" });
      }

      const movement = await storage.recordCoachMovement({
        coachId,
        coachName: `${coach.firstName} ${coach.lastName}`,
        fromSchool: coach.schoolName || undefined,
        toSchool: toSchool || undefined,
        fromPosition: coach.positionTitle || undefined,
        toPosition: toPosition || undefined,
        movementType: movementType || "transfer",
        source: "manual",
        notes,
      });

      await storage.updateCoach(coachId, {
        schoolName: toSchool || coach.schoolName,
        positionTitle: toPosition || coach.positionTitle,
      });

      const notifiedCount = await storage.notifyUsersOfCoachMovement(
        coachId,
        movement,
      );

      res.json({
        success: true,
        movement,
        notifiedUsers: notifiedCount,
        message: `Movement recorded. ${notifiedCount} users notified.`,
      });
    } catch (error: any) {
      console.error("Error recording movement:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/mark-departure", requireAdmin, async (req, res) => {
    try {
      const { coachId, notes } = req.body;

      const coach = await storage.getCoach(coachId);
      if (!coach) {
        return res.status(404).json({ error: "Coach not found" });
      }

      const movement = await storage.recordCoachMovement({
        coachId,
        coachName: `${coach.firstName} ${coach.lastName}`,
        fromSchool: coach.schoolName || undefined,
        toSchool: undefined,
        fromPosition: coach.positionTitle || undefined,
        toPosition: undefined,
        movementType: "departure",
        source: "manual",
        notes,
      });

      await storage.updateCoach(coachId, {
        schoolName: undefined,
        positionTitle: "Unknown - No Longer at " + coach.schoolName,
      });

      const notifiedCount = await storage.notifyUsersOfCoachMovement(
        coachId,
        movement,
      );

      res.json({
        success: true,
        message: `Coach marked as departed. ${notifiedCount} users notified.`,
      });
    } catch (error: any) {
      console.error("Error marking departure:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/quick-update-coach", requireAdmin, async (req, res) => {
    try {
      const {
        coachId,
        schoolName,
        positionTitle,
        email,
        phone,
        recordMovement,
      } = req.body;

      const coach = await storage.getCoach(coachId);
      if (!coach) {
        return res.status(404).json({ error: "Coach not found" });
      }

      const schoolChanged = schoolName && schoolName !== coach.schoolName;
      const positionChanged =
        positionTitle && positionTitle !== coach.positionTitle;

      if (recordMovement && (schoolChanged || positionChanged)) {
        const movement = await storage.recordCoachMovement({
          coachId,
          coachName: `${coach.firstName} ${coach.lastName}`,
          fromSchool: coach.schoolName || undefined,
          toSchool: schoolName || coach.schoolName || undefined,
          fromPosition: coach.positionTitle || undefined,
          toPosition: positionTitle || coach.positionTitle || undefined,
          movementType: schoolChanged ? "transfer" : "promotion",
          source: "manual",
        });

        await storage.notifyUsersOfCoachMovement(coachId, movement);
      }

      await storage.updateCoach(coachId, {
        ...(schoolName && { schoolName }),
        ...(positionTitle && { positionTitle }),
        ...(email && { email }),
        ...(phone && { phone }),
      });

      res.json({ success: true, message: "Coach updated" });
    } catch (error: any) {
      console.error("Error updating coach:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // ===== USER NOTIFICATIONS =====

  app.get("/api/notifications", async (req, res) => {
    try {
      const userId =
        req.session?.userId ||
        (req.session?.isAdmin ? req.session?.adminId : null);
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const notifications = await storage.getUserNotifications(userId);
      const unreadCount = await storage.getUnreadNotificationCount(userId);

      res.json({
        success: true,
        notifications,
        unreadCount,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/notifications/unread-count", async (req, res) => {
    try {
      const userId =
        req.session?.userId ||
        (req.session?.isAdmin ? req.session?.adminId : null);
      if (!userId) {
        return res.json({ count: 0 });
      }

      const count = await storage.getUnreadNotificationCount(userId);
      res.json({ count });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/notifications/:id/read", async (req, res) => {
    try {
      const userId =
        req.session?.userId ||
        (req.session?.isAdmin ? req.session?.adminId : null);
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const idInt = parseInt(req.params.id, 10);
      if (isNaN(idInt)) {
        return res
          .status(400)
          .json({ error: "Invalid notification ID format" });
      }
      await storage.markNotificationRead(idInt);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/notifications/mark-all-read", async (req, res) => {
    try {
      const userId =
        req.session?.userId ||
        (req.session?.isAdmin ? req.session?.adminId : null);
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      await storage.markAllNotificationsRead(userId);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ===== SAVED COACHES ROUTES =====

  // Get user's saved coaches
  app.get("/api/saved-coaches", async (req, res) => {
    try {
      const userId =
        req.session?.userId ||
        (req.session?.isAdmin ? req.session?.adminId : null);
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const savedCoaches = await storage.getSavedCoaches(userId);
      res.json(savedCoaches);
    } catch (error) {
      console.error("Error fetching saved coaches:", error);
      res.status(500).json({ error: "Failed to fetch saved coaches" });
    }
  });

  // Get user's saved coach IDs (for quick checking)
  app.get("/api/saved-coaches/ids", async (req, res) => {
    try {
      const userId =
        req.session?.userId ||
        (req.session?.isAdmin ? req.session?.adminId : null);
      if (!userId) {
        return res.json({ ids: [] });
      }
      const ids = await storage.getSavedCoachIds(userId);
      res.json({ ids });
    } catch (error) {
      console.error("Error fetching saved coach IDs:", error);
      res.status(500).json({ error: "Failed to fetch saved coach IDs" });
    }
  });

  // Save a coach
  app.post("/api/saved-coaches", async (req, res) => {
    console.log("=== [POST /api/saved-coaches] START ===");

    try {
      // Get user ID from session
      const sessionUserId =
        req.session?.userId ||
        (req.session?.isAdmin ? req.session?.adminId : null);
      console.log("[SaveCoach] Session user ID:", sessionUserId);
      console.log("[SaveCoach] Session:", {
        userId: req.session?.userId,
        isAdmin: req.session?.isAdmin,
        adminId: req.session?.adminId,
        sessionId: req.sessionID,
      });

      if (!sessionUserId) {
        console.log("[SaveCoach] No userId found, returning 401");
        return res
          .status(401)
          .json({ error: "Not authenticated", requiresLogin: true });
      }

      const { coachId, priority, status } = req.body;
      console.log("[SaveCoach] Coach ID from body:", coachId);

      if (!coachId) {
        return res.status(400).json({ error: "Coach ID required" });
      }

      // Coach IDs are UUIDs (strings), not integers
      const coachIdStr = String(coachId).trim();
      if (!coachIdStr) {
        return res.status(400).json({ error: "Invalid coach ID format" });
      }

      // Verify user exists in users table (foreign key constraint)
      const userExists = await storage.getUser(sessionUserId);
      console.log(
        "[SaveCoach] User exists check:",
        userExists ? "found" : "not found",
      );

      if (!userExists) {
        console.log("[SaveCoach] ERROR: User not found in users table");
        return res.status(400).json({ error: "User not found" });
      }

      // Verify coach exists
      const coachExists = await storage.getCoach(coachIdStr);
      console.log(
        "[SaveCoach] Coach exists check:",
        coachExists ? "found" : "not found",
      );

      if (!coachExists) {
        console.log("[SaveCoach] ERROR: Coach not found in coaches table");
        return res.status(400).json({ error: "Coach not found" });
      }

      const saved = await storage.saveCoach(
        sessionUserId,
        coachIdStr,
        priority,
        status,
      );
      console.log("[SaveCoach] Insert successful:", saved);
      res.status(201).json({ success: true, savedCoach: saved });
    } catch (error: any) {
      console.error("=== [SaveCoach] ERROR ===");
      console.error("Name:", error.name);
      console.error("Message:", error.message);
      console.error("Code:", error.code);
      console.error("Detail:", error.detail);
      console.error("Stack:", error.stack);

      // Check for specific constraint errors
      if (error.message?.includes("foreign key constraint")) {
        return res.status(400).json({
          error: "Invalid user or coach ID",
          details: "The user or coach does not exist in the database",
        });
      }

      // Return more detailed error info for debugging
      res.status(500).json({ 
        error: "Failed to save coach", 
        details: error.message,
        code: error.code || null,
        dbDetail: error.detail || null 
      });
    }
  });

  // Unsave a coach
  app.delete("/api/saved-coaches/:coachId", async (req, res) => {
    try {
      const userId =
        req.session?.userId ||
        (req.session?.isAdmin ? req.session?.adminId : null);
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      // Coach IDs are UUIDs (strings), not integers
      const coachIdStr = String(req.params.coachId).trim();
      if (!coachIdStr) {
        return res.status(400).json({ error: "Invalid coach ID format" });
      }

      const removed = await storage.unsaveCoach(userId, coachIdStr);
      if (!removed) {
        return res.status(404).json({ error: "Saved coach not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error unsaving coach:", error);
      res.status(500).json({ error: "Failed to unsave coach" });
    }
  });

  // Update a saved coach (priority, status, notes)
  app.patch("/api/saved-coaches/:id", async (req, res) => {
    try {
      const userId =
        req.session?.userId ||
        (req.session?.isAdmin ? req.session?.adminId : null);
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      // Saved coach IDs are UUIDs (strings), not integers
      const savedCoachId = String(req.params.id).trim();
      if (!savedCoachId || savedCoachId === 'undefined' || savedCoachId === 'null') {
        return res.status(400).json({ error: "Invalid ID format" });
      }
      const { priority, status, notes } = req.body;

      const validPriorities = ["dream", "target", "backup", "safety"];
      const validStatuses = [
        "researching",
        "contacted",
        "responded",
        "interviewing",
        "meeting",
      ];

      if (priority && !validPriorities.includes(priority)) {
        return res.status(400).json({ error: "Invalid priority value" });
      }
      if (status && !validStatuses.includes(status)) {
        return res.status(400).json({ error: "Invalid status value" });
      }

      const updates: any = {};
      if (priority) updates.priority = priority;
      if (status) updates.status = status;
      if (notes !== undefined) updates.notes = notes;

      const updated = await storage.updateSavedCoach(userId, savedCoachId, updates);
      if (!updated) {
        return res.status(404).json({ error: "Saved coach not found" });
      }
      res.json(updated);
    } catch (error) {
      console.error("Error updating saved coach:", error);
      res.status(500).json({ error: "Failed to update saved coach" });
    }
  });

  // ===== COACHING CHANGES ROUTES =====

  app.get("/api/coaching-changes", async (req, res) => {
    try {
      const changes = await storage.getCoachingChanges();
      res.json(changes);
    } catch (error) {
      console.error("Error fetching coaching changes:", error);
      res.status(500).json({ error: "Failed to fetch coaching changes" });
    }
  });

  app.post("/api/coaching-changes", async (req, res) => {
    try {
      const validatedData = insertCoachingChangeSchema.parse(req.body);
      const change = await storage.createCoachingChange(validatedData);
      res.status(201).json(change);
    } catch (error) {
      console.error("Error creating coaching change:", error);
      res.status(400).json({ error: "Invalid coaching change data" });
    }
  });

  // ===== ROSTER OPPORTUNITIES ROUTES =====

  app.get("/api/roster-opportunities", async (req, res) => {
    try {
      const opportunities = await storage.getRosterOpportunities();
      res.json(opportunities);
    } catch (error) {
      console.error("Error fetching roster opportunities:", error);
      res.status(500).json({ error: "Failed to fetch roster opportunities" });
    }
  });

  app.post("/api/roster-opportunities", async (req, res) => {
    try {
      const validatedData = insertRosterOpportunitySchema.parse(req.body);
      const opportunity = await storage.createRosterOpportunity(validatedData);
      res.status(201).json(opportunity);
    } catch (error) {
      console.error("Error creating roster opportunity:", error);
      res.status(400).json({ error: "Invalid roster opportunity data" });
    }
  });

  // ===== STATS ENDPOINT =====

  app.get("/api/stats", async (req, res) => {
    try {
      const allCoaches = await storage.getCoaches();
      const stats = {
        totalCoaches: allCoaches.length,
        highPriority: allCoaches.filter((c) => c.priority === "High").length,
        withEmail: allCoaches.filter((c) => c.email).length,
        withPhone: allCoaches.filter((c) => c.phone).length,
      };
      res.json(stats);
    } catch (error) {
      console.error("Error calculating stats:", error);
      res.status(500).json({ error: "Failed to calculate stats" });
    }
  });

  // ===== DASHBOARD API (Player-Centric) =====

  app.get("/api/dashboard", async (req, res) => {
    try {
      const userPosition = (req.query.position as string) || "QB";
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      // Get all coaches count
      const allCoaches = await storage.getCoaches();

      // Get all schools count
      const allSchools = await db.select().from(schools);

      // Get coaching changes (hires/departures) from intel_extractions last 7 days
      const coachingChanges = await db
        .select()
        .from(intelExtractions)
        .where(
          and(
            or(
              eq(intelExtractions.extractionType, "coach_move"),
              eq(intelExtractions.extractionType, "hire"),
              eq(intelExtractions.extractionType, "departure"),
            ),
            eq(intelExtractions.status, "approved"),
            gte(intelExtractions.createdAt, sevenDaysAgo),
          ),
        )
        .orderBy(desc(intelExtractions.createdAt))
        .limit(10);

      // Get portal entries (player transfers) last 7 days
      const portalEntries = await db
        .select()
        .from(intelExtractions)
        .where(
          and(
            eq(intelExtractions.extractionType, "player_transfer"),
            eq(intelExtractions.status, "approved"),
            gte(intelExtractions.createdAt, sevenDaysAgo),
          ),
        )
        .orderBy(desc(intelExtractions.createdAt))
        .limit(10);

      // Get position-specific opportunities (schools that lost players at user's position)
      const positionOpportunities = await db
        .select()
        .from(intelExtractions)
        .where(
          and(
            eq(intelExtractions.extractionType, "player_transfer"),
            eq(intelExtractions.status, "approved"),
            eq(intelExtractions.position, userPosition),
            gte(intelExtractions.createdAt, thirtyDaysAgo),
          ),
        )
        .orderBy(desc(intelExtractions.createdAt));

      // Calculate hot opportunities (schools losing players at user's position)
      const hotOpportunities = positionOpportunities
        .slice(0, 10)
        .map((opp) => ({
          id: opp.id,
          schoolName: opp.fromSchool || "Unknown",
          reason: `Lost ${opp.playerName} (${opp.position})`,
          conference: "TBD",
          opportunityType: "Portal Exit",
          createdAt: opp.createdAt,
        }));

      // Get conference breakdown
      const conferenceStats = await db
        .select({
          conference: coaches.divisionLevel,
          count: sql<number>`COUNT(*)::int`,
        })
        .from(coaches)
        .groupBy(coaches.divisionLevel)
        .orderBy(desc(sql`COUNT(*)`))
        .limit(10);

      // Days until portal opens (Jan 2, 2026)
      const portalOpenDate = new Date("2026-01-02");
      const now = new Date();
      const daysUntilPortal = Math.max(
        0,
        Math.ceil(
          (portalOpenDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
        ),
      );

      res.json({
        success: true,
        stats: {
          totalCoaches: allCoaches.length,
          totalSchools: allSchools.length,
          coachingChangesCount: coachingChanges.length,
          positionOpportunitiesCount: positionOpportunities.length,
          daysUntilPortal,
        },
        coachingChanges,
        portalEntries,
        hotOpportunities,
        conferenceStats,
      });
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
      res.status(500).json({ error: "Failed to fetch dashboard data" });
    }
  });

  // ===== USER PROFILE ROUTES =====

  app.get("/api/user-profile", async (req, res) => {
    try {
      const userId = (req.session as any)?.userId || (req as any).user?.id;
      if (!userId) {
        return res.json({ profile: null });
      }

      const [profile] = await db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.userId, userId))
        .limit(1);

      if (!profile) {
        return res.json({ profile: null });
      }

      // Return profile as-is - the frontend handles JSON parsing
      res.json({ profile });
    } catch (error) {
      console.error("Error fetching user profile:", error);
      res.status(500).json({ error: "Failed to fetch profile" });
    }
  });

  app.post("/api/user-profile", async (req, res) => {
    try {
      const userId = (req.session as any)?.userId || (req as any).user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const {
        firstName,
        lastName,
        phone,
        email,
        position,
        currentSchool,
        graduationYear,
        height,
        weight,
        gpa,
        eligibility,
        yearsPlayed,
        hasRedshirt,
        transferCount,
        snapCount2024,
        snapCountTotal,
        snapCountSource,
        preferredDivisions,
        preferredConferences,
        preferredStates,
        bio,
        twitterHandle,
        filmLink,
      } = req.body;

      // Validation helpers
      const sanitizeString = (
        val: any,
        maxLength: number = 500,
      ): string | null => {
        if (!val || typeof val !== "string") return null;
        return (
          val
            .slice(0, maxLength)
            .replace(/<[^>]*>/g, "")
            .trim() || null
        );
      };

      const validatePhone = (val: any): string | null => {
        if (!val || typeof val !== "string") return null;
        const cleaned = val.replace(/[^\d\s()+-]/g, "").slice(0, 20);
        return cleaned || null;
      };

      const validateEmail = (val: any): string | null => {
        if (!val || typeof val !== "string") return null;
        const trimmed = val.slice(0, 254).trim().toLowerCase();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(trimmed) ? trimmed : null;
      };

      const validateUrl = (val: any): string | null => {
        if (!val || typeof val !== "string") return null;
        const trimmed = val.slice(0, 500).trim();
        try {
          const url = new URL(trimmed);
          const allowedHosts = [
            "hudl.com",
            "www.hudl.com",
            "youtube.com",
            "www.youtube.com",
            "youtu.be",
            "vimeo.com",
            "www.vimeo.com",
            "drive.google.com",
            "docs.google.com",
          ];
          if (url.protocol === "https:" || url.protocol === "http:") {
            if (
              allowedHosts.some(
                (host) =>
                  url.hostname === host || url.hostname.endsWith("." + host),
              )
            ) {
              return trimmed;
            }
          }
          return null;
        } catch {
          return null;
        }
      };

      // Upsert the profile
      const [existing] = await db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.userId, userId))
        .limit(1);

      // Helper to safely parse integers, returning null for invalid values
      const safeInt = (val: any): number | null => {
        if (val === null || val === undefined || val === "") return null;
        const parsed = parseInt(String(val), 10);
        return isNaN(parsed) ? null : parsed;
      };

      const profileData = {
        firstName: sanitizeString(firstName, 100),
        lastName: sanitizeString(lastName, 100),
        phone: validatePhone(phone),
        email: validateEmail(email),
        position: sanitizeString(position, 50),
        currentSchool: sanitizeString(currentSchool, 200),
        graduationYear: safeInt(graduationYear),
        height: sanitizeString(height, 20),
        weight: safeInt(weight),
        gpa: sanitizeString(gpa, 10),
        eligibility: sanitizeString(eligibility, 50),
        yearsPlayed: safeInt(yearsPlayed),
        hasRedshirt: hasRedshirt === true,
        transferCount: safeInt(transferCount) ?? 0,
        snapCount2024: safeInt(snapCount2024),
        snapCountTotal: safeInt(snapCountTotal),
        snapCountSource: sanitizeString(snapCountSource, 100),
        preferredDivisions: Array.isArray(preferredDivisions)
          ? JSON.stringify(preferredDivisions)
          : null,
        preferredConferences: Array.isArray(preferredConferences)
          ? JSON.stringify(preferredConferences)
          : null,
        preferredStates: Array.isArray(preferredStates)
          ? JSON.stringify(preferredStates)
          : null,
        bio: sanitizeString(bio, 2000),
        twitterHandle: sanitizeString(twitterHandle, 50),
        filmLink: validateUrl(filmLink),
        updatedAt: new Date(),
      };

      if (existing) {
        await db
          .update(userProfiles)
          .set(profileData)
          .where(eq(userProfiles.userId, userId));
      } else {
        await db.insert(userProfiles).values({
          userId,
          ...profileData,
        });
      }

      const [profile] = await db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.userId, userId))
        .limit(1);

      res.json({ success: true, profile });
    } catch (error) {
      console.error("Error saving user profile:", error);
      res.status(500).json({ error: "Failed to save profile" });
    }
  });

  // ===== USER WATCHLIST ROUTES =====

  app.get("/api/watchlist", async (req, res) => {
    try {
      const rawUserId = (req.session as any)?.userId || (req as any).user?.id;
      if (!rawUserId) {
        return res.json({ watchlist: [] });
      }
      const userId = String(rawUserId);

      const watchlistItems = await db
        .select({
          id: userWatchlist.id,
          schoolId: userWatchlist.schoolId,
          notes: userWatchlist.notes,
          createdAt: userWatchlist.createdAt,
          school: {
            id: schools.id,
            name: schools.name,
            conference: schools.conference,
            division: schools.division,
            state: schools.state,
          },
        })
        .from(userWatchlist)
        .leftJoin(schools, eq(userWatchlist.schoolId, schools.id))
        .where(eq(userWatchlist.userId, userId));

      res.json({ watchlist: watchlistItems });
    } catch (error) {
      console.error("Error fetching watchlist:", error);
      res.status(500).json({ error: "Failed to fetch watchlist" });
    }
  });

  app.post("/api/watchlist/:schoolId", async (req, res) => {
    try {
      const rawUserId = (req.session as any)?.userId || (req as any).user?.id;
      if (!rawUserId) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      const userId = String(rawUserId);

      const schoolId = req.params.schoolId;
      if (!schoolId || typeof schoolId !== "string") {
        return res.status(400).json({ error: "Invalid school ID format" });
      }
      const { notes } = req.body;

      // Check if already in watchlist
      const [existing] = await db
        .select()
        .from(userWatchlist)
        .where(
          and(
            eq(userWatchlist.userId, userId),
            eq(userWatchlist.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        await db.insert(userWatchlist).values({
          userId,
          schoolId,
          notes,
        });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error adding to watchlist:", error);
      res.status(500).json({ error: "Failed to add to watchlist" });
    }
  });

  app.delete("/api/watchlist/:schoolId", async (req, res) => {
    try {
      const rawUserId = (req.session as any)?.userId || (req as any).user?.id;
      if (!rawUserId) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      const userId = String(rawUserId);

      const schoolId = req.params.schoolId;
      if (!schoolId || typeof schoolId !== "string") {
        return res.status(400).json({ error: "Invalid school ID format" });
      }

      await db
        .delete(userWatchlist)
        .where(
          and(
            eq(userWatchlist.userId, userId),
            eq(userWatchlist.schoolId, schoolId),
          ),
        );

      res.json({ success: true });
    } catch (error) {
      console.error("Error removing from watchlist:", error);
      res.status(500).json({ error: "Failed to remove from watchlist" });
    }
  });

  // ===== COACH INTERACTIONS (CRM) ROUTES =====

  // Get interactions for a specific coach
  app.get("/api/coach-interactions/:coachId", async (req, res) => {
    try {
      const userId = (req.session as any)?.userId || (req as any).user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Coach IDs are UUIDs (strings), not integers
      const coachId = String(req.params.coachId).trim();
      if (!coachId || coachId === 'undefined' || coachId === 'null') {
        return res.status(400).json({ error: "Invalid coach ID format" });
      }
      const interactions = await storage.getCoachInteractions(
        coachId,
        userId,
      );
      const lastContact = await storage.getLastContactForCoach(
        coachId,
        userId,
      );
      const interactionCount = await storage.getInteractionCountForCoach(
        coachId,
        userId,
      );

      res.json({ interactions, lastContact, interactionCount });
    } catch (error) {
      console.error("Error fetching coach interactions:", error);
      res.status(500).json({ error: "Failed to fetch interactions" });
    }
  });

  // Get all interactions for current user
  app.get("/api/my-interactions", async (req, res) => {
    try {
      const userId = (req.session as any)?.userId || (req as any).user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const interactions = await storage.getCoachInteractionsForUser(
        userId,
        limit,
      );

      res.json({ interactions });
    } catch (error) {
      console.error("Error fetching user interactions:", error);
      res.status(500).json({ error: "Failed to fetch interactions" });
    }
  });

  // Log a new interaction
  app.post("/api/coach-interactions", async (req, res) => {
    try {
      const userId = (req.session as any)?.userId || (req as any).user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { coachId, actionType, notes } = req.body;
      if (!coachId || !actionType) {
        return res
          .status(400)
          .json({ error: "coachId and actionType are required" });
      }

      const validActions = [
        "email",
        "tweet",
        "text",
        "note",
        "call",
        "view",
        "star",
      ];
      if (!validActions.includes(actionType)) {
        return res.status(400).json({
          error: `Invalid actionType. Valid: ${validActions.join(", ")}`,
        });
      }

      const interaction = await storage.createCoachInteraction({
        coachId,
        userId,
        actionType,
        notes,
        contactedAt: new Date(),
      });

      res.json({ success: true, interaction });
    } catch (error) {
      console.error("Error logging coach interaction:", error);
      res.status(500).json({ error: "Failed to log interaction" });
    }
  });

  // ===== STARRED COACHES ROUTES =====

  // Get starred coaches for current user
  app.get("/api/starred-coaches", async (req, res) => {
    try {
      const userId = (req.session as any)?.userId || (req as any).user?.id;
      if (!userId) {
        return res.json({ starredCoachIds: [] });
      }

      const starredCoachIds = await storage.getStarredCoaches(userId);
      res.json({ starredCoachIds });
    } catch (error) {
      console.error("Error fetching starred coaches:", error);
      res.status(500).json({ error: "Failed to fetch starred coaches" });
    }
  });

  // Star a coach
  app.post("/api/starred-coaches/:coachId", async (req, res) => {
    try {
      const userId = (req.session as any)?.userId || (req as any).user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { coachId } = req.params;

      // Check if already starred
      const isStarred = await storage.isCoachStarred(coachId, userId);
      if (isStarred) {
        return res.json({ success: true, message: "Already starred" });
      }

      await storage.starCoach(coachId, userId);

      // Log the star action as an interaction
      await storage.createCoachInteraction({
        coachId,
        userId,
        actionType: "star",
        notes: "Marked as priority",
        contactedAt: new Date(),
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error starring coach:", error);
      res.status(500).json({ error: "Failed to star coach" });
    }
  });

  // Unstar a coach
  app.delete("/api/starred-coaches/:coachId", async (req, res) => {
    try {
      const userId = (req.session as any)?.userId || (req as any).user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { coachId } = req.params;
      await storage.unstarCoach(coachId, userId);

      res.json({ success: true });
    } catch (error) {
      console.error("Error unstarring coach:", error);
      res.status(500).json({ error: "Failed to unstar coach" });
    }
  });

  // ===== COACH TASKS/REMINDERS =====

  // Get user's coach tasks
  app.get("/api/coach-tasks", async (req, res) => {
    try {
      const userId = (req.session as any)?.userId || (req as any).user?.id;
      if (!userId) {
        return res.json({ tasks: [] });
      }

      const tasks = await storage.getCoachTasks(userId);
      res.json({ tasks });
    } catch (error) {
      console.error("Error fetching coach tasks:", error);
      res.status(500).json({ error: "Failed to fetch tasks" });
    }
  });

  // Get all tasks (admin only)
  app.get("/api/admin/coach-tasks", requireAdmin, async (req, res) => {
    try {
      const tasks = await storage.getCoachTasksForAdmin();
      res.json({ tasks });
    } catch (error) {
      console.error("Error fetching admin coach tasks:", error);
      res.status(500).json({ error: "Failed to fetch tasks" });
    }
  });

  // Create a coach task/reminder
  app.post("/api/coach-tasks", async (req, res) => {
    try {
      const userId = (req.session as any)?.userId || (req as any).user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { coachId, taskText, reminderDate } = req.body;

      if (!coachId || !taskText || !reminderDate) {
        return res.status(400).json({
          error: "Missing required fields: coachId, taskText, reminderDate",
        });
      }

      const task = await storage.createCoachTask({
        coachId,
        userId,
        taskText,
        reminderDate: new Date(reminderDate),
      });

      res.json({ success: true, task });
    } catch (error) {
      console.error("Error creating coach task:", error);
      res.status(500).json({ error: "Failed to create task" });
    }
  });

  // Update a coach task (mark complete, edit text/date)
  app.patch("/api/coach-tasks/:taskId", async (req, res) => {
    try {
      const userId = (req.session as any)?.userId || (req as any).user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { taskId } = req.params;
      const { completed, taskText, reminderDate } = req.body;

      const updates: any = {};
      if (completed !== undefined) updates.completed = completed;
      if (taskText !== undefined) updates.taskText = taskText;
      if (reminderDate !== undefined)
        updates.reminderDate = new Date(reminderDate);

      const task = await storage.updateCoachTask(taskId, userId, updates);
      if (!task) {
        return res.status(404).json({ error: "Task not found" });
      }

      res.json({ success: true, task });
    } catch (error) {
      console.error("Error updating coach task:", error);
      res.status(500).json({ error: "Failed to update task" });
    }
  });

  // Delete a coach task
  app.delete("/api/coach-tasks/:taskId", async (req, res) => {
    try {
      const userId = (req.session as any)?.userId || (req as any).user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { taskId } = req.params;
      const deleted = await storage.deleteCoachTask(taskId, userId);

      if (!deleted) {
        return res.status(404).json({ error: "Task not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting coach task:", error);
      res.status(500).json({ error: "Failed to delete task" });
    }
  });

  // ===== COACH MOVEMENT DETECTION ENDPOINTS =====

  // Get pending coach updates (admin only)
  app.get(
    "/api/admin/pending-coach-updates",
    requireAdmin,
    async (req, res) => {
      try {
        const status = req.query.status as string | undefined;
        const updates = await storage.getPendingCoachUpdates(status);
        res.json({ updates });
      } catch (error) {
        console.error("Error fetching pending coach updates:", error);
        res.status(500).json({ error: "Failed to fetch pending updates" });
      }
    },
  );

  // Get single pending coach update (admin only)
  app.get(
    "/api/admin/pending-coach-updates/:id",
    requireAdmin,
    async (req, res) => {
      try {
        const { id } = req.params;
        const update = await storage.getPendingCoachUpdate(id);
        if (!update) {
          return res.status(404).json({ error: "Update not found" });
        }
        res.json({ update });
      } catch (error) {
        console.error("Error fetching pending coach update:", error);
        res.status(500).json({ error: "Failed to fetch update" });
      }
    },
  );

  // Review pending coach update (admin only) - approve or dismiss
  app.post(
    "/api/admin/pending-coach-updates/:id/review",
    requireAdmin,
    async (req, res) => {
      try {
        const { id } = req.params;
        const { status } = req.body;

        if (!status || !["approved", "dismissed"].includes(status)) {
          return res
            .status(400)
            .json({ error: "Status must be 'approved' or 'dismissed'" });
        }

        const adminId = (req.session as any)?.userId || "admin";
        const update = await storage.reviewPendingCoachUpdate(
          id,
          status,
          adminId,
        );

        if (!update) {
          return res.status(404).json({ error: "Update not found" });
        }

        res.json({ success: true, update });
      } catch (error) {
        console.error("Error reviewing pending coach update:", error);
        res.status(500).json({ error: "Failed to review update" });
      }
    },
  );

  // Manual trigger for movement detection scan (admin only)
  app.post(
    "/api/admin/scan-coach-movements",
    requireAdmin,
    async (req, res) => {
      try {
        // Import and run the movement detection service
        const { scanCoachMovements } = await import(
          "./services/coachMovementDetection"
        );
        const results = await scanCoachMovements();
        res.json({ success: true, results });
      } catch (error) {
        console.error("Error scanning coach movements:", error);
        res.status(500).json({ error: "Failed to scan coach movements" });
      }
    },
  );

  // Update coach verification status (admin only)
  app.post("/api/admin/coaches/:id/verify", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (
        !status ||
        !["verified", "unverified", "movement_detected"].includes(status)
      ) {
        return res.status(400).json({ error: "Invalid verification status" });
      }

      const coach = await storage.updateCoachVerificationStatus(id, status);
      if (!coach) {
        return res.status(404).json({ error: "Coach not found" });
      }

      res.json({ success: true, coach });
    } catch (error) {
      console.error("Error updating coach verification status:", error);
      res.status(500).json({ error: "Failed to update verification status" });
    }
  });

  // ===== PENDING FIELD UPDATES (Smart Merge Conflicts) =====

  app.get(
    "/api/admin/pending-field-updates",
    requireAdmin,
    async (req, res) => {
      try {
        const { status } = req.query;
        const updates = await storage.getPendingFieldUpdates(status as string);

        const updatesWithCoaches = await Promise.all(
          updates.map(async (update) => {
            const coach = await storage.getCoach(update.coachId);
            return { ...update, coach };
          }),
        );

        res.json({ updates: updatesWithCoaches });
      } catch (error) {
        console.error("Error fetching pending field updates:", error);
        res.status(500).json({ error: "Failed to fetch updates" });
      }
    },
  );

  app.post(
    "/api/admin/pending-field-updates/:id/resolve",
    requireAdmin,
    async (req, res) => {
      try {
        const { id } = req.params;
        const { action } = req.body;

        if (!action || !["approved", "rejected"].includes(action)) {
          return res
            .status(400)
            .json({ error: "Action must be 'approved' or 'rejected'" });
        }

        const adminId = (req.session as any)?.userId || "admin";
        const update = await storage.resolvePendingFieldUpdate(
          id,
          action,
          adminId,
        );

        if (!update) {
          return res.status(404).json({ error: "Update not found" });
        }

        res.json({ success: true, update });
      } catch (error) {
        console.error("Error resolving pending field update:", error);
        res.status(500).json({ error: "Failed to resolve update" });
      }
    },
  );

  app.post(
    "/api/admin/pending-field-updates/bulk-resolve",
    requireAdmin,
    async (req, res) => {
      try {
        const { ids, action } = req.body;

        if (!ids || !Array.isArray(ids) || ids.length === 0) {
          return res
            .status(400)
            .json({ error: "ids must be a non-empty array" });
        }

        if (!action || !["approved", "rejected"].includes(action)) {
          return res
            .status(400)
            .json({ error: "Action must be 'approved' or 'rejected'" });
        }

        const adminId = (req.session as any)?.userId || "admin";
        const count = await storage.bulkResolvePendingFieldUpdates(
          ids,
          action,
          adminId,
        );

        res.json({ success: true, resolved: count });
      } catch (error) {
        console.error("Error bulk resolving pending field updates:", error);
        res.status(500).json({ error: "Failed to bulk resolve updates" });
      }
    },
  );

  // ===== MOVEMENT ALERTS (School Changes from Green Book Sync) =====

  app.get("/api/admin/movement-alerts", requireAdmin, async (req, res) => {
    try {
      const status = req.query.status as string | undefined;
      const alerts = await storage.getMovementAlerts(status);
      res.json({ alerts });
    } catch (error) {
      console.error("Error fetching movement alerts:", error);
      res.status(500).json({ error: "Failed to fetch movement alerts" });
    }
  });

  app.get(
    "/api/admin/movement-alerts/count",
    requireAdmin,
    async (req, res) => {
      try {
        const count = await storage.getMovementAlertsCount();
        res.json({ count });
      } catch (error) {
        console.error("Error fetching movement alerts count:", error);
        res.status(500).json({ error: "Failed to get count" });
      }
    },
  );

  app.get("/api/admin/movement-alerts/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const alert = await storage.getMovementAlert(id);
      if (!alert) {
        return res.status(404).json({ error: "Alert not found" });
      }
      res.json({ alert });
    } catch (error) {
      console.error("Error fetching movement alert:", error);
      res.status(500).json({ error: "Failed to fetch alert" });
    }
  });

  app.post(
    "/api/admin/movement-alerts/:id/resolve",
    requireAdmin,
    async (req, res) => {
      try {
        const { id } = req.params;
        const { action } = req.body;

        if (!action || !["confirmed", "dismissed"].includes(action)) {
          return res
            .status(400)
            .json({ error: "Action must be 'confirmed' or 'dismissed'" });
        }

        const adminId = (req.session as any)?.userId || "admin";
        const alert = await storage.resolveMovementAlert(id, action, adminId);

        if (!alert) {
          return res.status(404).json({ error: "Alert not found" });
        }

        res.json({ success: true, alert });
      } catch (error) {
        console.error("Error resolving movement alert:", error);
        res.status(500).json({ error: "Failed to resolve alert" });
      }
    },
  );

  app.patch(
    "/api/admin/movement-alerts/:id",
    requireAdmin,
    async (req, res) => {
      try {
        const { id } = req.params;
        const updates = req.body;

        const alert = await storage.updateMovementAlert(id, updates);
        if (!alert) {
          return res.status(404).json({ error: "Alert not found" });
        }

        res.json({ success: true, alert });
      } catch (error) {
        console.error("Error updating movement alert:", error);
        res.status(500).json({ error: "Failed to update alert" });
      }
    },
  );

  // Coach Movement History
  app.get(
    "/api/admin/coaches/:coachId/movement-history",
    requireAdmin,
    async (req, res) => {
      try {
        const { coachId } = req.params;
        const history = await storage.getCoachMovementHistory(coachId);
        res.json({ history });
      } catch (error) {
        console.error("Error fetching coach movement history:", error);
        res.status(500).json({ error: "Failed to fetch movement history" });
      }
    },
  );

  // Twitter Cross-Reference for Movement Alert
  app.post(
    "/api/admin/movement-alerts/:id/twitter-check",
    requireAdmin,
    async (req, res) => {
      try {
        const { id } = req.params;
        const alert = await storage.getMovementAlert(id);

        if (!alert) {
          return res.status(404).json({ error: "Alert not found" });
        }

        // Get coach's Twitter handle
        const coach = await storage.getCoach(alert.coachId);
        if (!coach?.twitter) {
          return res.status(400).json({ error: "Coach has no Twitter handle" });
        }

        // Import and use the Twitter cross-reference function
        const { checkTwitterBioForSchool } = await import(
          "./services/twitter-service"
        );

        const targetSchool = alert.incomingSchool || "";
        const result = await checkTwitterBioForSchool(
          coach.twitter,
          targetSchool,
        );

        // Update the alert with Twitter confirmation data
        if (result.confirmed || result.bioText) {
          await storage.updateMovementAlert(id, {
            twitterConfirmed: result.confirmed,
            twitterConfidenceScore: result.confidenceScore,
            twitterBioText: result.bioText,
            twitterEvidenceUrl: result.evidenceUrl,
          });
        }

        res.json({
          success: true,
          twitterConfirmed: result.confirmed,
          confidenceScore: result.confidenceScore,
          bioText: result.bioText,
          evidenceUrl: result.evidenceUrl,
        });
      } catch (error) {
        console.error("Error checking Twitter for movement alert:", error);
        res.status(500).json({ error: "Failed to check Twitter" });
      }
    },
  );

  // ===== ADMIN LEADS =====

  app.get("/api/admin/leads", requireAdmin, async (req, res) => {
    try {
      const leads = await db
        .select()
        .from(playerLeads)
        .orderBy(desc(playerLeads.createdAt));
      res.json({ leads });
    } catch (error) {
      console.error("Error fetching leads:", error);
      res.status(500).json({ error: "Failed to fetch leads" });
    }
  });

  app.get("/api/admin/leads/stats", requireAdmin, async (req, res) => {
    try {
      const allLeads = await db.select().from(playerLeads);
      const total = allLeads.length;
      const highConfidence = allLeads.filter(
        (l) => (l.confidenceScore || 0) >= 80,
      ).length;
      const newLeads = allLeads.filter((l) => l.leadStatus === "new").length;
      const contacted = allLeads.filter(
        (l) => l.leadStatus === "contacted",
      ).length;
      res.json({ total, highConfidence, newLeads, contacted });
    } catch (error) {
      console.error("Error fetching lead stats:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  app.patch("/api/admin/leads/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { leadStatus, priority, notes } = req.body;

      const updateData: any = { updatedAt: new Date() };
      if (leadStatus !== undefined) updateData.leadStatus = leadStatus;
      if (priority !== undefined) updateData.priority = priority;
      if (notes !== undefined) updateData.notes = notes;
      if (leadStatus === "contacted") updateData.contactedAt = new Date();

      const [updated] = await db
        .update(playerLeads)
        .set(updateData)
        .where(eq(playerLeads.id, id))
        .returning();

      if (!updated) {
        return res.status(404).json({ error: "Lead not found" });
      }

      res.json({ success: true, lead: updated });
    } catch (error) {
      console.error("Error updating lead:", error);
      res.status(500).json({ error: "Failed to update lead" });
    }
  });

  app.delete("/api/admin/leads/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;

      const [deleted] = await db
        .delete(playerLeads)
        .where(eq(playerLeads.id, id))
        .returning();

      if (!deleted) {
        return res.status(404).json({ error: "Lead not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting lead:", error);
      res.status(500).json({ error: "Failed to delete lead" });
    }
  });

  // CONVERT LEAD TO NEW USER
  // Creates a new user account from lead data with temporary password
  app.post("/api/admin/leads/:id/convert", requireAdmin, async (req, res) => {
    try {
      const leadId = String(req.params.id);
      const { email, temporaryPassword } = req.body;

      if (!email || !temporaryPassword) {
        return res
          .status(400)
          .json({ error: "Email and temporary password are required" });
      }

      // Fetch the lead
      const [lead] = await db
        .select()
        .from(playerLeads)
        .where(eq(playerLeads.id, leadId))
        .limit(1);

      if (!lead) {
        return res.status(404).json({ error: "Lead not found" });
      }

      if (lead.leadStatus === "converted") {
        return res
          .status(400)
          .json({ error: "Lead has already been converted" });
      }

      // Check if email already exists
      const [existingUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (existingUser) {
        return res
          .status(400)
          .json({ error: "Email already registered. Use assign instead." });
      }

      // Hash the password
      const hashedPassword = await hashPassword(temporaryPassword);

      // Create new user with lead data
      const [newUser] = await db
        .insert(users)
        .values({
          email,
          password: hashedPassword,
          name: lead.playerName || null,
          position: lead.position || null,
          twitterHandle: lead.twitterHandle || null,
          subscriptionStatus: "inactive",
          profileCompleted: false,
        })
        .returning();

      // Update the lead to mark as converted
      await db
        .update(playerLeads)
        .set({
          leadStatus: "converted",
          userId: newUser.id,
          convertedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(playerLeads.id, leadId));

      console.log(
        `[LEAD CONVERT] Lead ${leadId} converted to user ${newUser.id} (${email})`,
      );

      // Create admin notification for lead conversion
      await db.insert(userNotifications).values({
        userId: null,
        type: "lead_converted",
        title: "Lead Converted",
        message: `${lead.playerName || email} has been converted to a user account.`,
        link: "/admin?tab=leads",
      });

      res.json({ success: true, userId: newUser.id, email: newUser.email });
    } catch (error) {
      console.error("Error converting lead:", error);
      res.status(500).json({ error: "Failed to convert lead" });
    }
  });

  // ASSIGN LEAD TO EXISTING USER
  // Links a lead to an existing user account
  app.post("/api/admin/leads/:id/assign", requireAdmin, async (req, res) => {
    try {
      const leadId = String(req.params.id);
      const { existingUserId } = req.body;

      if (!existingUserId) {
        return res.status(400).json({ error: "Existing user ID is required" });
      }

      const userId = String(existingUserId);

      // Fetch the lead
      const [lead] = await db
        .select()
        .from(playerLeads)
        .where(eq(playerLeads.id, leadId))
        .limit(1);

      if (!lead) {
        return res.status(404).json({ error: "Lead not found" });
      }

      // Validate the existing user
      const [existingUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      if (!existingUser) {
        return res.status(404).json({ error: "User not found" });
      }

      // Update the lead
      await db
        .update(playerLeads)
        .set({
          leadStatus: "converted",
          userId: userId,
          convertedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(playerLeads.id, leadId));

      // Update user profile with lead data if fields are empty
      const updateData: any = {};
      if (!existingUser.position && lead.position) {
        updateData.position = lead.position;
      }
      if (!existingUser.twitterHandle && lead.twitterHandle) {
        updateData.twitterHandle = lead.twitterHandle;
      }
      if (!existingUser.name && lead.playerName) {
        updateData.name = lead.playerName;
      }

      if (Object.keys(updateData).length > 0) {
        await db.update(users).set(updateData).where(eq(users.id, userId));
      }

      console.log(
        `[LEAD ASSIGN] Lead ${leadId} assigned to existing user ${userId}`,
      );
      res.json({
        success: true,
        userId,
        fieldsUpdated: Object.keys(updateData),
      });
    } catch (error) {
      console.error("Error assigning lead:", error);
      res.status(500).json({ error: "Failed to assign lead" });
    }
  });

  // BULK ADD COACHES TO USER BOARD
  // Admin sets up a user's board with matching coaches instantly
  app.post(
    "/api/admin/users/:userId/bulk-add-coaches",
    requireAdmin,
    async (req, res) => {
      try {
        const userId = String(req.params.userId);
        const { filters } = req.body;

        // Validate user exists
        const [targetUser] = await db
          .select()
          .from(users)
          .where(eq(users.id, userId))
          .limit(1);

        if (!targetUser) {
          return res.status(404).json({ error: "User not found" });
        }

        // Build query conditions
        const conditions: any[] = [];

        if (filters?.state) {
          conditions.push(eq(coaches.state, filters.state));
        }
        if (filters?.division) {
          conditions.push(eq(coaches.divisionLevel, filters.division));
        }
        if (filters?.position) {
          conditions.push(
            ilike(coaches.positionTitle, `%${filters.position}%`),
          );
        }

        // Query matching coaches
        let matchingCoaches;
        if (conditions.length > 0) {
          matchingCoaches = await db
            .select({ id: coaches.id })
            .from(coaches)
            .where(and(...conditions))
            .limit(50); // Cap at 50 coaches per bulk add
        } else {
          matchingCoaches = await db
            .select({ id: coaches.id })
            .from(coaches)
            .limit(50);
        }

        // Get existing saved coaches for this user
        const existingSaved = await db
          .select({ coachId: savedCoaches.coachId })
          .from(savedCoaches)
          .where(eq(savedCoaches.userId, userId));

        const existingCoachIds = new Set(existingSaved.map((s) => s.coachId));

        // Insert new coaches (skip duplicates)
        let addedCount = 0;
        for (const coach of matchingCoaches) {
          if (!existingCoachIds.has(coach.id)) {
            try {
              await db.insert(savedCoaches).values({
                userId,
                coachId: coach.id,
                status: "researching",
                priority: "target",
              });
              addedCount++;
            } catch (err: any) {
              // Skip duplicate constraint errors silently
              if (err.code !== "23505") {
                console.error(`Error adding coach ${coach.id}:`, err.message);
              }
            }
          }
        }

        console.log(
          `[BULK ADD] Added ${addedCount} coaches to user ${userId}'s board`,
        );
        res.json({
          success: true,
          count: addedCount,
          totalMatched: matchingCoaches.length,
        });
      } catch (error) {
        console.error("Error bulk adding coaches:", error);
        res.status(500).json({ error: "Failed to bulk add coaches" });
      }
    },
  );

  // ===== ADMIN OUTREACH (Coach Business Development) =====

  // Get all outreach interactions with coach info
  app.get("/api/admin/outreach", requireAdmin, async (req, res) => {
    try {
      const interactions = await db
        .select({
          id: coachInteractions.id,
          coachId: coachInteractions.coachId,
          userId: coachInteractions.userId,
          actionType: coachInteractions.actionType,
          interactionType: coachInteractions.interactionType,
          direction: coachInteractions.direction,
          status: coachInteractions.status,
          coachReaction: coachInteractions.coachReaction,
          notes: coachInteractions.notes,
          followUpDate: coachInteractions.followUpDate,
          duration: coachInteractions.duration,
          contactedAt: coachInteractions.contactedAt,
          createdAt: coachInteractions.createdAt,
          coachFirstName: coaches.firstName,
          coachLastName: coaches.lastName,
          coachSchool: coaches.schoolName,
          coachPosition: coaches.positionTitle,
        })
        .from(coachInteractions)
        .leftJoin(coaches, eq(coachInteractions.coachId, coaches.id))
        .orderBy(desc(coachInteractions.createdAt))
        .limit(200);

      // Map to include coachName for frontend compatibility
      const mappedInteractions = interactions.map((i) => ({
        ...i,
        coachName:
          i.coachFirstName && i.coachLastName
            ? `${i.coachFirstName} ${i.coachLastName}`
            : i.coachFirstName || i.coachLastName || null,
      }));

      res.json({ interactions: mappedInteractions });
    } catch (error) {
      console.error("Error fetching outreach:", error);
      res.status(500).json({ error: "Failed to fetch outreach" });
    }
  });

  // Get outreach stats
  app.get("/api/admin/outreach/stats", requireAdmin, async (req, res) => {
    try {
      const allInteractions = await db.select().from(coachInteractions);

      const now = new Date();
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

      const thisWeek = allInteractions.filter(
        (i) => i.createdAt && new Date(i.createdAt) >= weekAgo,
      ).length;

      const pendingFollowups = allInteractions.filter(
        (i) =>
          i.followUpDate &&
          new Date(i.followUpDate) <= now &&
          i.status !== "completed",
      ).length;

      const positiveReactions = allInteractions.filter(
        (i) =>
          i.coachReaction === "positive" || i.coachReaction === "interested",
      ).length;

      // Count unique coaches contacted this month
      const coachesThisMonth = new Set(
        allInteractions
          .filter((i) => i.createdAt && new Date(i.createdAt) >= monthAgo)
          .map((i) => i.coachId),
      ).size;

      res.json({
        thisWeek,
        pendingFollowups,
        positiveReactions,
        coachesThisMonth,
      });
    } catch (error) {
      console.error("Error fetching outreach stats:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  // Get coaches needing follow-up
  app.get("/api/admin/outreach/follow-ups", requireAdmin, async (req, res) => {
    try {
      const now = new Date();
      const followUps = await db
        .select({
          id: coachInteractions.id,
          coachId: coachInteractions.coachId,
          interactionType: coachInteractions.interactionType,
          notes: coachInteractions.notes,
          followUpDate: coachInteractions.followUpDate,
          coachReaction: coachInteractions.coachReaction,
          coachFirstName: coaches.firstName,
          coachLastName: coaches.lastName,
          coachSchool: coaches.schoolName,
          coachPosition: coaches.positionTitle,
        })
        .from(coachInteractions)
        .leftJoin(coaches, eq(coachInteractions.coachId, coaches.id))
        .where(
          and(
            sql`${coachInteractions.followUpDate} IS NOT NULL`,
            sql`${coachInteractions.followUpDate} <= ${now}`,
          ),
        )
        .orderBy(coachInteractions.followUpDate);

      // Map to include coachName for frontend compatibility
      const mappedFollowUps = followUps.map((fu) => ({
        ...fu,
        coachName:
          fu.coachFirstName && fu.coachLastName
            ? `${fu.coachFirstName} ${fu.coachLastName}`
            : fu.coachFirstName || fu.coachLastName || null,
      }));

      res.json({ followUps: mappedFollowUps });
    } catch (error) {
      console.error("Error fetching follow-ups:", error);
      res.status(500).json({ error: "Failed to fetch follow-ups" });
    }
  });

  // Get reactions dashboard data
  app.get("/api/admin/outreach/reactions", requireAdmin, async (req, res) => {
    try {
      const allInteractions = await db
        .select({
          id: coachInteractions.id,
          coachId: coachInteractions.coachId,
          interactionType: coachInteractions.interactionType,
          coachReaction: coachInteractions.coachReaction,
          notes: coachInteractions.notes,
          createdAt: coachInteractions.createdAt,
          coachFirstName: coaches.firstName,
          coachLastName: coaches.lastName,
          coachSchool: coaches.schoolName,
        })
        .from(coachInteractions)
        .leftJoin(coaches, eq(coachInteractions.coachId, coaches.id))
        .where(sql`${coachInteractions.coachReaction} IS NOT NULL`)
        .orderBy(desc(coachInteractions.createdAt));

      // Group by reaction type with mapped coachName
      const byReaction: Record<string, any[]> = {};
      allInteractions.forEach((i) => {
        const reaction = i.coachReaction || "unknown";
        if (!byReaction[reaction]) byReaction[reaction] = [];
        byReaction[reaction].push({
          ...i,
          coachName:
            i.coachFirstName && i.coachLastName
              ? `${i.coachFirstName} ${i.coachLastName}`
              : i.coachFirstName || i.coachLastName || null,
        });
      });

      res.json({ reactions: byReaction, total: allInteractions.length });
    } catch (error) {
      console.error("Error fetching reactions:", error);
      res.status(500).json({ error: "Failed to fetch reactions" });
    }
  });

  // Create new outreach interaction
  app.post("/api/admin/outreach", requireAdmin, async (req, res) => {
    try {
      const adminId =
        (req.session as any)?.userId || (req.session as any)?.adminId;
      const {
        coachId,
        interactionType,
        direction,
        status,
        coachReaction,
        notes,
        followUpDate,
        duration,
      } = req.body;

      if (!coachId || !interactionType) {
        return res
          .status(400)
          .json({ error: "coachId and interactionType are required" });
      }

      const [interaction] = await db
        .insert(coachInteractions)
        .values({
          coachId,
          userId: adminId,
          actionType: interactionType, // keep for backward compatibility
          interactionType,
          direction: direction || "outbound",
          status: status || "completed",
          coachReaction,
          notes,
          followUpDate: followUpDate ? new Date(followUpDate) : null,
          duration,
          contactedAt: new Date(),
        })
        .returning();

      res.json({ success: true, interaction });
    } catch (error) {
      console.error("Error creating outreach:", error);
      res.status(500).json({ error: "Failed to create outreach" });
    }
  });

  // Update outreach interaction
  app.patch("/api/admin/outreach/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { status, coachReaction, notes, followUpDate } = req.body;

      const updateData: any = {};
      if (status !== undefined) updateData.status = status;
      if (coachReaction !== undefined) updateData.coachReaction = coachReaction;
      if (notes !== undefined) updateData.notes = notes;
      if (followUpDate !== undefined)
        updateData.followUpDate = followUpDate ? new Date(followUpDate) : null;

      const [updated] = await db
        .update(coachInteractions)
        .set(updateData)
        .where(eq(coachInteractions.id, id))
        .returning();

      if (!updated) {
        return res.status(404).json({ error: "Interaction not found" });
      }

      res.json({ success: true, interaction: updated });
    } catch (error) {
      console.error("Error updating outreach:", error);
      res.status(500).json({ error: "Failed to update" });
    }
  });

  // ===== ADMIN BOARD =====

  app.get("/api/admin/board", requireAdmin, async (req, res) => {
    try {
      const boardCoaches = await storage.getAdminBoardCoaches();
      res.json({ coaches: boardCoaches });
    } catch (error) {
      console.error("Error fetching admin board:", error);
      res.status(500).json({ error: "Failed to fetch board" });
    }
  });

  app.post("/api/admin/board", requireAdmin, async (req, res) => {
    try {
      const { coachId, status, priority, notes } = req.body;

      if (!coachId) {
        return res.status(400).json({ error: "coachId is required" });
      }

      const boardCoach = await storage.addToAdminBoard(coachId, {
        status,
        priority,
        notes,
      });
      res.json({ success: true, boardCoach });
    } catch (error) {
      console.error("Error adding to admin board:", error);
      res.status(500).json({ error: "Failed to add to board" });
    }
  });

  app.patch("/api/admin/board/:coachId", requireAdmin, async (req, res) => {
    try {
      const { coachId } = req.params;
      const { status, priority, notes, nextFollowupAt, followupNote } =
        req.body;

      const updated = await storage.updateAdminBoardCoach(coachId, {
        status,
        priority,
        notes,
        nextFollowupAt,
        followupNote,
      });

      if (!updated) {
        return res.status(404).json({ error: "Coach not on board" });
      }

      res.json({ success: true, boardCoach: updated });
    } catch (error) {
      console.error("Error updating admin board coach:", error);
      res.status(500).json({ error: "Failed to update board coach" });
    }
  });

  app.delete("/api/admin/board/:coachId", requireAdmin, async (req, res) => {
    try {
      const { coachId } = req.params;
      await storage.removeFromAdminBoard(coachId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error removing from admin board:", error);
      res.status(500).json({ error: "Failed to remove from board" });
    }
  });

  // Admin Contact Logs
  app.get(
    "/api/admin/board/:coachId/contacts",
    requireAdmin,
    async (req, res) => {
      try {
        const { coachId } = req.params;
        const logs = await storage.getContactLogs(coachId);
        res.json({ logs });
      } catch (error) {
        console.error("Error fetching contact logs:", error);
        res.status(500).json({ error: "Failed to fetch contact logs" });
      }
    },
  );

  app.post(
    "/api/admin/board/:coachId/contacts",
    requireAdmin,
    async (req, res) => {
      try {
        const { coachId } = req.params;
        const { contactType, result, notes, followupDate } = req.body;

        if (!contactType) {
          return res.status(400).json({ error: "contactType is required" });
        }

        const log = await storage.logContact({
          coachId,
          contactType,
          result,
          notes,
          followupDate: followupDate ? new Date(followupDate) : undefined,
        });

        res.json({ success: true, log });
      } catch (error) {
        console.error("Error logging contact:", error);
        res.status(500).json({ error: "Failed to log contact" });
      }
    },
  );

  // Admin Coach-User Links
  app.get("/api/admin/board/:coachId/users", requireAdmin, async (req, res) => {
    try {
      const { coachId } = req.params;
      const links = await storage.getLinkedUsers(coachId);
      res.json({ links });
    } catch (error) {
      console.error("Error fetching linked users:", error);
      res.status(500).json({ error: "Failed to fetch linked users" });
    }
  });

  app.post(
    "/api/admin/board/:coachId/users",
    requireAdmin,
    async (req, res) => {
      try {
        const { coachId } = req.params;
        const { userId, notes } = req.body;

        if (!userId) {
          return res.status(400).json({ error: "userId is required" });
        }

        const link = await storage.linkUserToCoach(
          coachId,
          userId,
          "admin",
          notes,
        );
        res.json({ success: true, link });
      } catch (error) {
        console.error("Error linking user to coach:", error);
        res.status(500).json({ error: "Failed to link user" });
      }
    },
  );

  app.delete(
    "/api/admin/board/:coachId/users/:userId",
    requireAdmin,
    async (req, res) => {
      try {
        const { coachId, userId } = req.params;
        await storage.unlinkUserFromCoach(coachId, userId);
        res.json({ success: true });
      } catch (error) {
        console.error("Error unlinking user from coach:", error);
        res.status(500).json({ error: "Failed to unlink user" });
      }
    },
  );

  // ===== FILE UPLOAD ENDPOINT (admin only) =====

  app.post(
    "/api/upload",
    requireAdmin,
    upload.single("file"),
    async (req, res) => {
      try {
        if (!req.file) {
          return res.status(400).json({ error: "No file uploaded" });
        }

        const file = req.file;
        let rows: any[] = [];

        if (file.originalname.endsWith(".csv")) {
          const content = file.buffer.toString("utf-8");
          rows = parse(content, {
            columns: true,
            skip_empty_lines: true,
            trim: true,
          });
        } else if (
          file.originalname.endsWith(".xlsx") ||
          file.originalname.endsWith(".xls")
        ) {
          const workbook = new ExcelJS.Workbook();
          await workbook.xlsx.load(file.buffer);
          const worksheet = workbook.worksheets[0];
          rows = [];
          worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
            if (rowNumber === 1) return; // Skip header if needed
            const rowData: any = {};
            row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
              const header = String(worksheet.getRow(1).getCell(colNumber).value || '');
              if (header) {
                rowData[header] = cell.value;
              }
            });
            rows.push(rowData);
          });
        } else {
          return res
            .status(400)
            .json({ error: "Unsupported file format. Use CSV or Excel." });
        }

        const results = {
          added: 0,
          updated: 0,
          skipped: 0,
          protected: 0,
          conflicts: 0,
          errors: [] as string[],
        };

        const getField = (row: any, ...keys: string[]): string | null => {
          for (const key of keys) {
            const normalizedKey = Object.keys(row).find(
              (k) =>
                k.toLowerCase().replace(/[_\s-]/g, "") ===
                key.toLowerCase().replace(/[_\s-]/g, ""),
            );
            if (normalizedKey && row[normalizedKey]) {
              return String(row[normalizedKey]).trim();
            }
          }
          return null;
        };

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const rowNum = i + 2;
          try {
            const name = getField(
              row,
              "Name",
              "CoachName",
              "Coach_Name",
              "COACH_NAME",
              "FullName",
              "Full_Name",
              "Coach",
            );
            const school = getField(
              row,
              "School",
              "SchoolName",
              "School_Name",
              "College",
              "University",
              "Institution",
              "SCHOOL",
            );
            const position =
              getField(
                row,
                "Position",
                "Title",
                "Role",
                "JobTitle",
                "Job_Title",
                "POSITION",
              ) || "Staff";
            const division =
              getField(row, "Division", "Div", "DIVISION", "Level") || "FBS";
            const conference = getField(
              row,
              "Conference",
              "Conf",
              "CONFERENCE",
              "League",
            );
            const email = getField(
              row,
              "Email",
              "E-mail",
              "EmailAddress",
              "Email_Address",
              "PrimaryEmail",
              "Primary_Email",
              "EMAIL",
              "Mail",
            );
            const phone = getField(
              row,
              "Phone",
              "Cell",
              "CellPhone",
              "Cell_Phone",
              "Mobile",
              "MobilePhone",
              "PHONE",
              "Telephone",
              "PhoneNumber",
            );
            const twitter = getField(
              row,
              "Twitter",
              "TwitterHandle",
              "Twitter_Handle",
              "Handle",
              "X",
              "Social",
              "TWITTER",
            );

            if (!name || !school) {
              results.skipped++;
              results.errors.push(`Row ${rowNum}: Missing name or school`);
              continue;
            }

            const incomingData: InsertCoach = {
              name,
              school,
              positionTitle: position,
              schoolName: school,
              division,
              conference,
              email,
              phone,
              twitter,
              isPremium: true,
              priority: "Medium",
              followUps: 0,
            };

            // Check for existing coach by name and school
            const allCoaches = await storage.getCoaches({ search: name });
            const existingCoach = allCoaches.find(
              (c) =>
                c.name?.toLowerCase() === name.toLowerCase() &&
                (c.school?.toLowerCase() === school.toLowerCase() ||
                  c.schoolName?.toLowerCase() === school.toLowerCase()),
            );

            if (existingCoach) {
              // Smart merge: protect existing data, flag conflicts
              const mergeResult = await storage.smartMergeCoach(
                existingCoach,
                incomingData,
                "manual_import",
              );

              if (mergeResult.updated.length > 0) {
                results.updated++;
              }
              results.protected += mergeResult.protected.length;
              results.conflicts += mergeResult.conflicts.length;
            } else {
              // Use upsert to catch duplicates by name even if school differs
              const upsertResult = await storage.upsertCoach(
                incomingData,
                "manual_import",
              );
              if (upsertResult.status === "added") {
                results.added++;
              } else if (upsertResult.status === "movement_detected") {
                results.updated++;
              }
            }
          } catch (err: any) {
            results.errors.push(`Row ${rowNum}: ${err.message || err}`);
          }
        }

        const conflictMessage =
          results.conflicts > 0
            ? ` ${results.conflicts} field conflicts need review.`
            : "";

        res.json({
          message: `Upload complete: ${results.added} new, ${results.updated} updated, ${results.protected} fields protected.${conflictMessage}`,
          totalRows: rows.length,
          ...results,
        });
      } catch (error) {
        console.error("Error processing upload:", error);
        res.status(500).json({ error: "Failed to process file upload" });
      }
    },
  );

  // ===== STRIPE ROUTES =====

  // Get Stripe publishable key for frontend
  app.get("/api/stripe/config", (req, res) => {
    try {
      const publishableKey = getStripePublishableKey();
      res.json({
        publishableKey,
        prices: {
          plus: process.env.STRIPE_PRICE_PLUS || null,
          pro: process.env.STRIPE_PRICE_PRO || null,
        },
      });
    } catch (error) {
      console.error("Error getting Stripe config:", error);
      res.status(500).json({ error: "Failed to get Stripe configuration" });
    }
  });

  // Get user subscription status
  app.get("/api/subscription/:userId", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.userId);
      if (!user) {
        return res.json({ hasActiveSubscription: false });
      }

      const hasActiveSubscription = user.subscriptionStatus === "active";
      res.json({
        hasActiveSubscription,
        subscriptionStatus: user.subscriptionStatus,
        subscriptionCurrentPeriodEnd: user.subscriptionCurrentPeriodEnd,
      });
    } catch (error) {
      console.error("Error fetching subscription:", error);
      res.status(500).json({ error: "Failed to fetch subscription" });
    }
  });

  // Check subscription by email (for quick paywall check)
  app.get("/api/subscription/check/:email", async (req, res) => {
    try {
      const user = await storage.getUserByEmail(req.params.email);
      if (!user) {
        return res.json({ hasActiveSubscription: false });
      }

      const hasActiveSubscription = user.subscriptionStatus === "active";
      res.json({
        hasActiveSubscription,
        userId: user.id,
        subscriptionStatus: user.subscriptionStatus,
      });
    } catch (error) {
      console.error("Error checking subscription:", error);
      res.status(500).json({ error: "Failed to check subscription" });
    }
  });

  // Create checkout session using live Stripe keys
  app.post("/api/checkout", requireUser, async (req, res) => {
    try {
      const { priceId } = req.body;

      if (!priceId) {
        return res.status(400).json({ error: "priceId is required" });
      }

      console.log("[STRIPE] Creating checkout for price:", priceId);

      // Get user from session (not from client request)
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(401).json({ error: "User not found" });
      }

      // Use STRIPE_SECRET_KEY from environment
      const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
      if (!stripeSecretKey) {
        console.error("[STRIPE] STRIPE_SECRET_KEY not set");
        return res.status(500).json({ error: "Stripe is not configured" });
      }

      const Stripe = (await import("stripe")).default;
      const stripe = new Stripe(stripeSecretKey);

      // Find or create Stripe customer
      let customerId = user.stripeCustomerId;
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          metadata: { userId: user.id },
        });
        await storage.updateUserStripeInfo(user.id, {
          stripeCustomerId: customer.id,
        });
        customerId = customer.id;
      }

      // Get the base URL for redirects - use cfbportal.live for production
      const isProduction = process.env.REPLIT_DEPLOYMENT === "1";
      const baseUrl = isProduction
        ? "https://cfbportal.live"
        : `https://${process.env.REPLIT_DOMAINS?.split(",")?.[0] || "localhost:5000"}`;

      // Create checkout session
      const session = await stripe.checkout.sessions.create({
        customer: customerId,
        payment_method_types: ["card"],
        line_items: [{ price: priceId, quantity: 1 }],
        mode: "subscription",
        success_url: `${baseUrl}/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/pricing`,
        metadata: { userId: user.id },
      });

      console.log("[STRIPE] Checkout URL:", session.url);
      res.json({ url: session.url, sessionId: session.id });
    } catch (error: any) {
      console.error(
        "[STRIPE] Error creating checkout session:",
        error?.message || error,
      );
      res
        .status(500)
        .json({ error: error?.message || "Failed to create checkout session" });
    }
  });

  // Alternative checkout endpoint at /api/stripe/create-checkout
  app.post("/api/stripe/create-checkout", requireUser, async (req, res) => {
    try {
      const { priceId, userEmail } = req.body;

      if (!priceId) {
        return res.status(400).json({ error: "priceId is required" });
      }

      console.log("[STRIPE] Creating checkout for price:", priceId);

      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(401).json({ error: "User not found" });
      }

      const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
      if (!stripeSecretKey) {
        console.error("[STRIPE] STRIPE_SECRET_KEY not set");
        return res.status(500).json({ error: "Stripe is not configured" });
      }

      const Stripe = (await import("stripe")).default;
      const stripe = new Stripe(stripeSecretKey);

      let customerId = user.stripeCustomerId;
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: userEmail || user.email,
          metadata: { userId: user.id },
        });
        await storage.updateUserStripeInfo(user.id, {
          stripeCustomerId: customer.id,
        });
        customerId = customer.id;
      }

      const isProduction = process.env.REPLIT_DEPLOYMENT === "1";
      const baseUrl = isProduction
        ? "https://cfbportal.live"
        : `https://${process.env.REPLIT_DOMAINS?.split(",")?.[0] || "localhost:5000"}`;

      const session = await stripe.checkout.sessions.create({
        customer: customerId,
        payment_method_types: ["card"],
        line_items: [{ price: priceId, quantity: 1 }],
        mode: "subscription",
        success_url: `${baseUrl}/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/pricing`,
        metadata: { userId: user.id },
      });

      console.log("[STRIPE] Checkout URL:", session.url);
      res.json({ url: session.url, sessionId: session.id });
    } catch (error: any) {
      console.error(
        "[STRIPE] Error creating checkout session:",
        error?.message || error,
      );
      res
        .status(500)
        .json({ error: error?.message || "Failed to create checkout session" });
    }
  });

  // Create customer portal session
  app.post("/api/customer-portal", requireUser, async (req, res) => {
    try {
      // Get user from session (not from client request)
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(401).json({ error: "User not found" });
      }

      if (!user.stripeCustomerId) {
        return res.status(400).json({ error: "No subscription found" });
      }

      const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
      if (!stripeSecretKey) {
        return res.status(500).json({ error: "Stripe is not configured" });
      }

      const Stripe = (await import("stripe")).default;
      const stripe = new Stripe(stripeSecretKey);

      const baseUrl = `https://${process.env.REPLIT_DOMAINS?.split(",")?.[0] || "localhost:5000"}`;

      const session = await stripe.billingPortal.sessions.create({
        customer: user.stripeCustomerId,
        return_url: `${baseUrl}/dashboard`,
      });

      res.json({ url: session.url });
    } catch (error) {
      console.error("Error creating portal session:", error);
      res.status(500).json({ error: "Failed to create portal session" });
    }
  });

  // List products with prices
  app.get("/api/products", async (req, res) => {
    try {
      const products = await storage.listProductsWithPrices();

      // Group by product
      const productsMap = new Map();
      for (const row of products as any[]) {
        if (!productsMap.has(row.product_id)) {
          productsMap.set(row.product_id, {
            id: row.product_id,
            name: row.product_name,
            description: row.product_description,
            active: row.product_active,
            metadata: row.product_metadata,
            prices: [],
          });
        }
        if (row.price_id) {
          productsMap.get(row.product_id).prices.push({
            id: row.price_id,
            unit_amount: row.unit_amount,
            currency: row.currency,
            recurring: row.recurring,
            active: row.price_active,
          });
        }
      }

      res.json({ data: Array.from(productsMap.values()) });
    } catch (error) {
      console.error("Error fetching products:", error);
      res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  // ===== SPORTSDATA API ROUTES =====

  // Get all teams for mapping school names to team IDs
  app.get("/api/teams", async (req, res) => {
    try {
      const teams = await sportsDataService.getTeams();
      res.json(teams);
    } catch (error) {
      console.error("Error fetching teams:", error);
      res.status(500).json({ error: "Failed to fetch teams" });
    }
  });

  // Get roster analysis by school name
  app.get("/api/school-roster/:schoolName", async (req, res) => {
    try {
      const { schoolName } = req.params;
      const teams = await sportsDataService.getTeams();

      // Find team by school name (fuzzy match)
      const normalizedSearch = schoolName.toLowerCase().trim();
      const team = teams.find(
        (t: any) =>
          t.School?.toLowerCase().includes(normalizedSearch) ||
          t.Name?.toLowerCase().includes(normalizedSearch) ||
          t.TeamName?.toLowerCase().includes(normalizedSearch),
      );

      if (!team) {
        return res.json({
          found: false,
          schoolName,
          message: "School not found in SportsData database",
        });
      }

      const roster = await sportsDataService.getTeamRoster(
        team.TeamID || team.Key,
      );

      if (!Array.isArray(roster)) {
        return res.json({
          found: true,
          teamId: team.TeamID || team.Key,
          teamName: team.School || team.Name,
          conference: team.Conference,
          totalPlayers: 0,
          byPosition: {},
          byClass: {},
          transfersIn: 0,
          transfersOut: 0,
          needs: [],
          message: "Roster data unavailable",
        });
      }

      const analysis: Record<string, any> = {
        found: true,
        teamId: team.TeamID || team.Key,
        teamName: team.School || team.Name,
        conference: team.Conference,
        totalPlayers: roster.length,
        byPosition: {},
        byClass: {},
        transfersIn: 0,
        transfersOut: 0,
        needs: [],
      };

      // Position ideal counts for needs calculation
      const idealPositionCounts: Record<string, number> = {
        QB: 4,
        RB: 5,
        WR: 10,
        TE: 4,
        OL: 15,
        OT: 6,
        OG: 4,
        C: 2,
        DL: 10,
        DE: 6,
        DT: 4,
        LB: 10,
        DB: 12,
        CB: 6,
        S: 4,
        K: 2,
        P: 2,
      };

      roster.forEach((player: any) => {
        const pos = player.Position || "Unknown";
        analysis.byPosition[pos] = (analysis.byPosition[pos] || 0) + 1;
        analysis.byClass[player.Class || "Unknown"] =
          (analysis.byClass[player.Class || "Unknown"] || 0) + 1;

        // Count transfers (based on IsTransfer flag or similar)
        if (player.IsTransfer) {
          analysis.transfersIn++;
        }
      });

      // Calculate position needs
      for (const [pos, ideal] of Object.entries(idealPositionCounts)) {
        const current = analysis.byPosition[pos] || 0;
        if (current < ideal) {
          analysis.needs.push({
            position: pos,
            current,
            ideal,
            need: ideal - current,
          });
        }
      }
      analysis.needs.sort((a: any, b: any) => b.need - a.need);

      res.json(analysis);
    } catch (error) {
      console.error("Error fetching school roster:", error);
      res.status(500).json({ error: "Failed to fetch school roster" });
    }
  });

  // Find schools with needs at a specific position
  app.get("/api/position-matches/:position", async (req, res) => {
    try {
      const { position } = req.params;
      const { email } = req.query;

      // Check if user has active subscription for contact info
      let hasActiveSubscription = false;
      if (email && typeof email === "string") {
        const user = await storage.getUserByEmail(email);
        hasActiveSubscription = user?.subscriptionStatus === "active";
      }

      const teams = await sportsDataService.getTeams();

      // Filter to FBS teams only
      const fbsTeams = teams
        .filter(
          (t: any) =>
            t.Conference &&
            !t.Conference.includes("FCS") &&
            !t.Conference.includes("Division II"),
        )
        .slice(0, 50); // Limit to avoid API rate limits

      const idealCounts: Record<string, number> = {
        QB: 4,
        RB: 5,
        WR: 10,
        TE: 4,
        OL: 15,
        OT: 6,
        OG: 4,
        C: 2,
        DL: 10,
        DE: 6,
        DT: 4,
        LB: 10,
        DB: 12,
        CB: 6,
        S: 4,
        K: 2,
        P: 2,
      };

      const normalizedPosition = position.toUpperCase();
      const idealCount = idealCounts[normalizedPosition] || 4;

      const matches: any[] = [];

      for (const team of fbsTeams.slice(0, 20)) {
        // Limit to prevent timeout
        try {
          const roster = await sportsDataService.getTeamRoster(
            team.TeamID || team.Key,
          );
          if (!Array.isArray(roster)) continue;

          const positionCount = roster.filter(
            (p: any) => p.Position?.toUpperCase() === normalizedPosition,
          ).length;

          if (positionCount < idealCount) {
            // Find position coach
            const coaches = await storage.getCoaches({ search: team.School });
            const positionCoach =
              coaches.find(
                (c: any) =>
                  c.position?.toLowerCase().includes(position.toLowerCase()) ||
                  c.position?.toLowerCase().includes("coordinator"),
              ) || coaches[0];

            matches.push({
              teamId: team.TeamID || team.Key,
              school: team.School || team.Name,
              conference: team.Conference,
              currentCount: positionCount,
              idealCount,
              need: idealCount - positionCount,
              coach: positionCoach
                ? {
                    id: positionCoach.id,
                    name: positionCoach.name,
                    position: positionCoach.position,
                    email: hasActiveSubscription ? positionCoach.email : null,
                    twitter: hasActiveSubscription
                      ? positionCoach.twitter
                      : null,
                  }
                : null,
            });
          }
        } catch (err) {
          // Skip teams with API errors
          continue;
        }
      }

      // Sort by need (highest first)
      matches.sort((a, b) => b.need - a.need);

      res.json({
        position: normalizedPosition,
        matches: matches.slice(0, 15),
        total: matches.length,
      });
    } catch (error) {
      console.error("Error finding position matches:", error);
      res.status(500).json({ error: "Failed to find position matches" });
    }
  });

  // Parse portal entries from news feed
  app.get("/api/portal-entries", async (req, res) => {
    try {
      const { email } = req.query;

      // Check subscription for full details
      let hasActiveSubscription = false;
      if (email && typeof email === "string") {
        const user = await storage.getUserByEmail(email);
        hasActiveSubscription = user?.subscriptionStatus === "active";
      }

      const allNews = await sportsDataService.getNews();

      if (!Array.isArray(allNews)) {
        return res.json({ entries: [], message: "No news available" });
      }

      // Parse portal entries from news articles
      const portalPatterns = [
        /(\w+\s+\w+)\s+(?:has\s+)?enter(?:s|ed)\s+(?:the\s+)?(?:transfer\s+)?portal/i,
        /(\w+\s+\w+),?\s+(?:a\s+)?(\w+),?\s+(?:from\s+)?(\w+)/i,
        /(\w+)\s+(\w+)\s+enters\s+portal/i,
      ];

      const entries: any[] = [];
      const positions = [
        "QB",
        "RB",
        "WR",
        "TE",
        "OL",
        "DL",
        "LB",
        "CB",
        "S",
        "K",
        "P",
        "DE",
        "DT",
      ];

      for (const article of allNews.slice(0, 50)) {
        const title = article.Title || "";
        const content = article.Content || "";
        const text = `${title} ${content}`;

        if (
          text.toLowerCase().includes("portal") ||
          text.toLowerCase().includes("transfer")
        ) {
          // Try to extract player info
          let playerName = "";
          let position = "";
          let school = "";

          // Look for player names in title
          const nameMatch = title.match(/^([A-Z][a-z]+\s+[A-Z][a-z]+)/);
          if (nameMatch) {
            playerName = nameMatch[1];
          }

          // Find position
          for (const pos of positions) {
            if (
              text.includes(` ${pos} `) ||
              text.includes(`(${pos})`) ||
              text.includes(`, ${pos},`)
            ) {
              position = pos;
              break;
            }
          }

          // Try to find school
          const schoolMatch = text.match(
            /from\s+([A-Z][a-zA-Z\s]+?)(?:\s+has|\s+enters|\s+to|\.|,)/i,
          );
          if (schoolMatch) {
            school = schoolMatch[1].trim();
          }

          if (playerName || title.toLowerCase().includes("enters portal")) {
            entries.push({
              playerName: hasActiveSubscription
                ? playerName || "Unknown Player"
                : null,
              position: position || "N/A",
              previousSchool: hasActiveSubscription
                ? school || "Unknown"
                : null,
              date: article.Updated
                ? new Date(article.Updated).toLocaleDateString()
                : "Recent",
              headline: article.Title,
              isBlurred: !hasActiveSubscription,
            });
          }
        }
      }

      res.json({
        entries: entries.slice(0, 20),
        total: entries.length,
        hasActiveSubscription,
      });
    } catch (error) {
      console.error("Error fetching portal entries:", error);
      res.status(500).json({ error: "Failed to fetch portal entries" });
    }
  });

  // Portal Success Probability Score
  app.get("/api/success-probability", async (req, res) => {
    try {
      const { position, currentLevel } = req.query;

      if (!position) {
        return res.status(400).json({ error: "Position is required" });
      }

      const normalizedPosition = (position as string).toUpperCase();
      const level = (currentLevel as string) || "FBS";

      // Position demand scores (higher = more demand)
      const positionDemand: Record<string, number> = {
        QB: 85,
        RB: 70,
        WR: 75,
        TE: 65,
        OL: 80,
        OT: 78,
        OG: 75,
        C: 72,
        DL: 75,
        DE: 78,
        DT: 72,
        LB: 70,
        DB: 72,
        CB: 74,
        S: 68,
        K: 45,
        P: 40,
      };

      // Level transition success rates
      const levelSuccess: Record<string, Record<string, number>> = {
        FBS: { FBS: 65, FCS: 85, D2: 90 },
        FCS: { FBS: 35, FCS: 70, D2: 80 },
        D2: { FBS: 15, FCS: 45, D2: 65 },
      };

      // Get roster needs across teams
      const teams = await sportsDataService.getTeams();
      const fbsTeams = teams.filter(
        (t: any) => t.Conference && !t.Conference.includes("FCS"),
      );

      // Count schools needing this position
      let schoolsWithNeed = 0;
      const idealCounts: Record<string, number> = {
        QB: 4,
        RB: 5,
        WR: 10,
        TE: 4,
        OL: 15,
        OT: 6,
        OG: 4,
        C: 2,
        DL: 10,
        DE: 6,
        DT: 4,
        LB: 10,
        DB: 12,
        CB: 6,
        S: 4,
        K: 2,
        P: 2,
      };

      // Sample a few teams to estimate needs
      for (const team of fbsTeams.slice(0, 15)) {
        try {
          const roster = await sportsDataService.getTeamRoster(
            team.TeamID || team.Key,
          );
          if (Array.isArray(roster)) {
            const posCount = roster.filter(
              (p: any) => p.Position?.toUpperCase() === normalizedPosition,
            ).length;
            const ideal = idealCounts[normalizedPosition] || 4;
            if (posCount < ideal) schoolsWithNeed++;
          }
        } catch {
          continue;
        }
      }

      // Extrapolate to all FBS teams
      const estimatedSchoolsWithNeed = Math.round(
        (schoolsWithNeed / 15) * fbsTeams.length,
      );

      // Calculate probability
      const baseDemand = positionDemand[normalizedPosition] || 60;
      const levelBonus = levelSuccess[level]?.["FBS"] || 54;
      const needsBonus = Math.min(20, estimatedSchoolsWithNeed / 5);

      // Weighted calculation
      let probability = baseDemand * 0.4 + levelBonus * 0.4 + needsBonus * 0.2;
      probability = Math.max(25, Math.min(95, probability)); // Clamp between 25-95%

      res.json({
        position: normalizedPosition,
        currentLevel: level,
        probability: Math.round(probability),
        schoolsWithNeed: estimatedSchoolsWithNeed,
        totalFBSSchools: fbsTeams.length,
        factors: {
          positionDemand: baseDemand,
          levelTransitionRate: levelBonus,
          marketNeed: needsBonus,
        },
        message: `Based on ${estimatedSchoolsWithNeed} schools needing ${normalizedPosition}s, your success probability: ${Math.round(probability)}%`,
      });
    } catch (error) {
      console.error("Error calculating success probability:", error);
      res
        .status(500)
        .json({ error: "Failed to calculate success probability" });
    }
  });

  app.get("/api/roster-analysis/:teamId", async (req, res) => {
    try {
      const { teamId } = req.params;
      const roster = await sportsDataService.getTeamRoster(teamId);

      const analysis: any = {
        totalPlayers: roster.length,
        byPosition: {},
        transfers: roster.filter((p: any) => p.IsTransfer),
        byClass: {},
      };

      roster.forEach((player: any) => {
        analysis.byPosition[player.Position] =
          (analysis.byPosition[player.Position] || 0) + 1;
        analysis.byClass[player.Class] =
          (analysis.byClass[player.Class] || 0) + 1;
      });

      res.json(analysis);
    } catch (error) {
      console.error("Error fetching roster analysis:", error);
      res.status(500).json({ error: "Failed to fetch roster analysis" });
    }
  });

  app.get("/api/portal-news", async (req, res) => {
    try {
      // Check cache first
      const cached = newsCache.get("portal-news");
      if (cached) {
        return res.json(cached);
      }

      let allArticles: any[] = [];
      // Prioritize FCS, D2, D3 by fetching more items from those sources
      const allFeeds = [
        ...RSS_FEEDS.fcs.map((f) => ({ ...f, priority: 1 })),
        ...RSS_FEEDS.d2.map((f) => ({ ...f, priority: 1 })),
        ...RSS_FEEDS.d3.map((f) => ({ ...f, priority: 1 })),
        ...RSS_FEEDS.fbs.map((f) => ({ ...f, priority: 0 })),
      ];

      // Fetch all RSS feeds in parallel
      const feedPromises = allFeeds.map(async (feed) => {
        try {
          const parsed = await rssParser.parseURL(feed.url);
          // Get more items from priority feeds (lower divisions)
          const itemCount = feed.priority === 1 ? 15 : 10;
          return parsed.items.slice(0, itemCount).map((item) => ({
            title: item.title || "",
            link: item.link || "",
            pubDate: item.pubDate || new Date().toISOString(),
            source: feed.name,
            logo: feed.logo,
            division: feed.division,
            snippet: item.contentSnippet?.substring(0, 200) || "",
            priority: feed.priority,
          }));
        } catch (err: any) {
          console.error(`[RSS] Error fetching ${feed.name}:`, err.message);
          return [];
        }
      });

      const feedResults = await Promise.all(feedPromises);
      const rawArticles = feedResults.flat();

      // Filter for relevant transfer portal / coaching / NIL content
      // For FCS/D2/D3, be more lenient to ensure we have content
      allArticles = rawArticles.filter((article) => {
        // Always include lower division content (they have less volume)
        if (article.division !== "FBS") return true;
        // For FBS, filter to only relevant topics
        return isRelevantArticle(article.title, article.snippet);
      });

      // Filter to only show recent articles for freshness/credibility
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const freshArticles = allArticles.filter((article) => {
        const pubDate = new Date(article.pubDate);
        return pubDate >= twentyFourHoursAgo;
      });

      // If we have very few fresh articles, fall back to last 72 hours
      const seventyTwoHoursAgo = new Date(Date.now() - 72 * 60 * 60 * 1000);
      const articlesToUse =
        freshArticles.length >= 5
          ? freshArticles
          : allArticles.filter(
              (article) => new Date(article.pubDate) >= seventyTwoHoursAgo,
            );

      // Sort by date (most recent first)
      articlesToUse.sort((a, b) => {
        return new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime();
      });

      const result = {
        articles: articlesToUse.slice(0, 40),
        byDivision: {
          fbs: articlesToUse.filter((a) => a.division === "FBS").slice(0, 10),
          fcs: articlesToUse.filter((a) => a.division === "FCS").slice(0, 15),
          d2: articlesToUse.filter((a) => a.division === "D2").slice(0, 15),
          d3: articlesToUse.filter((a) => a.division === "D3").slice(0, 15),
        },
        lastUpdated: new Date().toISOString(),
        totalFound: allArticles.length,
        // Also provide legacy format for backward compatibility
        news: allArticles.slice(0, 20).map((a) => ({
          Title: a.title,
          Updated: a.pubDate,
          Source: a.source,
          Content: a.snippet,
          Url: a.link,
          OriginalSource: a.source,
        })),
      };

      newsCache.set("portal-news", result);
      res.json(result);
    } catch (error) {
      console.error("[RSS] Error:", error);
      res.status(500).json({ error: "Failed to fetch news" });
    }
  });

  app.get("/api/team/:teamId/needs", async (req, res) => {
    try {
      const { teamId } = req.params;
      const roster = await sportsDataService.getTeamRoster(teamId);

      const positionCounts: Record<string, number> = {};
      roster.forEach((p: any) => {
        positionCounts[p.Position] = (positionCounts[p.Position] || 0) + 1;
      });

      const needs = Object.entries(positionCounts)
        .filter(([pos, count]) => count < 3)
        .map(([pos, count]) => ({
          position: pos,
          currentCount: count,
          need: 3 - count,
        }));

      res.json({ teamId, roster: positionCounts, needs });
    } catch (error) {
      console.error("Error fetching team needs:", error);
      res.status(500).json({ error: "Failed to fetch team needs" });
    }
  });

  // ===== GREEN BOOK SYNC ROUTES (admin only) =====

  const ALLOWED_GREENBOOK_HOSTS = [
    "directory.footballgreenbook.com",
    "www.footballgreenbook.com",
    "footballgreenbook.com",
  ];

  app.post("/api/greenbook/sync-school", requireAdmin, async (req, res) => {
    try {
      const { url } = req.body;

      if (!url || typeof url !== "string") {
        return res.status(400).json({ error: "URL is required" });
      }

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(url);
      } catch {
        return res.status(400).json({ error: "Invalid URL format" });
      }

      if (parsedUrl.protocol !== "https:") {
        return res.status(400).json({ error: "Only HTTPS URLs are allowed" });
      }

      if (!ALLOWED_GREENBOOK_HOSTS.includes(parsedUrl.hostname)) {
        return res
          .status(400)
          .json({ error: "URL must be from footballgreenbook.com" });
      }

      const response = await fetch(parsedUrl.toString());
      if (!response.ok) {
        return res
          .status(400)
          .json({ error: "Failed to fetch Green Book page" });
      }

      const html = await response.text();
      const $ = cheerio.load(html);

      const schoolMatch = url.match(/\/profile\/\d+\/([^\/\?]+)/i);
      const schoolName = schoolMatch
        ? decodeURIComponent(schoolMatch[1]).replace(/%20/g, " ")
        : "Unknown School";

      const results = { added: 0, updated: 0, errors: [] as string[] };
      const coachesFound: InsertCoach[] = [];

      const staffCardSelectors = [
        ".staff-card",
        ".coach-card",
        ".staff-member",
        ".team-member",
        '[class*="staff"]',
        '[class*="coach"]',
        ".card",
        ".member",
      ];

      let staffCards = $();
      for (const selector of staffCardSelectors) {
        const found = $(selector);
        if (found.length > 0) {
          staffCards = found;
          break;
        }
      }

      if (staffCards.length > 0) {
        staffCards.each((_, card) => {
          const $card = $(card);

          const nameSelectors = [
            "h3",
            "h4",
            "h5",
            ".name",
            ".coach-name",
            '[class*="name"]',
            "strong",
          ];
          let name = "";
          for (const sel of nameSelectors) {
            const found = $card.find(sel).first().text().trim();
            if (
              found &&
              found.length > 3 &&
              found.length < 60 &&
              /^[A-Z]/.test(found)
            ) {
              name = found;
              break;
            }
          }

          const positionSelectors = [
            ".title",
            ".position",
            ".role",
            '[class*="title"]',
            '[class*="position"]',
            "p",
            "span",
          ];
          let position = "Staff";
          for (const sel of positionSelectors) {
            const found = $card.find(sel).first().text().trim();
            if (
              found &&
              found.length > 2 &&
              found.length < 80 &&
              found !== name
            ) {
              position = found;
              break;
            }
          }

          const emailLink = $card
            .find('a[href^="mailto:"]')
            .first()
            .attr("href");
          const email = emailLink
            ? emailLink.replace("mailto:", "").split("?")[0]
            : null;

          const phoneLink = $card.find('a[href^="tel:"]').first().attr("href");
          const phone = phoneLink ? phoneLink.replace("tel:", "") : null;

          const twitterLink = $card
            .find('a[href*="twitter.com"], a[href*="x.com"]')
            .first()
            .attr("href");
          let twitter: string | null = null;
          if (twitterLink) {
            const twitterMatch = twitterLink.match(
              /(?:twitter\.com|x\.com)\/([a-zA-Z0-9_]+)/,
            );
            twitter = twitterMatch ? `@${twitterMatch[1]}` : null;
          }

          if (name && name.length > 3) {
            coachesFound.push({
              name,
              school: schoolName,
              position,
              division: "FBS",
              email,
              phone,
              twitter,
              isPremium: true,
              priority: "Medium",
              followUps: 0,
            });
          }
        });
      }

      if (coachesFound.length === 0) {
        const emails: string[] = [];
        const phones: string[] = [];
        const twitters: string[] = [];

        $('a[href^="mailto:"]').each((_, el) => {
          const href = $(el).attr("href");
          if (href) emails.push(href.replace("mailto:", "").split("?")[0]);
        });

        $('a[href^="tel:"]').each((_, el) => {
          const href = $(el).attr("href");
          if (href) phones.push(href.replace("tel:", ""));
        });

        $('a[href*="twitter.com"], a[href*="x.com"]').each((_, el) => {
          const href = $(el).attr("href");
          if (href) {
            const match = href.match(
              /(?:twitter\.com|x\.com)\/([a-zA-Z0-9_]+)/,
            );
            if (match) twitters.push(`@${match[1]}`);
          }
        });

        $("h3, h4, h5").each((i, el) => {
          const name = $(el).text().trim();
          if (
            name &&
            name.length > 3 &&
            name.length < 60 &&
            /^[A-Z][a-z]+\s+[A-Z]/.test(name)
          ) {
            if (
              !name.toLowerCase().includes("football") &&
              !name.toLowerCase().includes("staff")
            ) {
              coachesFound.push({
                name,
                school: schoolName,
                position: "Staff",
                division: "FBS",
                email: emails[i] || null,
                phone: phones[i] || null,
                twitter: twitters[i] || null,
                isPremium: true,
                priority: "Medium",
                followUps: 0,
              });
            }
          }
        });
      }

      for (const coach of coachesFound) {
        try {
          const existingCoaches = await storage.getCoaches({
            search: coach.name,
          });
          const existing = existingCoaches.find(
            (c) =>
              c.name.toLowerCase() === coach.name.toLowerCase() &&
              c.school.toLowerCase() === coach.school.toLowerCase(),
          );

          if (existing) {
            await storage.updateCoach(existing.id, coach);
            results.updated++;
          } else {
            // Use upsert to catch duplicates by name at different schools
            const upsertResult = await storage.upsertCoach(
              coach,
              "greenbook_sync",
            );
            if (upsertResult.status === "added") {
              results.added++;
            } else if (upsertResult.status === "movement_detected") {
              results.updated++;
            }
          }
        } catch (err: any) {
          if (!err.message?.includes("duplicate")) {
            results.errors.push(`${coach.name}: ${err.message}`);
          }
        }
      }

      res.json({
        success: true,
        school: schoolName,
        coachesFound: coachesFound.length,
        added: results.added,
        updated: results.updated,
        errors: results.errors,
        details: coachesFound.map((c) => `${c.name} - ${c.position}`),
      });
    } catch (error) {
      console.error("Green Book sync error:", error);
      res.status(500).json({ error: "Failed to sync from Green Book" });
    }
  });

  // ===== GREEN BOOK TEXT PARSER ROUTES =====

  app.post(
    "/api/admin/parse-greenbook-text",
    requireAdmin,
    async (req, res) => {
      try {
        const { text } = req.body;

        if (!text) {
          return res.status(400).json({ error: "text is required" });
        }

        // ========== NEW LINE-BASED PARSING ==========
        // Green Book format has labels on one line, values on the next line
        const lines = text.split("\n").map((l: string) => l.trim());
        const teamInfo: any = {};

        // Define label mappings with multiple variants (case-insensitive, handles punctuation)
        const labelVariants: { patterns: RegExp[]; key: string }[] = [
          {
            patterns: [/^organization:?$/i, /^school:?$/i, /^institution:?$/i],
            key: "name",
          },
          { patterns: [/^nickname:?$/i, /^mascot:?$/i], key: "nickname" },
          {
            patterns: [/^level\s*of\s*play:?$/i, /^level:?$/i, /^division:?$/i],
            key: "levelOfPlay",
          },
          { patterns: [/^conference:?$/i, /^conf:?$/i], key: "conference" },
          {
            patterns: [/^colors?:?$/i, /^school\s*colors?:?$/i],
            key: "colors",
          },
          {
            patterns: [/^web\s*site:?$/i, /^website:?$/i, /^url:?$/i],
            key: "website",
          },
          { patterns: [/^facebook:?$/i, /^fb:?$/i], key: "facebook" },
          { patterns: [/^x:?$/i, /^twitter:?$/i], key: "twitter" },
          {
            patterns: [/^instagram:?$/i, /^ig:?$/i, /^insta:?$/i],
            key: "instagram",
          },
          {
            patterns: [/^game\s*day\s*phone:?$/i, /^game\s*phone:?$/i],
            key: "gameDayPhone",
          },
          {
            patterns: [
              /^fb\s*office\s*phone:?$/i,
              /^office\s*phone:?$/i,
              /^phone:?$/i,
            ],
            key: "officePhone",
          },
          { patterns: [/^stadium:?$/i, /^venue:?$/i], key: "stadiumName" },
          {
            patterns: [/^field\s*surface:?$/i, /^surface:?$/i, /^turf:?$/i],
            key: "fieldSurface",
          },
          { patterns: [/^capacity:?$/i, /^seats:?$/i], key: "capacity" },
        ];

        // Helper to check if a line matches any label pattern
        const matchesAnyLabel = (line: string): boolean => {
          return labelVariants.some((lv) =>
            lv.patterns.some((p) => p.test(line)),
          );
        };

        // Parse line by line looking for labels
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];

          // Check if this line matches any label pattern
          for (const { patterns, key } of labelVariants) {
            if (patterns.some((p) => p.test(line))) {
              // Value is on the next non-empty line
              for (let j = i + 1; j < lines.length && j < i + 3; j++) {
                const valueLine = lines[j];
                // Skip if next line is also a label
                if (valueLine && !matchesAnyLabel(valueLine)) {
                  if (key === "name") {
                    teamInfo[key] = cleanSchoolName(valueLine);
                  } else {
                    teamInfo[key] = valueLine;
                  }
                  break;
                }
              }
              break;
            }
          }
        }

        // Fallback: If no organization found, look for school name pattern
        if (!teamInfo.name) {
          for (const line of lines) {
            // Match school names like "ABILENE CHRISTIAN UNIV." or "ALABAMA STATE UNIVERSITY"
            if (
              /^[A-Z][A-Z\s&.'()\-]*(UNIV\.?|UNIVERSITY|COLLEGE|STATE|TECH)\.?$/i.test(
                line,
              )
            ) {
              teamInfo.name = cleanSchoolName(line);
              break;
            }
          }
        }

        // Parse address - lines between "Address" and next label
        const addressIdx = lines.findIndex((l: string) =>
          /^address:?$/i.test(l),
        );
        if (addressIdx !== -1) {
          const addressLines: string[] = [];
          for (let i = addressIdx + 1; i < lines.length; i++) {
            const line = lines[i];
            // Stop at next label
            if (matchesAnyLabel(line)) break;
            if (line) addressLines.push(line);
            if (addressLines.length >= 4) break; // Max 4 lines for address
          }
          teamInfo.address = addressLines.join("\n");
        }

        console.log(
          "[GREENBOOK PARSE] Extracted teamInfo:",
          JSON.stringify(teamInfo, null, 2),
        );

        // ========== PARSE CONTACTS ==========
        const contacts: any[] = [];

        // Find the contacts section header
        const contactsHeaderIdx = lines.findIndex(
          (l: string) =>
            l === "Contacts" ||
            l.toLowerCase() === "contacts" ||
            /^Title\s+Name\s+/i.test(l),
        );

        // Find where contacts end
        const contactsEndPatterns = [
          "Schedule",
          "Hot Prospects",
          "Scout",
          "©",
          "History",
        ];
        let contactsEndIdx = lines.length;
        for (let i = contactsHeaderIdx + 1; i < lines.length; i++) {
          if (contactsEndPatterns.some((p) => lines[i].includes(p))) {
            contactsEndIdx = i;
            break;
          }
        }

        // Known coach/staff titles (longer first for better matching)
        const knownTitles = [
          "Deputy AD/FB COO",
          "Recruiting (HS & Other)",
          "Dir/FB Ops",
          "Deputy AD",
          "FB Admin Asst",
          "Athletic Director",
          "Head Coach",
          "Athletic Trainer",
          "Equipment Mgr",
          "Academic Advisor",
          "Sports Medicine",
          "Strength Coach",
          "Video Coordinator",
          "Assistant Coach",
          "Graduate Assistant",
          "Offensive Coordinator",
          "Defensive Coordinator",
          "Special Teams Coordinator",
          "Recruiting Coordinator",
          "Director of Football Operations",
          "Quality Control",
          "SID",
          "Recruiting",
          "Director",
          "Coordinator",
          "Coach",
          "Analyst",
          "Intern",
        ];

        if (contactsHeaderIdx !== -1) {
          // Get lines that might be contact rows
          const contactLines = lines.slice(
            contactsHeaderIdx + 1,
            contactsEndIdx,
          );

          // Helper function to parse a single contact line
          const parseContactLine = (line: string): any | null => {
            // Skip header-like lines
            if (/^Title\s+Name|^Name\s+Title|^Contacts$/i.test(line))
              return null;
            if (line.length < 5) return null;

            let title = "Staff";
            let name = "";
            let assignments: string | null = null;
            let email: string | null = null;
            let phone: string | null = null;
            let twitter: string | null = null;

            // Check if line is tabulated (has tabs or 2+ consecutive spaces)
            const isTabulated = line.includes("\t") || /\s{2,}/.test(line);

            if (isTabulated) {
              // Split by tabs or 2+ spaces
              const parts = line
                .split(/\t+|\s{2,}/)
                .map((p: string) => p.trim())
                .filter((p: string) => p);
              if (parts.length < 2) return null;

              // Find email column (anchor point)
              const emailIdx = parts.findIndex((p: string) => p.includes("@"));

              // POSITION-AGNOSTIC PARSING:
              // Green Book column order is: Title | Name | Assignments | EMail | Phone | Cell | X
              // Always treat column 0 as Title, column 1 as Name, regardless of content

              if (emailIdx >= 0) {
                email = parts[emailIdx];

                // Column 0 = Title (always)
                title = parts[0] || "Staff";

                // Column 1 = Name - but validate it doesn't look like an assignment code
                // Assignment codes: short all-caps (OC, DC, LB), slash-separated (OC/QB), etc.
                let nameColIdx = 1;

                const isAssignmentCode = (s: string): boolean => {
                  if (!s) return false;
                  // Assignment patterns: OC, DC, LB, OC/QB, RB/ST, etc.
                  // Short all-caps (1-4 chars), or slash-separated codes
                  if (/^[A-Z]{1,4}$/.test(s)) return true;
                  if (/^[A-Z]{1,4}\/[A-Z]{1,4}$/.test(s)) return true;
                  if (/^[A-Z]{1,4},[A-Z]{1,4}$/.test(s)) return true;
                  return false;
                };

                const isValidName = (s: string): boolean => {
                  if (!s) return false;
                  // Valid name: has letters (any case) and is longer than assignment codes
                  // Must have at least one space (First Last) OR be long enough
                  // Names like "Keith Patterson" or "KEITH PATTERSON" are valid
                  if (isAssignmentCode(s)) return false;
                  // Check for name pattern: has space (First Last) or long single word
                  if (s.includes(" ")) return true;
                  // Single word - valid if > 4 chars and has letters
                  return s.length > 4 && /[A-Za-z]/.test(s);
                };

                // Check parts[1] - if it's an assignment code, look for name in next columns
                if (isAssignmentCode(parts[1]) || !isValidName(parts[1])) {
                  // parts[1] is an assignment code, look for name in next columns
                  for (let ni = 2; ni < emailIdx; ni++) {
                    if (isValidName(parts[ni])) {
                      nameColIdx = ni;
                      break;
                    }
                  }
                }

                name = parts[nameColIdx] || "";

                // Assignments are between title and name (if name was found later)
                if (nameColIdx > 1) {
                  // Columns 1 to nameColIdx-1 are assignments
                  assignments = parts.slice(1, nameColIdx).join(", ");
                } else if (emailIdx > 2) {
                  // Name is at col 1, assignments are between col 2 and email
                  assignments = parts.slice(2, emailIdx).join(", ");
                }

                // After email: Phone, Cell, Twitter
                for (let i = emailIdx + 1; i < parts.length; i++) {
                  const part = parts[i];
                  // Phone pattern (10 digits)
                  if (
                    /^\d{3}[-.\s]?\d{3}[-.\s]?\d{4}$/.test(
                      part.replace(/\s/g, ""),
                    )
                  ) {
                    phone = phone || part;
                  } else if (/^@[A-Za-z][A-Za-z0-9_]{1,19}$/.test(part)) {
                    // Twitter handle with @ prefix - strip the @
                    twitter = part.substring(1);
                  } else if (/^[A-Za-z][A-Za-z0-9_]{1,19}$/.test(part)) {
                    // Likely Twitter handle without @
                    if (
                      !["None", "Yes", "No", "Cell", "Phone"].includes(part)
                    ) {
                      twitter = part;
                    }
                  }
                }
              } else {
                // No email - use positional parsing with assignment code detection
                if (parts.length >= 2) {
                  title = parts[0];

                  // Helper functions (same as above)
                  const isAssignCode = (s: string) => {
                    if (!s) return false;
                    if (/^[A-Z]{1,4}$/.test(s)) return true;
                    if (/^[A-Z]{1,4}\/[A-Z]{1,4}$/.test(s)) return true;
                    return false;
                  };

                  // Find first column that looks like a name (not an assignment code)
                  for (let ni = 1; ni < parts.length; ni++) {
                    const p = parts[ni];
                    // Valid name: not an assignment code, has letters, long enough
                    if (
                      !isAssignCode(p) &&
                      /[A-Za-z]/.test(p) &&
                      (p.includes(" ") || p.length > 4)
                    ) {
                      name = p;
                      break;
                    }
                  }
                  if (!name) name = parts[1];

                  // Look for phone and Twitter in remaining columns
                  for (let i = 2; i < parts.length; i++) {
                    const part = parts[i];
                    if (
                      /^\d{3}[-.\s]?\d{3}[-.\s]?\d{4}$/.test(
                        part.replace(/\s/g, ""),
                      )
                    ) {
                      phone = phone || part;
                    } else if (/^@[A-Za-z][A-Za-z0-9_]{1,19}$/.test(part)) {
                      // Twitter handle with @ prefix - strip the @
                      twitter = part.substring(1);
                    } else if (/^[A-Za-z][A-Za-z0-9_]{2,19}$/.test(part)) {
                      // Likely Twitter handle without @
                      const skipWords = [
                        "None",
                        "Yes",
                        "No",
                        "Cell",
                        "Phone",
                        "Coach",
                        "Staff",
                        "Director",
                      ];
                      if (!skipWords.includes(part) && !isAssignCode(part)) {
                        twitter = part;
                      }
                    }
                  }
                }
              }
            } else {
              // Non-tabulated line - use email anchoring with RIGHT-TO-LEFT parsing
              const emailMatch = line.match(
                /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z]{2,})/,
              );
              if (emailMatch) {
                email = emailMatch[1];
                const emailPos = line.indexOf(email);
                const beforeEmail = line.substring(0, emailPos).trim();
                const afterEmail = line.substring(emailPos + email.length);

                // Remove commas and clean up the text
                let workingText = beforeEmail
                  .replace(/,\s*/g, " ")
                  .replace(/\s+/g, " ")
                  .trim();

                // Check for trailing assignment codes first (like "OC DC" or "LB")
                const assignMatch = workingText.match(
                  /\s+([A-Z]{1,4}(?:\s+[A-Z]{1,4})*)$/,
                );
                if (assignMatch) {
                  // Validate these are assignment codes, not part of the name
                  const possibleAssign = assignMatch[1];
                  // Only treat as assignment if all parts are 1-3 uppercase chars
                  if (
                    possibleAssign
                      .split(/\s+/)
                      .every((p: string) => /^[A-Z]{1,3}$/.test(p))
                  ) {
                    assignments = possibleAssign;
                    workingText = workingText
                      .replace(assignMatch[0], "")
                      .trim();
                  }
                }

                // SPLIT FROM THE RIGHT: Name is the last 2 capitalized words (or 3 with suffix)
                // Everything else is title
                const words = workingText.split(/\s+/);

                if (words.length >= 2) {
                  // Check if last word is a suffix (Jr, Sr, II, III, IV)
                  const lastWord = words[words.length - 1];
                  const hasSuffix = /^(Jr\.?|Sr\.?|II|III|IV)$/i.test(lastWord);

                  if (hasSuffix && words.length >= 3) {
                    // Name is last 3 words (First Last Suffix)
                    name = words.slice(-3).join(" ");
                    title = words.slice(0, -3).join(" ") || "Staff";
                  } else {
                    // Name is last 2 words (First Last)
                    name = words.slice(-2).join(" ");
                    title = words.slice(0, -2).join(" ") || "Staff";
                  }
                } else if (words.length === 1) {
                  name = words[0];
                  title = "Staff";
                }

                // Clean up title - remove trailing punctuation
                title = title.replace(/[,\/]+$/, "").trim() || "Staff";

                // Extract phone after email
                const phoneMatch = afterEmail.match(
                  /(\d{3}[-.\s]?\d{3}[-.\s]?\d{4})/,
                );
                phone = phoneMatch ? phoneMatch[1] : null;

                // Extract Twitter (word after phone or at end) - check for @ prefix first
                const twitterAtMatch = afterEmail.match(
                  /@([A-Za-z][A-Za-z0-9_]{2,19})(?=\s|$)/,
                );
                if (twitterAtMatch) {
                  twitter = twitterAtMatch[1];
                } else {
                  const twitterMatch = afterEmail.match(
                    /\s([A-Za-z][A-Za-z0-9_]{2,19})(?=\s|$)/,
                  );
                  if (twitterMatch) {
                    const handle = twitterMatch[1];
                    const skipWords = [
                      "Deputy",
                      "Director",
                      "Head",
                      "Assistant",
                      "Coach",
                      "Athletic",
                      "None",
                      "Staff",
                    ];
                    if (!skipWords.includes(handle)) {
                      twitter = handle;
                    }
                  }
                }
              } else {
                // No email in non-tabulated line - use right-to-left parsing
                const words = line
                  .split(/\s+/)
                  .filter((w: string) => w.length > 0);
                if (words.length >= 2) {
                  // Check if last word looks like a Twitter handle (starts with letter, alphanumeric)
                  const lastWord = words[words.length - 1];
                  const skipWords = [
                    "None",
                    "Yes",
                    "No",
                    "Cell",
                    "Phone",
                    "Coach",
                    "Staff",
                    "Director",
                    "Jr",
                    "Sr",
                    "II",
                    "III",
                    "IV",
                  ];
                  const isTwitterHandle =
                    /^@?[A-Za-z][A-Za-z0-9_]{2,19}$/.test(lastWord) &&
                    !skipWords.some(
                      (s) => lastWord.toLowerCase() === s.toLowerCase(),
                    ) &&
                    !/^(Jr\.?|Sr\.?|II|III|IV)$/i.test(lastWord);

                  if (isTwitterHandle) {
                    twitter = lastWord.startsWith("@")
                      ? lastWord.substring(1)
                      : lastWord;
                    // Remove Twitter from words for name parsing
                    words.pop();
                  }

                  // Check for suffix
                  const nameLastWord = words[words.length - 1];
                  const hasSuffix = /^(Jr\.?|Sr\.?|II|III|IV)$/i.test(
                    nameLastWord,
                  );

                  if (hasSuffix && words.length >= 3) {
                    name = words.slice(-3).join(" ");
                    title = words.slice(0, -3).join(" ") || "Staff";
                  } else if (words.length >= 2) {
                    name = words.slice(-2).join(" ");
                    title = words.slice(0, -2).join(" ") || "Staff";
                  }
                }
              }
            }

            // Only return if we have a valid name
            if (
              name &&
              name.length > 1 &&
              !/^(Title|Name|EMail|Phone)$/i.test(name)
            ) {
              const nameParts = name.split(" ");
              return {
                title,
                name,
                firstName: nameParts[0] || "",
                lastName: nameParts.slice(1).join(" ") || "",
                assignments,
                email,
                phone,
                twitter,
                schoolName: teamInfo.name || "",
              };
            }
            return null;
          };

          // Process each line individually
          for (const line of contactLines) {
            const contact = parseContactLine(line);
            if (contact) {
              contacts.push(contact);
            }
          }

          // If no contacts found, try email-anchored parsing on full text
          if (contacts.length === 0) {
            const fullText = contactLines.join(" ");
            const emailRegex =
              /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z]{2,})/g;
            const emails = [...fullText.matchAll(emailRegex)];

            for (let i = 0; i < emails.length; i++) {
              const email = emails[i][1];
              const emailPos = emails[i].index || 0;

              const prevEnd =
                i > 0
                  ? (emails[i - 1].index || 0) + emails[i - 1][1].length
                  : 0;
              const beforeEmail = fullText.substring(prevEnd, emailPos);
              const nextStart =
                i < emails.length - 1
                  ? emails[i + 1].index || fullText.length
                  : fullText.length;
              const afterEmail = fullText.substring(
                emailPos + email.length,
                nextStart,
              );

              let title = "Staff";
              let titleEndPos = 0;
              for (const t of knownTitles) {
                const idx = beforeEmail.indexOf(t);
                if (idx !== -1) {
                  title = t;
                  titleEndPos = idx + t.length;
                  break;
                }
              }

              let nameSection = beforeEmail.substring(titleEndPos).trim();
              const assignMatch = nameSection.match(
                /\s+([A-Z]{1,4}(?:,\s*[A-Z]{1,4})*)$/,
              );
              let assignments: string | null = null;
              if (assignMatch) {
                assignments = assignMatch[1];
                nameSection = nameSection.replace(assignMatch[0], "").trim();
              }

              const nameMatch = nameSection.match(
                /([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/,
              );
              const name = nameMatch
                ? nameMatch[1].trim()
                : nameSection.split(/\s+/).slice(0, 3).join(" ").trim();

              const phoneMatch = afterEmail.match(
                /(\d{3}[-.\s]?\d{3}[-.\s]?\d{4})/,
              );
              const phone = phoneMatch ? phoneMatch[1] : null;

              let twitter: string | null = null;
              // Check for @ prefixed handle first
              const twitterAtMatch = afterEmail.match(
                /@([A-Za-z][A-Za-z0-9_]{2,19})(?=\s|$)/,
              );
              if (twitterAtMatch) {
                twitter = twitterAtMatch[1];
              } else {
                const twitterMatch = afterEmail.match(
                  /\s([A-Za-z][A-Za-z0-9_]{2,19})(?=\s|$)/,
                );
                if (twitterMatch) {
                  const handle = twitterMatch[1];
                  const skipWords = [
                    "Deputy",
                    "Director",
                    "Head",
                    "Assistant",
                    "Coach",
                    "Athletic",
                    "Recruiting",
                    "Equipment",
                    "None",
                  ];
                  if (!skipWords.includes(handle)) {
                    twitter = handle;
                  }
                }
              }

              if (name && name.length > 2) {
                const nameParts = name.split(" ");
                contacts.push({
                  title,
                  name,
                  firstName: nameParts[0] || "",
                  lastName: nameParts.slice(1).join(" ") || "",
                  assignments,
                  email,
                  phone,
                  twitter,
                  schoolName: teamInfo.name || "",
                });
              }
            }
          }
        }

        // Enrich contacts with existing status
        const enrichedContacts = await Promise.all(
          contacts.map(async (contact) => {
            const nameParts = (contact.name || "").split(" ");
            const firstName = nameParts[0] || "";
            const lastName = nameParts.slice(1).join(" ") || "";

            let exists = false;
            if (contact.email) {
              exists = await storage.coachExistsByEmail(contact.email);
            }

            return {
              ...contact,
              firstName,
              lastName,
              isNew: !exists,
              status: exists ? "update" : "new",
            };
          }),
        );

        // Check if school exists
        let schoolExists = false;
        if (teamInfo.name) {
          schoolExists = await storage.schoolExistsByName(teamInfo.name);
        }

        res.json({
          success: true,
          teamInfo: {
            ...teamInfo,
            isNew: !schoolExists,
            status: schoolExists ? "update" : "new",
          },
          contacts: enrichedContacts,
          summary: {
            schoolName: teamInfo.name || "Unknown",
            schoolStatus: schoolExists ? "update" : "new",
            totalContacts: enrichedContacts.length,
            newContacts: enrichedContacts.filter((c: any) => c.isNew).length,
            updateContacts: enrichedContacts.filter((c: any) => !c.isNew)
              .length,
          },
        });
      } catch (error: any) {
        console.error("Parse error:", error);
        res.status(500).json({ error: error.message });
      }
    },
  );

  // CSV template download for coaches/contacts
  app.get("/api/admin/csv-template", requireAdmin, (req, res) => {
    const template = `Title,Name,Assignments,EMail,Phone,Cell,X
Head Coach,John Smith,,jsmith@university.edu,555-123-4567,,CoachJSmith
Offensive Coordinator,Jane Doe,OC/QB,jdoe@university.edu,555-234-5678,,CoachJDoe
Defensive Coordinator,Bob Wilson,DC/DL,bwilson@university.edu,,,CoachBob
Linebackers Coach,Mike Jones,LB,mjones@university.edu,555-345-6789,555-345-6790,CoachMike
Running Backs Coach,Tom Brown,RB,tbrown@university.edu,,,
Graduate Assistant,Sarah Lee,Offense,slee@university.edu,,,`;

    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="coaches-template.csv"',
    );
    res.send(template);
  });

  // CSV template download for school info
  app.get("/api/admin/csv-template-school", requireAdmin, (req, res) => {
    const template = `Organization,Nickname,Level Of Play,Conference,Colors,Stadium,Capacity,Address,Website,X,Instagram,Facebook
Example State University,Eagles,NCAA Division I FBS,Big 12 Conference,Red & Gold,Eagle Stadium,45000,123 University Ave City ST 12345,https://example.edu,ESUFootball,esufootball,ESUFootball`;

    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="school-template.csv"',
    );
    res.send(template);
  });

  // CSV/Excel file upload for Green Book import
  app.post(
    "/api/admin/parse-greenbook-csv",
    requireAdmin,
    upload.single("file"),
    async (req, res) => {
      try {
        if (!req.file) {
          return res.status(400).json({ error: "No file uploaded" });
        }

        let rows: any[] = [];
        const filename = req.file.originalname.toLowerCase();

        // Parse based on file type
        if (filename.endsWith(".csv")) {
          const csvText = req.file.buffer.toString("utf-8");
          const parsed = Papa.parse(csvText, {
            header: true,
            skipEmptyLines: true,
          });
          rows = parsed.data as any[];
        } else if (filename.endsWith(".xlsx") || filename.endsWith(".xls")) {
          const workbook = new ExcelJS.Workbook();
          await workbook.xlsx.load(req.file.buffer);
          const worksheet = workbook.worksheets[0];
          rows = [];
          worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
            if (rowNumber === 1) return; // Skip header if needed
            const rowData: any = {};
            row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
              const header = String(worksheet.getRow(1).getCell(colNumber).value || '');
              if (header) {
                rowData[header] = cell.value;
              }
            });
            rows.push(rowData);
          });
        } else {
          return res
            .status(400)
            .json({ error: "Unsupported file type. Use .csv or .xlsx" });
        }

        if (rows.length === 0) {
          return res
            .status(400)
            .json({ error: "File is empty or has no data rows" });
        }

        // Detect column types
        const firstRow = rows[0] || {};
        const headers = Object.keys(firstRow).map((h) =>
          h.toLowerCase().trim(),
        );

        let teamInfo: any = null;
        const contacts: any[] = [];

        // Try to extract school name from filename (e.g. "Abilene_Christian_Import_Data.csv" -> "Abilene Christian")
        const filenameMatch = filename.match(
          /^([^_]+(?:_[^_]+)*?)_?(?:import|data|coaches|staff|contacts)/i,
        );
        let schoolNameFromFile: string | null = null;
        if (filenameMatch) {
          schoolNameFromFile = filenameMatch[1].replace(/_/g, " ").trim();
          // Apply cleanSchoolName function
          schoolNameFromFile = cleanSchoolName(schoolNameFromFile);
        }

        // Check for team info columns
        const hasTeamColumns = headers.some((h) =>
          ["organization", "nickname", "conference", "stadium"].includes(h),
        );

        // Check for contact columns
        const hasContactColumns = headers.some((h) =>
          [
            "title",
            "name",
            "email",
            "e-mail",
            "phone",
            "x",
            "twitter",
          ].includes(h),
        );

        // If first row has team columns, extract team info
        if (hasTeamColumns && !hasContactColumns) {
          const row = rows[0];
          teamInfo = {
            name:
              row["Organization"] ||
              row["organization"] ||
              row["School"] ||
              row["school"],
            nickname: row["Nickname"] || row["nickname"],
            conference: row["Conference"] || row["conference"],
            levelOfPlay:
              row["Level Of Play"] || row["level_of_play"] || row["Level"],
            colors: row["Colors"] || row["colors"],
            website: row["Website"] || row["Web Site"] || row["website"],
            facebook: row["Facebook"] || row["facebook"],
            twitter: row["Twitter"] || row["X"] || row["twitter"] || row["x"],
            instagram: row["Instagram"] || row["instagram"],
            stadiumName: row["Stadium"] || row["stadium"],
            fieldSurface: row["Field Surface"] || row["field_surface"],
            capacity: row["Capacity"] || row["capacity"],
            address: row["Address"] || row["address"],
          };
          rows = rows.slice(1); // Remove team row from contacts
        }

        // Parse contacts
        console.log("[CSV PARSE] Headers found:", headers);
        console.log("[CSV PARSE] First row keys:", Object.keys(rows[0] || {}));

        for (const row of rows) {
          // Map various possible column names (case-insensitive)
          const getField = (...keys: string[]): string | null => {
            for (const key of keys) {
              if (row[key] !== undefined && row[key] !== "")
                return String(row[key]).trim();
              // Try case-insensitive match
              const lowerKey = key.toLowerCase();
              for (const rowKey of Object.keys(row)) {
                if (
                  rowKey.toLowerCase() === lowerKey &&
                  row[rowKey] !== undefined &&
                  row[rowKey] !== ""
                ) {
                  return String(row[rowKey]).trim();
                }
              }
            }
            return null;
          };

          const title =
            getField("Title", "title", "Position", "position") || "Staff";
          const name = getField(
            "Name",
            "name",
            "Full Name",
            "fullname",
            "Coach Name",
            "Staff Name",
          );
          const assignments = getField(
            "Assignments",
            "assignments",
            "Role",
            "role",
            "Responsibility",
          );
          const email = getField(
            "EMail",
            "Email",
            "E-Mail",
            "email",
            "e-mail",
            "E Mail",
          );
          const phone = getField(
            "Phone",
            "phone",
            "Office Phone",
            "Work Phone",
          );
          const cell = getField("Cell", "cell", "Mobile", "Cell Phone");
          const twitter = getField("X", "x", "Twitter", "twitter", "Social");

          // Accept contact if they have a name (email is optional but preferred)
          if (name) {
            // Split name into first/last
            const nameParts = name.trim().split(" ");
            const firstName = nameParts[0] || "";
            const lastName = nameParts.slice(1).join(" ") || "";

            // Check if contact exists (by email if available, else always treat as new)
            let exists = false;
            if (email) {
              exists = await storage.coachExistsByEmail(email);
            }

            contacts.push({
              title,
              name,
              firstName,
              lastName,
              assignments,
              email: email || null,
              phone: phone || cell || null,
              twitter,
              schoolName: teamInfo?.name || "",
              isNew: !exists,
              status: exists ? "update" : "new",
            });
          }
        }

        console.log(
          "[CSV PARSE] Parsed",
          contacts.length,
          "contacts, skipped rows without names",
        );

        // If no teamInfo from columns, try to create from filename
        if (!teamInfo && schoolNameFromFile) {
          const schoolExists =
            await storage.schoolExistsByName(schoolNameFromFile);
          teamInfo = {
            name: schoolNameFromFile,
            isNew: !schoolExists,
            status: schoolExists ? "update" : "new",
          };
          // Update contacts with school name
          contacts.forEach((c) => (c.schoolName = schoolNameFromFile));
        }

        // Check if school exists
        if (teamInfo?.name) {
          const schoolExists = await storage.schoolExistsByName(teamInfo.name);
          teamInfo.isNew = !schoolExists;
          teamInfo.status = schoolExists ? "update" : "new";
        }

        console.log(
          "[CSV PARSE] Parsed",
          contacts.length,
          "contacts from",
          filename,
        );

        res.json({
          success: true,
          teamInfo,
          contacts,
          summary: {
            schoolName: teamInfo?.name || "Unknown",
            totalContacts: contacts.length,
            newContacts: contacts.filter((c: any) => c.isNew).length,
            updateContacts: contacts.filter((c: any) => !c.isNew).length,
          },
        });
      } catch (error: any) {
        console.error("CSV parse error:", error);
        res.status(500).json({ error: error.message });
      }
    },
  );

  app.post(
    "/api/admin/commit-staff-contacts",
    requireAdmin,
    async (req, res) => {
      try {
        const { contacts, schoolName, clearExisting } = req.body;

        if (!contacts || !Array.isArray(contacts)) {
          return res.status(400).json({ error: "Contacts array is required" });
        }
        if (!schoolName || typeof schoolName !== "string") {
          return res.status(400).json({ error: "School name is required" });
        }

        if (clearExisting) {
          await storage.clearStaffContactsBySchool(schoolName);
        }

        const results = await storage.bulkUpsertStaffContacts(
          contacts.map((c: any) => ({
            name: c.name,
            schoolName,
            title: c.title,
            email: c.email,
            phone: c.phone,
            cell: c.cell,
            twitter: c.twitter,
            source: c.source || "greenbook_paste",
          })),
          schoolName,
          "greenbook_paste",
        );

        res.json({
          success: true,
          message: `Saved ${results.added} new, updated ${results.updated} staff contacts`,
          ...results,
        });
      } catch (error: any) {
        console.error("Commit staff contacts error:", error);
        res.status(500).json({ error: "Failed to save staff contacts" });
      }
    },
  );

  app.post(
    "/api/admin/sync-staff-to-coaches",
    requireAdmin,
    async (req, res) => {
      try {
        const { schoolName, division } = req.body;

        if (!schoolName || typeof schoolName !== "string") {
          return res.status(400).json({ error: "School name is required" });
        }

        const results = await storage.syncStaffToCoaches(schoolName, division);

        res.json({
          success: true,
          message: `Added ${results.added}, updated ${results.updated}, ${results.movements} movements detected`,
          ...results,
        });
      } catch (error: any) {
        console.error("Sync staff to coaches error:", error);
        res.status(500).json({ error: "Failed to sync staff to coaches" });
      }
    },
  );

  // Upsert school (create or update)
  app.post("/api/admin/upsert-school", requireAdmin, async (req, res) => {
    try {
      const rawData = req.body;

      // Map Green Book fields to database fields
      // Green Book uses "levelOfPlay" but database uses "division"
      if (!rawData.name) {
        return res.status(400).json({ error: "School name is required" });
      }

      const schoolData = {
        name: cleanSchoolName(rawData.name),
        nickname: rawData.nickname || null,
        conference: rawData.conference || null,
        division:
          rawData.levelOfPlay || rawData.level || rawData.division || "Unknown",
        colors: rawData.colors || null,
        stadium: rawData.stadiumName || rawData.stadium || null,
        capacity: rawData.capacity || null,
        address: rawData.address || null,
        website: rawData.website || null,
        twitter: rawData.twitter || null,
        instagram: rawData.instagram || null,
        facebook: rawData.facebook || null,
        gameDayPhone: rawData.gameDayPhone || null,
        officePhone: rawData.officePhone || null,
      };

      console.log(
        "[UPSERT SCHOOL] Saving:",
        schoolData.name,
        "division:",
        schoolData.division,
      );
      const result = await storage.upsertSchool(schoolData);
      console.log(
        "[UPSERT SCHOOL] Result:",
        result.isNew ? "NEW" : "UPDATED",
        result.name,
      );

      // Also update any coaches that have polluted school names matching this school
      if (result && schoolData.name) {
        await storage.cleanupCoachSchoolNames(schoolData.name);
      }

      res.json({
        success: true,
        school: result,
        message: result.isNew ? "School created" : "School updated",
      });
    } catch (error: any) {
      console.error("[UPSERT SCHOOL] Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get school by name (for school profile modal)
  app.get("/api/schools/by-name/:name", async (req, res) => {
    try {
      const schoolName = decodeURIComponent(req.params.name);
      // Clean the input name to ensure we find matching school
      const cleanedName = cleanSchoolName(schoolName);

      const result = await storage.getSchoolByName(cleanedName);

      if (result) {
        res.json({
          success: true,
          school: result.school,
          coachCount: result.coachCount,
        });
      } else {
        res.status(404).json({ error: "School not found" });
      }
    } catch (error: any) {
      console.error("Get school by name error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Database cleanup utility - clean polluted school names
  app.post(
    "/api/admin/cleanup-school-names",
    requireAdmin,
    async (req, res) => {
      try {
        const result = await storage.cleanupAllSchoolNames();
        res.json({
          success: true,
          message: `Cleaned ${result.schoolsFixed} schools and ${result.coachesFixed} coaches`,
          ...result,
        });
      } catch (error: any) {
        console.error("[CLEANUP] Error:", error);
        res.status(500).json({ error: error.message });
      }
    },
  );

  // ============= AI AGENT ROUTES =============

  // Run AI Agent on all pending intel
  app.post("/api/admin/ai-agent/process", requireAdmin, async (req, res) => {
    try {
      const { aiAgent } = await import("./services/ai-agent");
      const result = await aiAgent.processAllPendingIntel();

      res.json({
        success: true,
        message: `Processed ${result.processed} intel items, ${result.autoApproved} auto-approved`,
        ...result,
      });
    } catch (error: any) {
      console.error("[AI AGENT] Process error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get AI Agent logs
  app.get("/api/admin/ai-agent/logs", requireAdmin, async (req, res) => {
    try {
      const logs = await db
        .select()
        .from(aiAgentLogs)
        .orderBy(desc(aiAgentLogs.createdAt))
        .limit(100);

      res.json({ success: true, logs });
    } catch (error: any) {
      console.error("[AI AGENT] Logs error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // ============= NEWS FEED ROUTES =============

  // Get public news feed
  app.get("/api/news", async (req, res) => {
    try {
      const { limit = 20, offset = 0 } = req.query;

      const news = await db
        .select()
        .from(coachingNews)
        .where(eq(coachingNews.isPublished, true))
        .orderBy(desc(coachingNews.publishedAt))
        .limit(Number(limit))
        .offset(Number(offset));

      res.json({ success: true, news });
    } catch (error: any) {
      console.error("[NEWS] Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get news by type
  app.get("/api/news/type/:type", async (req, res) => {
    try {
      const news = await db
        .select()
        .from(coachingNews)
        .where(
          and(
            eq(coachingNews.isPublished, true),
            eq(coachingNews.newsType, req.params.type),
          ),
        )
        .orderBy(desc(coachingNews.publishedAt))
        .limit(20);

      res.json({ success: true, news });
    } catch (error: any) {
      console.error("[NEWS] Type error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get news for a specific school
  app.get("/api/news/school/:school", async (req, res) => {
    try {
      const schoolName = decodeURIComponent(req.params.school);
      const news = await db
        .select()
        .from(coachingNews)
        .where(
          and(
            eq(coachingNews.isPublished, true),
            or(
              like(coachingNews.relatedSchool, `%${schoolName}%`),
              like(coachingNews.fromSchool, `%${schoolName}%`),
              like(coachingNews.toSchool, `%${schoolName}%`),
            ),
          ),
        )
        .orderBy(desc(coachingNews.publishedAt))
        .limit(20);

      res.json({ success: true, news });
    } catch (error: any) {
      console.error("[NEWS] School error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Admin: Manage news
  app.patch("/api/admin/news/:id", requireAdmin, async (req, res) => {
    try {
      const { isPublished, isVerified } = req.body;

      await db
        .update(coachingNews)
        .set({
          ...(isPublished !== undefined && { isPublished }),
          ...(isVerified !== undefined && { isVerified }),
          updatedAt: new Date(),
        })
        .where(eq(coachingNews.id, req.params.id));

      res.json({ success: true });
    } catch (error: any) {
      console.error("[NEWS] Update error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get all news for admin
  app.get("/api/admin/news", requireAdmin, async (req, res) => {
    try {
      const news = await db
        .select()
        .from(coachingNews)
        .orderBy(desc(coachingNews.createdAt))
        .limit(100);

      res.json({ success: true, news });
    } catch (error: any) {
      console.error("[NEWS] Admin error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get coaching news with filtering
  app.get("/api/coaching-news", async (req, res) => {
    const { school, days = 7 } = req.query;

    try {
      const cutoffDate = new Date(
        Date.now() - Number(days) * 24 * 60 * 60 * 1000,
      );

      let query = db
        .select()
        .from(coachingNews)
        .where(gte(coachingNews.publishedAt, cutoffDate))
        .orderBy(desc(coachingNews.publishedAt))
        .limit(50);

      const news = await query;

      const filtered = school
        ? news.filter((n) =>
            n.relatedSchool
              ?.toLowerCase()
              .includes((school as string).toLowerCase()),
          )
        : news;

      res.json(filtered);
    } catch (error) {
      console.error("Error fetching coaching news:", error);
      res.status(500).json({ error: "Failed to fetch coaching news" });
    }
  });

  // Get schools with coaching changes (high-value opportunities)
  app.get("/api/coaching-news/opportunities", async (req, res) => {
    try {
      const cutoffDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      const news = await db
        .select()
        .from(coachingNews)
        .where(
          and(
            gte(coachingNews.publishedAt, cutoffDate),
            inArray(coachingNews.newsType, ["hire", "fire", "resignation"]),
          ),
        )
        .orderBy(desc(coachingNews.confidenceScore));

      const bySchool = news.reduce((acc: any, item) => {
        const schoolKey = item.relatedSchool || "Unknown";
        if (!acc[schoolKey]) {
          acc[schoolKey] = { school: schoolKey, changes: [], total_signal: 0 };
        }
        acc[schoolKey].changes.push({
          position: item.position,
          news_type: item.newsType,
          published_at: item.publishedAt,
          headline: item.headline,
        });
        acc[schoolKey].total_signal += (item.confidenceScore || 0) * 10;
        return acc;
      }, {});

      const opportunities = Object.values(bySchool).sort(
        (a: any, b: any) => b.total_signal - a.total_signal,
      );

      res.json(opportunities);
    } catch (error) {
      console.error("Error fetching opportunities:", error);
      res.status(500).json({ error: "Failed to fetch opportunities" });
    }
  });

  // Admin: Manual refresh of coaching news
  app.post(
    "/api/admin/coaching-news/refresh",
    requireAdmin,
    async (req, res) => {
      try {
        const { runCoachingNewsJob } = await import("./jobs/coaching-news-job");
        runCoachingNewsJob();
        res.json({ success: true, message: "Coaching news refresh started" });
      } catch (error) {
        console.error("Error starting job:", error);
        res.status(500).json({ error: "Failed to start refresh" });
      }
    },
  );

  // ============================================
  // TWITTER SIGNALS API
  // ============================================

  app.get("/api/twitter-signals", async (req, res) => {
    const { school, days = 7 } = req.query;

    try {
      const { twitterSignalService } = await import(
        "./services/twitter-signals"
      );
      let data;

      if (school) {
        data = await twitterSignalService.getSchoolSignals(
          String(school),
          Number(days),
        );
      } else {
        data = await twitterSignalService.getHighValueSignals(7, Number(days));
      }

      res.json(data || []);
    } catch (error) {
      console.error("Error fetching Twitter signals:", error);
      res.status(500).json({ error: "Failed to fetch signals" });
    }
  });

  app.get("/api/twitter-signals/player/:handle", async (req, res) => {
    try {
      const { twitterSignalService } = await import(
        "./services/twitter-signals"
      );
      const data = await twitterSignalService.getPlayerSignals(
        req.params.handle,
      );
      res.json(data || []);
    } catch (error) {
      console.error("Error fetching player signals:", error);
      res.status(500).json({ error: "Failed to fetch signals" });
    }
  });

  app.get("/api/twitter-signals/boost", async (req, res) => {
    const { school, position } = req.query;

    if (!school || !position) {
      return res.status(400).json({ error: "school and position required" });
    }

    try {
      const { twitterSignalService } = await import(
        "./services/twitter-signals"
      );
      const boost = await twitterSignalService.calculateSignalBoost(
        String(school),
        String(position),
      );
      res.json({ school, position, boost });
    } catch (error) {
      console.error("Error calculating boost:", error);
      res.status(500).json({ error: "Failed to calculate boost" });
    }
  });

  // ============= TWITTER FEED ROUTES =============

  // Get tweets for public feed (filtered by accounts or division)
  app.get("/api/twitter/feed", async (req, res) => {
    try {
      const { accounts, limit = "20" } = req.query;
      const limitNum = Math.min(parseInt(limit as string) || 20, 50);

      let tweets;

      // Filter by specific accounts if provided
      if (accounts) {
        const accountList = (accounts as string).split(",");
        tweets = await db
          .select()
          .from(twitterRawTweets)
          .where(inArray(twitterRawTweets.authorUsername, accountList))
          .orderBy(desc(twitterRawTweets.postedAt))
          .limit(limitNum);
      } else {
        tweets = await db
          .select()
          .from(twitterRawTweets)
          .orderBy(desc(twitterRawTweets.postedAt))
          .limit(limitNum);
      }

      res.json({
        success: true,
        tweets,
        count: tweets.length,
      });
    } catch (error: any) {
      console.error("Error fetching Twitter feed:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get coaching intel/news for the carousel (approved extractions)
  app.get("/api/coaching-carousel", async (req, res) => {
    try {
      const { limit = "20" } = req.query;
      const limitNum = Math.min(parseInt(limit as string) || 20, 50);

      // Get approved intel extractions
      const intel = await db
        .select()
        .from(intelExtractions)
        .where(eq(intelExtractions.status, "approved"))
        .orderBy(desc(intelExtractions.createdAt))
        .limit(limitNum);

      // Also get recent coaching news
      const news = await db
        .select()
        .from(coachingNews)
        .where(eq(coachingNews.isPublished, true))
        .orderBy(desc(coachingNews.publishedAt))
        .limit(limitNum);

      // Combine and format for carousel - handle null timestamps
      const carouselItems = [
        ...intel.map((item) => ({
          id: item.id,
          type: "intel",
          headline: `${item.coachName || "Unknown"}: ${item.fromSchool || "Unknown"} → ${item.toSchool || "Unknown"}`,
          subtext: item.position || item.extractionType,
          source: "Twitter Intel",
          timestamp: item.createdAt
            ? new Date(item.createdAt).toISOString()
            : new Date().toISOString(),
          confidence: item.confidenceScore,
        })),
        ...news.map((item) => ({
          id: item.id,
          type: "news",
          headline: item.headline,
          subtext: item.summary,
          source: "Verified News",
          timestamp: item.publishedAt
            ? new Date(item.publishedAt).toISOString()
            : new Date().toISOString(),
          newsType: item.newsType,
        })),
      ]
        .sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
        )
        .slice(0, limitNum);

      res.json({
        success: true,
        items: carouselItems,
        count: carouselItems.length,
      });
    } catch (error: any) {
      console.error("Error fetching coaching carousel:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get live stats for the news page header
  app.get("/api/portal-stats", async (req, res) => {
    try {
      // Count tweets from last 24 hours
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

      const [tweetCount] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(twitterRawTweets)
        .where(gte(twitterRawTweets.postedAt, oneDayAgo));

      const [intelCount] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(intelExtractions)
        .where(
          and(
            eq(intelExtractions.status, "approved"),
            gte(intelExtractions.createdAt, oneDayAgo),
          ),
        );

      const [newsCount] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(coachingNews)
        .where(eq(coachingNews.isPublished, true));

      const [accountCount] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(twitterMonitoredAccounts)
        .where(eq(twitterMonitoredAccounts.isActive, true));

      res.json({
        success: true,
        stats: {
          tweetsLast24h: Number(tweetCount?.count || 0),
          intelLast24h: Number(intelCount?.count || 0),
          totalNews: Number(newsCount?.count || 0),
          monitoredAccounts: Number(accountCount?.count || 0),
        },
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ===== SEGMENT 9: NOTIFICATIONS API =====

  // GET admin notifications (userId is null)
  app.get("/api/admin/notifications", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    try {
      const adminNotifications = await db
        .select()
        .from(userNotifications)
        .where(sql`${userNotifications.userId} IS NULL`)
        .orderBy(desc(userNotifications.createdAt))
        .limit(50);

      res.json(adminNotifications);
    } catch (error: any) {
      console.error("Error fetching admin notifications:", error);
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });

  // GET admin unread count
  app.get("/api/admin/notifications/unread-count", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.json({ count: 0 });
    }

    try {
      const [result] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(userNotifications)
        .where(
          sql`${userNotifications.userId} IS NULL AND ${userNotifications.isRead} = false`,
        );
      res.json({ count: result?.count || 0 });
    } catch (error: any) {
      console.error("Error fetching admin unread count:", error);
      res.status(500).json({ error: "Failed to fetch count" });
    }
  });

  // PATCH mark admin notification as read
  app.patch("/api/admin/notifications/:id/read", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    try {
      const notificationId = String(req.params.id);
      await db
        .update(userNotifications)
        .set({ isRead: true })
        .where(eq(userNotifications.id, notificationId));
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error marking notification read:", error);
      res.status(500).json({ error: "Failed to update notification" });
    }
  });

  // POST mark all admin notifications as read
  app.post("/api/admin/notifications/mark-all-read", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    try {
      await db
        .update(userNotifications)
        .set({ isRead: true })
        .where(sql`${userNotifications.userId} IS NULL`);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error marking all read:", error);
      res.status(500).json({ error: "Failed to update notifications" });
    }
  });

  // ===== GM DISCOVERY ROUTES =====

  // Get featured GMs (for dashboard display)
  app.get("/api/gm/featured", async (req, res) => {
    try {
      const featuredGMs = await db
        .select()
        .from(coaches)
        .where(and(eq(coaches.isGM, true), eq(coaches.featuredContact, true)))
        .orderBy(coaches.gmPriority)
        .limit(10);

      res.json(featuredGMs);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get all GMs
  app.get("/api/gm/all", async (req, res) => {
    try {
      const allGMs = await db
        .select()
        .from(coaches)
        .where(eq(coaches.isGM, true))
        .orderBy(coaches.gmPriority, coaches.schoolName);

      res.json(allGMs);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get GM discovery stats
  app.get("/api/admin/gm/stats", requireAdmin, async (req, res) => {
    try {
      const { getGMStats } = await import("./services/gm-identifier");
      const stats = await getGMStats();
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get pending GM discoveries
  app.get("/api/admin/gm/discoveries", requireAdmin, async (req, res) => {
    try {
      const { gmDiscovery } = await import("@shared/schema");
      const pending = await db
        .select()
        .from(gmDiscovery)
        .where(eq(gmDiscovery.status, "pending"))
        .orderBy(desc(gmDiscovery.createdAt));

      res.json(pending);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Scan existing coaches for GMs
  app.post("/api/admin/gm/scan", requireAdmin, async (req, res) => {
    try {
      const { identifyExistingGMs } = await import("./services/gm-identifier");
      const result = await identifyExistingGMs();
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Crawl Twitter for GMs
  app.post("/api/admin/gm/crawl", requireAdmin, async (req, res) => {
    try {
      const { limit = 10 } = req.body;
      const { gmCrawler } = await import("./services/gm-twitter-crawler");
      const result = await gmCrawler.crawlSchoolsForGMs(limit);
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Approve a GM discovery
  app.post("/api/admin/gm/approve/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { gmDiscovery } = await import("@shared/schema");
      const { determineGMPriority } = await import("./services/gm-discovery");
      const { detectCoachingMove, handleCoachingMove } = await import(
        "./services/coach-dedup"
      );

      // Get the discovery record
      const [discovery] = await db
        .select()
        .from(gmDiscovery)
        .where(eq(gmDiscovery.id, id));

      if (!discovery) {
        return res.status(404).json({ error: "Discovery not found" });
      }

      const priority = determineGMPriority(discovery.gmTitle || "");
      const firstName = discovery.gmName?.split(" ")[0] || "";
      const lastName = discovery.gmName?.split(" ").slice(1).join(" ") || "";

      // Check for existing coach with same name (detect coaching move)
      const { isMove, existingCoach } = await detectCoachingMove(
        firstName,
        lastName,
        discovery.schoolName || "",
        discovery.gmTitle || "",
      );

      let resultCoach;

      if (isMove && existingCoach) {
        // Coach moved schools - update existing record with history
        console.log(
          `[GM Approve] Coaching move detected: ${firstName} ${lastName}`,
        );
        await handleCoachingMove(
          existingCoach.id,
          discovery.schoolName || "",
          discovery.gmTitle || "",
        );

        // Update GM fields on existing record
        const [updated] = await db
          .update(coaches)
          .set({
            twitter: discovery.gmTwitter || existingCoach.twitter,
            email: discovery.gmEmail || existingCoach.email,
            phone: discovery.gmPhone || existingCoach.phone,
            isGM: true,
            gmVerified: true,
            gmPriority: priority,
            featuredContact: priority === 1,
            updatedAt: new Date(),
          })
          .where(eq(coaches.id, existingCoach.id))
          .returning();

        resultCoach = updated;
      } else if (existingCoach) {
        // Same school, just update GM fields
        console.log(
          `[GM Approve] Updating existing coach: ${firstName} ${lastName}`,
        );
        const [updated] = await db
          .update(coaches)
          .set({
            positionTitle: discovery.gmTitle,
            twitter: discovery.gmTwitter || existingCoach.twitter,
            email: discovery.gmEmail || existingCoach.email,
            phone: discovery.gmPhone || existingCoach.phone,
            isGM: true,
            gmVerified: true,
            gmPriority: priority,
            featuredContact: priority === 1,
            updatedAt: new Date(),
          })
          .where(eq(coaches.id, existingCoach.id))
          .returning();

        resultCoach = updated;
      } else {
        // New coach - insert
        console.log(
          `[GM Approve] Creating new coach: ${firstName} ${lastName}`,
        );
        const [newCoach] = await db
          .insert(coaches)
          .values({
            firstName,
            lastName,
            schoolName: discovery.schoolName,
            positionTitle: discovery.gmTitle,
            twitter: discovery.gmTwitter,
            email: discovery.gmEmail,
            phone: discovery.gmPhone,
            isGM: true,
            gmVerified: true,
            gmPriority: priority,
            featuredContact: priority === 1,
          })
          .returning();

        resultCoach = newCoach;
      }

      // Update discovery status
      await db
        .update(gmDiscovery)
        .set({
          status: "added_to_db",
          verifiedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(gmDiscovery.id, id));

      res.json({ success: true, coach: resultCoach });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Reject a GM discovery
  app.post("/api/admin/gm/reject/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { gmDiscovery } = await import("@shared/schema");

      await db
        .update(gmDiscovery)
        .set({
          status: "rejected",
          updatedAt: new Date(),
        })
        .where(eq(gmDiscovery.id, id));

      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Toggle coach as GM
  app.patch("/api/admin/coach/:id/gm", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { isGM, gmPriority, featuredContact } = req.body;

      const [updated] = await db
        .update(coaches)
        .set({
          isGM,
          gmPriority,
          featuredContact,
          updatedAt: new Date(),
        })
        .where(eq(coaches.id, id))
        .returning();

      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Trigger manual Twitter fetch (for refresh button on public page)
  app.post("/api/twitter/refresh", async (req, res) => {
    try {
      // Rate limit: check last fetch time
      const lastFetch = (global as any).lastTwitterFetch || 0;
      const now = Date.now();
      const minInterval = 60000; // 1 minute minimum between fetches

      if (now - lastFetch < minInterval) {
        return res.json({
          success: true,
          message: "Rate limited - please wait before refreshing",
          cached: true,
        });
      }

      (global as any).lastTwitterFetch = now;

      // Import and run the Twitter fetch using named exports
      const { fetchAllMonitoredAccounts, isTwitterConfigured } = await import(
        "./services/twitter-service"
      );

      if (!isTwitterConfigured()) {
        return res.json({
          success: false,
          message: "Twitter API is not configured",
          newTweets: 0,
          accountsChecked: 0,
        });
      }

      const results = await fetchAllMonitoredAccounts();
      const totalNewTweets = results.reduce((sum, r) => sum + r.count, 0);

      res.json({
        success: true,
        message: `Fetched ${totalNewTweets} new tweets from ${results.length} accounts`,
        newTweets: totalNewTweets,
        accountsChecked: results.length,
        results,
      });
    } catch (error: any) {
      console.error("Error refreshing Twitter:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // ===== AUTOMATION API ENDPOINTS (n8n/Apify Integration) =====
  // These endpoints are secured with x-automation-key header authentication

  // Middleware to verify automation API key with timing-safe comparison
  const requireAutomationKey = (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    const apiKey = req.headers["x-automation-key"] as string;
    const expectedKey = process.env.AUTOMATION_SECRET_KEY;

    if (!expectedKey) {
      console.error("AUTOMATION_SECRET_KEY is not configured");
      return res
        .status(500)
        .json({ error: "Automation API is not configured" });
    }

    if (!apiKey) {
      return res.status(401).json({ error: "Missing automation API key" });
    }

    // Use timing-safe comparison to prevent timing attacks
    const apiKeyBuffer = Buffer.from(apiKey);
    const expectedKeyBuffer = Buffer.from(expectedKey);

    if (
      apiKeyBuffer.length !== expectedKeyBuffer.length ||
      !crypto.timingSafeEqual(apiKeyBuffer, expectedKeyBuffer)
    ) {
      return res.status(401).json({ error: "Invalid automation API key" });
    }

    next();
  };

  // Rate limiting for automation endpoints
  const automationLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 100, // 100 requests per minute
    message: { error: "Too many automation requests. Please slow down." },
    standardHeaders: true,
    legacyHeaders: false,
  });

  // Sanitize payload for logging - remove sensitive fields
  const sanitizePayloadForLog = (payload: any): any => {
    if (!payload || typeof payload !== "object") return payload;
    const sensitiveFields = [
      "password",
      "apiKey",
      "secret",
      "token",
      "key",
      "authorization",
    ];
    const sanitized = { ...payload };
    for (const field of sensitiveFields) {
      if (field in sanitized) {
        sanitized[field] = "[REDACTED]";
      }
    }
    return sanitized;
  };

  // Health check for automation API
  app.get("/api/automation/health", requireAutomationKey, (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Create portal entry from automation
  app.post(
    "/api/automation/portal-entry",
    requireAutomationKey,
    automationLimiter,
    async (req, res) => {
      const startTime = Date.now();
      try {
        const {
          playerName,
          fromSchool,
          position,
          status,
          year,
          sourceUrl,
          source,
        } = req.body;

        if (!playerName || !fromSchool) {
          return res
            .status(400)
            .json({ error: "playerName and fromSchool are required" });
        }

        // Check for duplicate
        const existing = await storage.getPortalEntryByPlayerAndSchool(
          playerName,
          fromSchool,
        );
        if (existing) {
          await storage.createAutomationLog({
            endpoint: "/api/automation/portal-entry",
            payload: sanitizePayloadForLog(req.body),
            success: true,
            errorMessage: null,
            source: source || "unknown",
            executionTimeMs: Date.now() - startTime,
          });
          return res.json({ success: true, action: "exists", entry: existing });
        }

        // Create new entry
        const entry = await storage.createPortalEntry({
          playerName,
          fromSchool,
          position: position || null,
          status: status || "in_portal",
          year: year || null,
          sourceUrl: sourceUrl || null,
        });

        await storage.createAutomationLog({
          endpoint: "/api/automation/portal-entry",
          payload: sanitizePayloadForLog(req.body),
          success: true,
          errorMessage: null,
          source: source || "unknown",
          executionTimeMs: Date.now() - startTime,
        });

        res.json({ success: true, action: "created", entry });
      } catch (error: any) {
        await storage.createAutomationLog({
          endpoint: "/api/automation/portal-entry",
          payload: sanitizePayloadForLog(req.body),
          success: false,
          errorMessage: error.message,
          source: req.body?.source || "unknown",
          executionTimeMs: Date.now() - startTime,
        });
        res.status(500).json({ error: error.message });
      }
    },
  );

  // Batch create portal entries from automation
  app.post(
    "/api/automation/portal-entries/batch",
    requireAutomationKey,
    automationLimiter,
    async (req, res) => {
      const startTime = Date.now();
      try {
        const { entries, source } = req.body;

        if (!Array.isArray(entries)) {
          return res.status(400).json({ error: "entries must be an array" });
        }

        const results = { created: 0, existing: 0, errors: 0 };

        for (const entry of entries) {
          try {
            const existing = await storage.getPortalEntryByPlayerAndSchool(
              entry.playerName,
              entry.fromSchool,
            );
            if (existing) {
              results.existing++;
            } else {
              await storage.createPortalEntry({
                playerName: entry.playerName,
                fromSchool: entry.fromSchool,
                position: entry.position || null,
                status: entry.status || "in_portal",
                year: entry.year || null,
                sourceUrl: entry.sourceUrl || null,
              });
              results.created++;
            }
          } catch (e) {
            results.errors++;
          }
        }

        await storage.createAutomationLog({
          endpoint: "/api/automation/portal-entries/batch",
          payload: { count: entries.length, source },
          success: true,
          errorMessage: null,
          source: source || "unknown",
          executionTimeMs: Date.now() - startTime,
        });

        res.json({ success: true, results });
      } catch (error: any) {
        await storage.createAutomationLog({
          endpoint: "/api/automation/portal-entries/batch",
          payload: sanitizePayloadForLog(req.body),
          success: false,
          errorMessage: error.message,
          source: req.body?.source || "unknown",
          executionTimeMs: Date.now() - startTime,
        });
        res.status(500).json({ error: error.message });
      }
    },
  );

  // Submit coach update for admin review
  app.post(
    "/api/automation/coach-update",
    requireAutomationKey,
    automationLimiter,
    async (req, res) => {
      const startTime = Date.now();
      try {
        const { coachName, field, oldValue, newValue, source } = req.body;

        if (!coachName || !field || !newValue) {
          return res
            .status(400)
            .json({ error: "coachName, field, and newValue are required" });
        }

        const result = await storage.createPendingCoachUpdateFromAutomation({
          coachName,
          field,
          oldValue,
          newValue,
          source: source || "automation",
        });

        await storage.createAutomationLog({
          endpoint: "/api/automation/coach-update",
          payload: sanitizePayloadForLog(req.body),
          success: result.success,
          errorMessage: result.success ? null : result.error,
          source: source || "unknown",
          executionTimeMs: Date.now() - startTime,
        });

        res.json(result);
      } catch (error: any) {
        await storage.createAutomationLog({
          endpoint: "/api/automation/coach-update",
          payload: sanitizePayloadForLog(req.body),
          success: false,
          errorMessage: error.message,
          source: req.body?.source || "unknown",
          executionTimeMs: Date.now() - startTime,
        });
        res.status(500).json({ error: error.message });
      }
    },
  );

  // Get portal entries (for external tools)
  app.get(
    "/api/automation/portal-entries",
    requireAutomationKey,
    automationLimiter,
    async (req, res) => {
      try {
        const { status, position } = req.query;
        const entries = await storage.getPortalEntries({
          status: status as string | undefined,
          position: position as string | undefined,
        });
        res.json({ success: true, entries });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // Get automation logs (for debugging)
  app.get(
    "/api/automation/logs",
    requireAutomationKey,
    automationLimiter,
    async (req, res) => {
      try {
        const limit = parseInt(req.query.limit as string) || 100;
        const logs = await storage.getAutomationLogs(limit);
        res.json({ success: true, logs });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // Ingest tweets from Apify webhook - with Claude processing
  app.post(
    "/api/automation/ingest-tweets",
    automationLimiter,
    async (req, res) => {
      const startTime = Date.now();
      try {
        const token = req.headers["x-apify-token"] as string;
        if (
          token !== process.env.APIFY_WEBHOOK_TOKEN &&
          token !== "cfb_portal_webhook_2025_secure_key"
        ) {
          return res.status(401).json({ error: "Invalid webhook token" });
        }

        const tweets = req.body;
        if (!Array.isArray(tweets)) {
          return res.status(400).json({ error: "Expected array of tweets" });
        }

        let processed = 0;
        let created = 0;
        let skipped = 0;

        for (const tweet of tweets.slice(0, 50)) {
          // Limit to 50 per batch
          try {
            const text = tweet.text || tweet.full_text || "";
            if (!text) continue;

            // Use Claude to extract player info
            const response = await anthropic.messages.create({
              model: "claude-3-haiku-20240307",
              max_tokens: 500,
              system: `Extract transfer portal information from this tweet. Return JSON only:
{
  "isRelevant": boolean,
  "playerName": string or null,
  "position": string or null (QB, RB, WR, TE, OL, DL, LB, DB, K, P),
  "fromSchool": string or null,
  "toSchool": string or null,
  "type": "portal_entry" | "commitment" | "decommitment" | "visit" | "offer" | "other"
}
If tweet is not about transfer portal, set isRelevant: false.`,
              messages: [{ role: "user", content: text }],
            });

            const content = response.content[0];
            if (content.type !== "text") continue;

            // Parse Claude's response (strip markdown if present)
            let jsonStr = content.text.trim();
            if (jsonStr.startsWith("```json")) {
              jsonStr = jsonStr.slice(7);
            } else if (jsonStr.startsWith("```")) {
              jsonStr = jsonStr.slice(3);
            }
            if (jsonStr.endsWith("```")) {
              jsonStr = jsonStr.slice(0, -3);
            }
            jsonStr = jsonStr.trim();

            const extraction = JSON.parse(jsonStr);

            if (extraction.isRelevant && extraction.playerName) {
              // Store in database
              await db.insert(intelExtractions).values({
                sourceTweetId: tweet.id || null,
                extractionType: extraction.type || "portal_entry",
                playerName: extraction.playerName,
                position: extraction.position,
                fromSchool: extraction.fromSchool,
                toSchool: extraction.toSchool,
                rawText: text.substring(0, 1000),
                confidenceScore: 80,
                status: "pending",
              });
              created++;
            } else {
              skipped++;
            }
            processed++;
          } catch (e) {
            console.error("[Ingest] Error processing tweet:", e);
            skipped++;
          }
        }

        // Log the webhook call
        await storage.createAutomationLog({
          endpoint: "/api/automation/ingest-tweets",
          payload: sanitizePayloadForLog({
            count: tweets.length,
            processed,
            created,
            skipped,
          }),
          success: true,
          errorMessage: null,
          source: "apify_twitter",
          executionTimeMs: Date.now() - startTime,
        });

        res.json({ success: true, processed, created, skipped });
      } catch (error: any) {
        console.error("[Ingest] Webhook error:", error);
        await storage.createAutomationLog({
          endpoint: "/api/automation/ingest-tweets",
          payload: sanitizePayloadForLog(req.body),
          success: false,
          errorMessage: error.message,
          source: "apify_twitter",
          executionTimeMs: Date.now() - startTime,
        });
        res.status(500).json({ error: error.message });
      }
    },
  );

  // ===== DEPTH CHART ENDPOINTS =====

  // POST /api/automation/ingest-depth-charts - webhook to receive depth chart data from Apify
  app.post(
    "/api/automation/ingest-depth-charts",
    automationLimiter,
    async (req, res) => {
      const startTime = Date.now();
      console.log("[DepthChart] Webhook received");
      
      try {
        const authHeader = req.headers["x-apify-token"];
        if (authHeader !== "cfb_portal_webhook_2025_secure_key") {
          console.error("[DepthChart] Invalid auth token");
          return res.status(401).json({ error: "Unauthorized" });
        }

        // Check if this is Apify's metadata wrapper or direct player array
        const { resource, eventType } = req.body;
        
        let players: any[] = [];
        
        if (resource?.defaultDatasetId) {
          // Apify webhook format - fetch data from dataset
          if (eventType !== "ACTOR.RUN.SUCCEEDED") {
            console.log("[DepthChart] Ignoring non-success event:", eventType);
            return res.json({ message: "Ignored non-success event" });
          }
          
          const datasetId = resource.defaultDatasetId;
          console.log("[DepthChart] Fetching data from Apify dataset:", datasetId);
          
          const apifyToken = process.env.APIFY_API_TOKEN;
          if (!apifyToken) {
            return res.status(500).json({ error: "APIFY_API_TOKEN not configured" });
          }
          
          const client = new ApifyClient({ token: apifyToken });
          const dataset = client.dataset(datasetId);
          const { items } = await dataset.listItems();
          
          console.log("[DepthChart] Received", items.length, "items from Apify dataset");
          
          // Transform Apify output to our player format
          for (const item of items) {
            const school = item.team || item.school || item.schoolName;
            const positions = item.positions || item.depthChart || [];
            
            if (Array.isArray(positions)) {
              for (const posGroup of positions) {
                const position = posGroup.position || posGroup.name;
                const posPlayers = posGroup.players || posGroup.roster || [];
                
                for (let i = 0; i < posPlayers.length; i++) {
                  const p = posPlayers[i];
                  players.push({
                    school,
                    position,
                    playerName: p.name || p.playerName,
                    depthPosition: p.rank || p.depth || i + 1,
                    isTransfer: p.isTransfer || false,
                    isFreshman: p.isFreshman || p.year === "Fr" || false,
                    sourceUrl: item.sourceUrl || null,
                  });
                }
              }
            }
          }
        } else if (Array.isArray(req.body)) {
          // Direct player array format (legacy/manual)
          players = req.body;
        } else {
          console.error("[DepthChart] Invalid payload format");
          return res.status(400).json({ error: "Expected array of players or Apify webhook payload" });
        }

        console.log("[DepthChart] Processing", players.length, "players");
        
        let upserted = 0;
        let skipped = 0;

        for (const player of players) {
          try {
            const {
              school,
              position,
              playerName,
              depthPosition,
              isTransfer,
              isFreshman,
              sourceUrl,
            } = player;

            if (!school || !position || !playerName) {
              skipped++;
              continue;
            }

            await db
              .insert(depthChartPlayers)
              .values({
                school,
                position,
                playerName,
                depthPosition: depthPosition || 1,
                isTransfer: isTransfer || false,
                isFreshman: isFreshman || false,
                sourceUrl: sourceUrl || null,
                scrapedAt: new Date(),
              })
              .onConflictDoUpdate({
                target: [
                  depthChartPlayers.school,
                  depthChartPlayers.position,
                  depthChartPlayers.playerName,
                ],
                set: {
                  depthPosition: depthPosition || 1,
                  isTransfer: isTransfer || false,
                  isFreshman: isFreshman || false,
                  sourceUrl: sourceUrl || null,
                  scrapedAt: new Date(),
                  updatedAt: new Date(),
                },
              });
            upserted++;
          } catch (e) {
            console.error("[DepthChart] Error upserting player:", e);
            skipped++;
          }
        }

        console.log("[DepthChart] Complete: upserted", upserted, "skipped", skipped);

        await storage.createAutomationLog({
          endpoint: "/api/automation/ingest-depth-charts",
          payload: { count: players.length, upserted, skipped },
          success: true,
          errorMessage: null,
          source: "apify_depth_charts",
          executionTimeMs: Date.now() - startTime,
        });

        res.json({ success: true, upserted, skipped });
      } catch (error: any) {
        console.error("[DepthChart] Webhook error:", error);
        await storage.createAutomationLog({
          endpoint: "/api/automation/ingest-depth-charts",
          payload: req.body,
          success: false,
          errorMessage: error.message,
          source: "apify_depth_charts",
          executionTimeMs: Date.now() - startTime,
        });
        res.status(500).json({ error: error.message });
      }
    },
  );

  // POST /api/admin/depth-charts/scrape - admin endpoint to trigger Apify rescrape
  app.post("/api/admin/depth-charts/scrape", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    try {
      // Get current depth chart stats
      const count = await storage.getDepthChartCount();
      
      // Get the most recent scrape time by checking players
      const recentPlayers = await db
        .select({ scrapedAt: depthChartPlayers.scrapedAt })
        .from(depthChartPlayers)
        .orderBy(desc(depthChartPlayers.scrapedAt))
        .limit(1);

      const lastScraped = recentPlayers[0]?.scrapedAt || null;

      // Check if Apify is configured and trigger actor run
      const apifyToken = process.env.APIFY_API_TOKEN;
      const apifyActorId = process.env.APIFY_DEPTH_CHART_ACTOR_ID || "ourlads-depth-charts";
      let triggerResult = null;
      
      if (apifyToken) {
        try {
          // Trigger Apify actor run
          const apifyResponse = await fetch(
            `https://api.apify.com/v2/acts/${apifyActorId}/runs?token=${apifyToken}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                webhooks: [{
                  eventTypes: ["ACTOR.RUN.SUCCEEDED"],
                  requestUrl: `${process.env.REPLIT_DEV_DOMAIN || process.env.REPLIT_DOMAINS?.split(",")?.[0] || "https://cfb-pipeline.replit.app"}/api/automation/ingest-depth-charts`
                }]
              })
            }
          );
          
          if (apifyResponse.ok) {
            const runData = await apifyResponse.json();
            triggerResult = { triggered: true, runId: runData.data?.id };
            console.log("[DepthChart] Apify actor triggered:", runData.data?.id);
          } else {
            const errorText = await apifyResponse.text();
            console.error("[DepthChart] Apify trigger failed:", errorText);
            triggerResult = { triggered: false, error: "Failed to trigger Apify" };
          }
        } catch (apifyError: any) {
          console.error("[DepthChart] Apify API error:", apifyError.message);
          triggerResult = { triggered: false, error: apifyError.message };
        }
      }

      res.json({
        success: true,
        count,
        lastScraped,
        apify: triggerResult || { triggered: false, reason: "APIFY_API_TOKEN not configured" },
        message: triggerResult?.triggered 
          ? `Apify scraper triggered! ${count} schools currently in database.`
          : `Found ${count} schools with depth chart data. Configure APIFY_API_TOKEN to enable manual refresh.`
      });
    } catch (error: any) {
      console.error("[DepthChart] Scrape endpoint error:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // GET /api/depth-charts - returns distinct schools
  app.get("/api/depth-charts", async (req, res) => {
    try {
      const result = await db
        .selectDistinct({ school: depthChartPlayers.school })
        .from(depthChartPlayers)
        .orderBy(depthChartPlayers.school);
      res.json(result);
    } catch (error: any) {
      console.error("[DepthChart] Error fetching schools:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // GET /api/depth-charts/:school - returns players grouped by position
  app.get("/api/depth-charts/:school", async (req, res) => {
    try {
      const { school } = req.params;
      const players = await db
        .select()
        .from(depthChartPlayers)
        .where(ilike(depthChartPlayers.school, `%${school}%`))
        .orderBy(depthChartPlayers.position, depthChartPlayers.depthPosition);

      // Group by position
      const grouped: Record<string, typeof players> = {};
      for (const player of players) {
        if (!grouped[player.position]) {
          grouped[player.position] = [];
        }
        grouped[player.position].push(player);
      }

      res.json(grouped);
    } catch (error: any) {
      console.error("[DepthChart] Error fetching school depth chart:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // ==========================================
  // USER MANAGEMENT & CONCIERGE API
  // ==========================================

  // 1. GET USER STATS (Dashboard Analytics)
  app.get("/api/admin/users/stats", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    try {
      const allUsers = await db
        .select({
          subscriptionStatus: users.subscriptionStatus,
          profileCompleted: users.profileCompleted,
          createdAt: users.createdAt,
        })
        .from(users);

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const total = allUsers.length;
      const premium = allUsers.filter(
        (u) => u.subscriptionStatus === "active",
      ).length;

      res.json({
        total,
        premium,
        free: total - premium,
        profileComplete: allUsers.filter((u) => u.profileCompleted).length,
        profileIncomplete: allUsers.filter((u) => !u.profileCompleted).length,
        recentSignups: allUsers.filter(
          (u) => u.createdAt && new Date(u.createdAt) > sevenDaysAgo,
        ).length,
        conversionRate:
          total > 0 ? ((premium / total) * 100).toFixed(1) + "%" : "0%",
      });
    } catch (error) {
      console.error("Stats error:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  // 2. GET ALL USERS (List View with Saved Coach Counts)
  app.get("/api/admin/users", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    try {
      const allUsers = await db
        .select({
          id: users.id,
          email: users.email,
          name: users.name,
          position: users.position,
          gpa: users.gpa,
          eligibilityYears: users.eligibilityYears,
          levelOfPlay: users.levelOfPlay,
          twitterHandle: users.twitterHandle,
          phone: users.phone,
          subscriptionStatus: users.subscriptionStatus,
          subscriptionTier: users.subscriptionTier,
          profileCompleted: users.profileCompleted,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(desc(users.createdAt));

      // Get saved coach counts per user
      const savedCounts = await db
        .select({
          userId: savedCoaches.userId,
          count: sql<number>`count(*)::int`.as("count"),
        })
        .from(savedCoaches)
        .groupBy(savedCoaches.userId);

      const usersWithStats = allUsers.map((user) => ({
        ...user,
        savedCoachesCount:
          savedCounts.find((s) => s.userId === user.id)?.count || 0,
      }));

      res.json(usersWithStats);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  // 3. GET SINGLE USER DETAILS (Concierge View)
  app.get("/api/admin/users/:userId", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    const { userId } = req.params;

    try {
      // Fetch user profile
      const [user] = await db.select().from(users).where(eq(users.id, userId));
      if (!user) return res.status(404).json({ error: "User not found" });

      // Fetch their Board (Saved Coaches with coach details)
      const board = await db
        .select({
          id: savedCoaches.id,
          status: savedCoaches.status,
          notes: savedCoaches.notes,
          createdAt: savedCoaches.createdAt,
          updatedAt: savedCoaches.updatedAt,
          coachId: savedCoaches.coachId,
          coach: coaches,
        })
        .from(savedCoaches)
        .leftJoin(coaches, eq(savedCoaches.coachId, coaches.id))
        .where(eq(savedCoaches.userId, userId))
        .orderBy(desc(savedCoaches.updatedAt));

      // Fetch Admin Notes (CRM history with this user)
      const notes = await db
        .select()
        .from(adminNotes)
        .where(eq(adminNotes.userId, userId))
        .orderBy(desc(adminNotes.createdAt));

      // Fetch Admin Actions (audit trail)
      const actions = await db
        .select()
        .from(adminActions)
        .where(eq(adminActions.userId, userId))
        .orderBy(desc(adminActions.createdAt));

      res.json({ user, board, adminNotes: notes, adminActions: actions });
    } catch (error) {
      console.error("Error fetching user details:", error);
      res.status(500).json({ error: "Failed to fetch user details" });
    }
  });

  // 4. MANUAL SUBSCRIPTION OVERRIDE (Gift/White-Label)
  app.patch("/api/admin/users/:userId/subscription", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    const { userId } = req.params;
    const { status, tier } = req.body;

    try {
      // Get current status for audit
      const [currentUser] = await db
        .select({
          subscriptionStatus: users.subscriptionStatus,
          subscriptionTier: users.subscriptionTier,
        })
        .from(users)
        .where(eq(users.id, userId));

      // Update subscription
      const [updatedUser] = await db
        .update(users)
        .set({
          subscriptionStatus: status,
          subscriptionTier: tier,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning();

      // Log to audit trail
      await db.insert(adminActions).values({
        userId,
        adminId: (req.session as any).adminId,
        actionType: "subscription_override",
        targetType: "user",
        targetId: userId,
        details: {
          oldStatus: currentUser?.subscriptionStatus,
          oldTier: currentUser?.subscriptionTier,
          newStatus: status,
          newTier: tier,
          overrideAt: new Date().toISOString(),
        },
      });

      console.log(
        `[ADMIN] Subscription override: User ${updatedUser.email} → ${tier}/${status}`,
      );
      res.json(updatedUser);
    } catch (error) {
      console.error("Error updating subscription:", error);
      res.status(500).json({ error: "Failed to update subscription" });
    }
  });

  // 5. CONCIERGE: ADD COACH TO USER BOARD
  app.post("/api/admin/users/:userId/board", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    const { userId } = req.params;
    const { coachId, notes, status } = req.body;

    try {
      // Check for duplicate
      const existing = await db
        .select()
        .from(savedCoaches)
        .where(
          and(
            eq(savedCoaches.userId, userId),
            eq(savedCoaches.coachId, coachId),
          ),
        );

      if (existing.length > 0) {
        return res.status(400).json({ message: "Coach already on board" });
      }

      // Get coach name for logging
      const [coach] = await db
        .select({
          firstName: coaches.firstName,
          lastName: coaches.lastName,
          school: coaches.schoolName,
        })
        .from(coaches)
        .where(eq(coaches.id, coachId));

      // Add to board
      const [saved] = await db
        .insert(savedCoaches)
        .values({
          userId,
          coachId,
          status: status || "Target",
          notes: notes || "Added by Concierge Admin",
        })
        .returning();

      // Log to audit trail
      await db.insert(adminActions).values({
        userId,
        adminId: (req.session as any).adminId,
        actionType: "coach_saved",
        targetType: "coach",
        targetId: coachId,
        details: {
          coachName: coach ? `${coach.firstName} ${coach.lastName}` : "Unknown",
          school: coach?.school,
          method: "admin_concierge",
          addedAt: new Date().toISOString(),
        },
      });

      console.log(`[ADMIN] Added coach ${coachId} to user ${userId}'s board`);
      res.json({ success: true, saved });
    } catch (error) {
      console.error("Error adding coach:", error);
      res.status(500).json({ error: "Failed to add coach" });
    }
  });

  // 6. CONCIERGE: UPDATE USER'S BOARD ITEM
  app.patch("/api/admin/users/:userId/board/:boardId", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    const { userId, boardId } = req.params;
    const { status, notes } = req.body;

    try {
      // Get current status for audit
      const [current] = await db
        .select({
          status: savedCoaches.status,
          coachId: savedCoaches.coachId,
        })
        .from(savedCoaches)
        .where(eq(savedCoaches.id, boardId));

      // Update board item
      const [updated] = await db
        .update(savedCoaches)
        .set({
          status,
          notes,
          updatedAt: new Date(),
        })
        .where(
          and(eq(savedCoaches.id, boardId), eq(savedCoaches.userId, userId)),
        )
        .returning();

      if (!updated) {
        return res.status(404).json({ error: "Board item not found" });
      }

      // Log to audit trail
      await db.insert(adminActions).values({
        userId,
        adminId: (req.session as any).adminId,
        actionType: "status_updated",
        targetType: "board",
        targetId: boardId,
        details: {
          oldStatus: current?.status,
          newStatus: status,
          notes,
          updatedAt: new Date().toISOString(),
        },
      });

      console.log(
        `[ADMIN] Updated board item ${boardId} for user ${userId}: ${current?.status} → ${status}`,
      );
      res.json(updated);
    } catch (error) {
      console.error("Error updating board item:", error);
      res.status(500).json({ error: "Failed to update board item" });
    }
  });

  // 7. CONCIERGE: REMOVE COACH FROM USER BOARD
  app.delete("/api/admin/users/:userId/board/:boardId", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    const { userId, boardId } = req.params;

    try {
      // Get coach info before delete for audit
      const [item] = await db
        .select({
          coachId: savedCoaches.coachId,
        })
        .from(savedCoaches)
        .where(eq(savedCoaches.id, boardId));

      const [deleted] = await db
        .delete(savedCoaches)
        .where(
          and(eq(savedCoaches.id, boardId), eq(savedCoaches.userId, userId)),
        )
        .returning();

      if (!deleted) {
        return res.status(404).json({ error: "Board item not found" });
      }

      // Log to audit trail
      await db.insert(adminActions).values({
        userId,
        adminId: (req.session as any).adminId,
        actionType: "coach_removed",
        targetType: "board",
        targetId: boardId,
        details: {
          coachId: item?.coachId,
          removedAt: new Date().toISOString(),
        },
      });

      console.log(
        `[ADMIN] Removed board item ${boardId} from user ${userId}'s board`,
      );
      res.json({ success: true });
    } catch (error) {
      console.error("Error removing board item:", error);
      res.status(500).json({ error: "Failed to remove board item" });
    }
  });

  // ==========================================
  // SEGMENT 3: ADMIN NOTES & COMMUNICATION LOGGING
  // Ref: Source 108 (Admin Features) & Source 66 (Concierge Service)
  // Purpose: Track offline work (calls/emails) and share feedback with players.
  // ==========================================

  // 1. ADD ADMIN NOTE (Private CRM or Shared Feedback)
  // noteType: 'general', 'call_log', 'email_log', 'board_update', 'coaching_advice', 'gm_intel'
  // isVisibleToUser: true = Player sees this in their dashboard
  app.post("/api/admin/users/:userId/notes", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    const { userId } = req.params;
    const { note, noteType, isVisibleToUser, relatedCoachId } = req.body;

    if (!note || note.trim() === "") {
      return res.status(400).json({ error: "Note content is required" });
    }

    try {
      const [newNote] = await db
        .insert(adminNotes)
        .values({
          userId,
          adminId: (req.session as any).adminId,
          note: note.trim(),
          noteType: noteType || "general",
          isVisibleToUser: isVisibleToUser || false,
          relatedCoachId: relatedCoachId || null,
        })
        .returning();

      console.log(
        `[ADMIN] Added ${isVisibleToUser ? "shared" : "private"} ${noteType || "general"} note for user ${userId}`,
      );
      res.json(newNote);
    } catch (error) {
      console.error("Error adding note:", error);
      res.status(500).json({ error: "Failed to add note" });
    }
  });

  // 2. GET NOTES FOR USER (Admin Only - sees all notes)
  app.get("/api/admin/users/:userId/notes", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    const { userId } = req.params;

    try {
      const notes = await db
        .select()
        .from(adminNotes)
        .where(eq(adminNotes.userId, userId))
        .orderBy(desc(adminNotes.createdAt));

      res.json(notes);
    } catch (error) {
      console.error("Error fetching notes:", error);
      res.status(500).json({ error: "Failed to fetch notes" });
    }
  });

  // 3. DELETE NOTE (Admin Only)
  app.delete("/api/admin/users/:userId/notes/:noteId", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    const { noteId } = req.params;

    try {
      const [deleted] = await db
        .delete(adminNotes)
        .where(eq(adminNotes.id, noteId))
        .returning();

      if (!deleted) {
        return res.status(404).json({ error: "Note not found" });
      }

      console.log(`[ADMIN] Deleted note ${noteId}`);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting note:", error);
      res.status(500).json({ error: "Failed to delete note" });
    }
  });

  // 4. LOG CONCIERGE ACTION (Generic Manual Work Log)
  // Use for any admin action: calls, emails, DMs, etc.
  // This populates the "Audit Trail" so parents see value for their subscription.
  app.post("/api/admin/users/:userId/actions", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    const { userId } = req.params;
    const { actionType, details, targetId, targetType } = req.body;
    // actionType examples: 'call_made', 'email_sent', 'dm_sent', 'coach_saved'
    // details example: { "coach_name": "Coach Smith", "outcome": "Left Voicemail", "duration": 5 }

    try {
      const [action] = await db
        .insert(adminActions)
        .values({
          userId,
          adminId: (req.session as any).adminId,
          actionType: actionType,
          targetType: targetType || "manual_entry",
          targetId: targetId || null,
          details: details || {},
        })
        .returning();

      console.log(`[ADMIN] Logged action "${actionType}" for user ${userId}`);
      res.json(action);
    } catch (error) {
      console.error("Error logging action:", error);
      res.status(500).json({ error: "Failed to log action" });
    }
  });

  // 5. LOG EMAIL SENT ON BEHALF OF USER (Specialized Concierge Action)
  // This logs the action, adds a visible note, AND updates board status
  app.post("/api/admin/users/:userId/email-coach", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    const { userId } = req.params;
    const { coachId, coachEmail, coachName, subject, body } = req.body;

    if (!coachId || !coachEmail) {
      return res.status(400).json({ error: "Coach ID and email are required" });
    }

    try {
      // Get user info for context
      const [user] = await db
        .select({
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
          position: users.position,
        })
        .from(users)
        .where(eq(users.id, userId));

      const userName =
        user?.firstName && user?.lastName
          ? `${user.firstName} ${user.lastName}`
          : user?.email;

      // Log to admin_actions (audit trail)
      await db.insert(adminActions).values({
        userId,
        adminId: (req.session as any).adminId,
        actionType: "email_sent",
        targetType: "coach",
        targetId: coachId,
        details: {
          coachName,
          coachEmail,
          subject,
          bodyPreview: body?.substring(0, 200),
          sentAt: new Date().toISOString(),
          sentOnBehalfOf: userName,
        },
      });

      // Add a note visible to user (they see "Email sent to Coach X")
      await db.insert(adminNotes).values({
        userId,
        adminId: (req.session as any).adminId,
        note: `Email sent to ${coachName} (${coachEmail}) - Subject: "${subject}"`,
        noteType: "email_log",
        isVisibleToUser: true,
        relatedCoachId: coachId,
      });

      // Update coach status on user's board to "Contacted"
      await db
        .update(savedCoaches)
        .set({
          status: "Contacted",
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(savedCoaches.userId, userId),
            eq(savedCoaches.coachId, coachId),
          ),
        );

      console.log(`[ADMIN] Logged email to ${coachName} for user ${userId}`);
      res.json({
        success: true,
        message: `Email logged for ${coachName}`,
        boardStatusUpdated: true,
      });
    } catch (error) {
      console.error("Error logging email:", error);
      res.status(500).json({ error: "Failed to log email" });
    }
  });

  // 6. LOG CALL MADE ON BEHALF OF USER (Specialized Concierge Action)
  app.post("/api/admin/users/:userId/log-call", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    const { userId } = req.params;
    const { coachId, coachName, coachPhone, duration, notes, outcome } =
      req.body;
    // outcome: 'completed', 'no_answer', 'left_voicemail', 'callback_scheduled'

    if (!coachId) {
      return res.status(400).json({ error: "Coach ID is required" });
    }

    try {
      // Get user info
      const [user] = await db
        .select({
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
        })
        .from(users)
        .where(eq(users.id, userId));

      const userName =
        user?.firstName && user?.lastName
          ? `${user.firstName} ${user.lastName}`
          : user?.email;

      // Log to admin_actions (audit trail)
      await db.insert(adminActions).values({
        userId,
        adminId: (req.session as any).adminId,
        actionType: "call_made",
        targetType: "coach",
        targetId: coachId,
        details: {
          coachName,
          coachPhone,
          duration,
          outcome: outcome || "completed",
          notes,
          calledAt: new Date().toISOString(),
          calledOnBehalfOf: userName,
        },
      });

      // Add a note visible to user
      const noteText = duration
        ? `Called ${coachName} (${duration} min) - ${outcome || "Completed"}${notes ? ": " + notes : ""}`
        : `Called ${coachName} - ${outcome || "Completed"}${notes ? ": " + notes : ""}`;

      await db.insert(adminNotes).values({
        userId,
        adminId: (req.session as any).adminId,
        note: noteText,
        noteType: "call_log",
        isVisibleToUser: true,
        relatedCoachId: coachId,
      });

      // Update board status if call was successful (not just voicemail)
      if (outcome !== "no_answer" && outcome !== "left_voicemail") {
        await db
          .update(savedCoaches)
          .set({
            status: "Contacted",
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(savedCoaches.userId, userId),
              eq(savedCoaches.coachId, coachId),
            ),
          );
      }

      console.log(`[ADMIN] Logged call to ${coachName} for user ${userId}`);
      res.json({ success: true, message: `Call logged for ${coachName}` });
    } catch (error) {
      console.error("Error logging call:", error);
      res.status(500).json({ error: "Failed to log call" });
    }
  });

  // 7. GET SHARED NOTES (Player View)
  // Players see ONLY notes marked as isVisibleToUser: true
  // Integrates with "My Feedback" or "Coach Updates" dashboard section
  app.get("/api/user/notes", async (req, res) => {
    if (!(req.session as any)?.userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    try {
      const sharedNotes = await db
        .select({
          id: adminNotes.id,
          note: adminNotes.note,
          noteType: adminNotes.noteType,
          relatedCoachId: adminNotes.relatedCoachId,
          createdAt: adminNotes.createdAt,
        })
        .from(adminNotes)
        .where(
          and(
            eq(adminNotes.userId, (req.session as any).userId),
            eq(adminNotes.isVisibleToUser, true),
          ),
        )
        .orderBy(desc(adminNotes.createdAt));

      res.json(sharedNotes);
    } catch (error) {
      console.error("Error fetching user notes:", error);
      res.status(500).json({ error: "Failed to fetch notes" });
    }
  });

  // 8. GET ACTION HISTORY FOR USER (Admin Only)
  app.get("/api/admin/users/:userId/actions", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    const { userId } = req.params;

    try {
      const actions = await db
        .select()
        .from(adminActions)
        .where(eq(adminActions.userId, userId))
        .orderBy(desc(adminActions.createdAt));

      res.json(actions);
    } catch (error) {
      console.error("Error fetching actions:", error);
      res.status(500).json({ error: "Failed to fetch actions" });
    }
  });

  // 9. GET ALL RECENT ADMIN ACTIONS (Admin Dashboard Overview)
  app.get("/api/admin/actions/recent", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    const { limit = 50 } = req.query;

    try {
      const actions = await db
        .select({
          id: adminActions.id,
          userId: adminActions.userId,
          actionType: adminActions.actionType,
          targetType: adminActions.targetType,
          details: adminActions.details,
          createdAt: adminActions.createdAt,
        })
        .from(adminActions)
        .orderBy(desc(adminActions.createdAt))
        .limit(Number(limit));

      res.json(actions);
    } catch (error) {
      console.error("Error fetching recent actions:", error);
      res.status(500).json({ error: "Failed to fetch actions" });
    }
  });

  // ============================================
  // INTERNAL ANALYTICS API
  // ============================================

  // Rate limit for analytics endpoint - 30 requests per minute per IP
  const analyticsRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    message: { error: "Too many requests" },
    standardHeaders: true,
    legacyHeaders: false,
  });

  // Log page view - public endpoint with rate limiting
  app.post("/api/analytics/pageview", analyticsRateLimiter, async (req, res) => {
    try {
      const { path, visitorId, referrer } = req.body;
      
      // Validate required fields
      if (!path || !visitorId) {
        return res.status(400).json({ error: "path and visitorId required" });
      }

      // Validate visitorId format (UUID format)
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(visitorId)) {
        return res.status(400).json({ error: "Invalid visitorId format" });
      }

      // Validate path length
      if (path.length > 500) {
        return res.status(400).json({ error: "Path too long" });
      }

      const userId = (req.session as any)?.userId || null;
      const userAgent = req.headers["user-agent"] || null;
      const country = req.headers["cf-ipcountry"] as string || null;

      await db.insert(pageViews).values({
        path: path.substring(0, 500),
        visitorId,
        userId,
        userAgent: userAgent?.substring(0, 500) || null,
        referrer: referrer?.substring(0, 1000) || null,
        country,
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error logging pageview:", error);
      res.status(500).json({ error: "Failed to log pageview" });
    }
  });

  // Get analytics data - admin only
  app.get("/api/admin/analytics", async (req, res) => {
    if (!(req.session as any)?.isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }

    try {
      const { days = 7 } = req.query;
      const daysAgo = new Date();
      daysAgo.setDate(daysAgo.getDate() - Number(days));

      // Get total page views
      const totalViews = await db
        .select({ count: sql<number>`count(*)` })
        .from(pageViews)
        .where(gte(pageViews.createdAt, daysAgo));

      // Get unique visitors
      const uniqueVisitors = await db
        .select({ count: sql<number>`count(distinct ${pageViews.visitorId})` })
        .from(pageViews)
        .where(gte(pageViews.createdAt, daysAgo));

      // Get logged in users
      const loggedInUsers = await db
        .select({ count: sql<number>`count(distinct ${pageViews.userId})` })
        .from(pageViews)
        .where(and(gte(pageViews.createdAt, daysAgo), isNotNull(pageViews.userId)));

      // Top pages
      const topPages = await db
        .select({
          path: pageViews.path,
          views: sql<number>`count(*)`,
          uniqueVisitors: sql<number>`count(distinct ${pageViews.visitorId})`,
        })
        .from(pageViews)
        .where(gte(pageViews.createdAt, daysAgo))
        .groupBy(pageViews.path)
        .orderBy(desc(sql`count(*)`))
        .limit(10);

      // Views by day
      const viewsByDay = await db
        .select({
          date: sql<string>`date(${pageViews.createdAt})`,
          views: sql<number>`count(*)`,
          uniqueVisitors: sql<number>`count(distinct ${pageViews.visitorId})`,
        })
        .from(pageViews)
        .where(gte(pageViews.createdAt, daysAgo))
        .groupBy(sql`date(${pageViews.createdAt})`)
        .orderBy(sql`date(${pageViews.createdAt})`);

      // Top referrers
      const topReferrers = await db
        .select({
          referrer: pageViews.referrer,
          count: sql<number>`count(*)`,
        })
        .from(pageViews)
        .where(and(gte(pageViews.createdAt, daysAgo), isNotNull(pageViews.referrer)))
        .groupBy(pageViews.referrer)
        .orderBy(desc(sql`count(*)`))
        .limit(10);

      res.json({
        totalViews: totalViews[0]?.count || 0,
        uniqueVisitors: uniqueVisitors[0]?.count || 0,
        loggedInUsers: loggedInUsers[0]?.count || 0,
        topPages,
        viewsByDay,
        topReferrers,
      });
    } catch (error) {
      console.error("Error fetching analytics:", error);
      res.status(500).json({ error: "Failed to fetch analytics" });
    }
  });

  return httpServer;
}
