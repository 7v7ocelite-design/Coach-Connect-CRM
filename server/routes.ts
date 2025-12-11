import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertCoachSchema, insertCoachingChangeSchema, insertRosterOpportunitySchema } from "@shared/schema";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // ===== COACH ROUTES =====
  
  // Get all coaches with optional filters
  app.get("/api/coaches", async (req, res) => {
    try {
      const { division, search } = req.query;
      const coaches = await storage.getCoaches({
        division: division as string,
        search: search as string,
      });
      res.json(coaches);
    } catch (error) {
      console.error("Error fetching coaches:", error);
      res.status(500).json({ error: "Failed to fetch coaches" });
    }
  });

  // Get single coach
  app.get("/api/coaches/:id", async (req, res) => {
    try {
      const coach = await storage.getCoach(req.params.id);
      if (!coach) {
        return res.status(404).json({ error: "Coach not found" });
      }
      res.json(coach);
    } catch (error) {
      console.error("Error fetching coach:", error);
      res.status(500).json({ error: "Failed to fetch coach" });
    }
  });

  // Create new coach
  app.post("/api/coaches", async (req, res) => {
    try {
      const validatedData = insertCoachSchema.parse(req.body);
      const coach = await storage.createCoach(validatedData);
      res.status(201).json(coach);
    } catch (error) {
      console.error("Error creating coach:", error);
      res.status(400).json({ error: "Invalid coach data" });
    }
  });

  // Update coach
  app.patch("/api/coaches/:id", async (req, res) => {
    try {
      const coach = await storage.updateCoach(req.params.id, req.body);
      if (!coach) {
        return res.status(404).json({ error: "Coach not found" });
      }
      res.json(coach);
    } catch (error) {
      console.error("Error updating coach:", error);
      res.status(500).json({ error: "Failed to update coach" });
    }
  });

  // Delete coach
  app.delete("/api/coaches/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteCoach(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Coach not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting coach:", error);
      res.status(500).json({ error: "Failed to delete coach" });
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
        highPriority: allCoaches.filter(c => c.priority === "High").length,
        withEmail: allCoaches.filter(c => c.email).length,
        withPhone: allCoaches.filter(c => c.phone).length,
      };
      res.json(stats);
    } catch (error) {
      console.error("Error calculating stats:", error);
      res.status(500).json({ error: "Failed to calculate stats" });
    }
  });

  return httpServer;
}
