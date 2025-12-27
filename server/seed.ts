// @ts-nocheck
// @ts-nocheck
// @ts-nocheck
import { storage } from "./storage";
import { type InsertCoach } from "@shared/schema";

const seedCoaches: InsertCoach[] = [
  {
    name: "Lincoln Riley",
    school: "USC",
    division: "FBS",
    conference: "Big Ten",
    position: "Head Coach",
    email: "l.riley@usc.edu",
    phone: "213-555-0101",
    twitter: "@LincolnRiley",
    isPremium: true,
    priority: "High",
    followUps: 2,
  },
  {
    name: "Ryan Day",
    school: "Ohio State",
    division: "FBS",
    conference: "Big Ten",
    position: "Head Coach",
    email: "day.football@osu.edu",
    phone: "614-555-0102",
    twitter: "@ryandaytime",
    isPremium: true,
    priority: "High",
    followUps: 3,
  },
  {
    name: "Brian Kelly",
    school: "LSU",
    division: "FBS",
    conference: "SEC",
    position: "Head Coach",
    email: null,
    phone: null,
    twitter: "@CoachBrianKelly",
    isPremium: false,
    priority: "Medium",
    followUps: 1,
  },
  {
    name: "Marcus Freeman",
    school: "Notre Dame",
    division: "FBS",
    conference: "Independent",
    position: "Head Coach",
    email: "mfreeman@nd.edu",
    phone: "574-555-0103",
    twitter: "@Marcus_Freeman1",
    isPremium: true,
    priority: "High",
    followUps: 4,
  },
  {
    name: "Deion Sanders",
    school: "Colorado",
    division: "FBS",
    conference: "Big 12",
    position: "Head Coach",
    email: "coachprime@colorado.edu",
    phone: "303-555-0104",
    twitter: "@DeionSanders",
    isPremium: true,
    priority: "High",
    followUps: 5,
  },
  {
    name: "Steve Sarkisian",
    school: "Texas",
    division: "FBS",
    conference: "SEC",
    position: "Head Coach",
    email: "sark@utexas.edu",
    phone: "512-555-0105",
    twitter: "@CoachSark",
    isPremium: true,
    priority: "High",
    followUps: 2,
  },
  {
    name: "Kenny Dillingham",
    school: "Arizona State",
    division: "FBS",
    conference: "Big 12",
    position: "Head Coach",
    email: "kenny.dillingham@asu.edu",
    phone: "480-555-0109",
    twitter: "@KennyDillingham",
    isPremium: true,
    priority: "High",
    followUps: 3,
  },
  {
    name: "Mike Elko",
    school: "Texas A&M",
    division: "FBS",
    conference: "SEC",
    position: "Head Coach",
    email: "melko@athletics.tamu.edu",
    phone: "979-555-0111",
    twitter: "@CoachMikeElko",
    isPremium: true,
    priority: "High",
    followUps: 4,
  },
  {
    name: "Manny Diaz",
    school: "Duke",
    division: "FBS",
    conference: "ACC",
    position: "Head Coach",
    email: "manny.diaz@duke.edu",
    phone: "919-555-0112",
    twitter: "@Coach_MannyDiaz",
    isPremium: true,
    priority: "High",
    followUps: 2,
  },
  {
    name: "Fran Brown",
    school: "Syracuse",
    division: "FBS",
    conference: "ACC",
    position: "Head Coach",
    email: "fbrown@syr.edu",
    phone: "315-555-0113",
    twitter: "@FranBrownCuse",
    isPremium: true,
    priority: "High",
    followUps: 3,
  },
  {
    name: "Todd Bradford",
    school: "Oklahoma State",
    division: "FBS",
    conference: "Big 12",
    position: "Director of Football Recruiting",
    email: "todd.bradford@okstate.edu",
    phone: "405-714-2049",
    twitter: "@CoachRTBradford",
    isPremium: true,
    priority: "High",
    followUps: 5,
  },
  {
    name: "Gino Gigliotti",
    school: "Syracuse",
    division: "FBS",
    conference: "ACC",
    position: "Recruiting Coordinator",
    email: "ggigliotti11@gmail.com",
    phone: "518-209-8346",
    twitter: "@GINOGIGS",
    isPremium: true,
    priority: "Medium",
    followUps: 2,
  },
];

async function seed() {
  console.log("🌱 Seeding database...");
  
  try {
    for (const coach of seedCoaches) {
      await storage.createCoach(coach);
    }
    
    // Seed coaching changes
    await storage.createCoachingChange({
      school: "Purdue",
      fireDate: new Date("2025-11-28"),
      windowEndDate: new Date("2025-12-28"),
      status: "Active",
      notes: "Head coach fired - 30-day portal window open",
    });
    
    await storage.createCoachingChange({
      school: "North Carolina",
      fireDate: new Date("2025-11-30"),
      windowEndDate: new Date("2025-12-30"),
      status: "Active",
      notes: "Head coach retired - 30-day portal window open",
    });
    
    // Seed roster opportunities
    await storage.createRosterOpportunity({
      school: "LSU",
      position: "Defensive Back",
      count: 3,
      notes: "Losing 3 starters to NFL Draft. Immediate starter needed.",
    });
    
    await storage.createRosterOpportunity({
      school: "Ohio State",
      position: "Offensive Tackle",
      count: 1,
      notes: "Right Tackle graduating. Need veteran presence.",
    });
    
    await storage.createRosterOpportunity({
      school: "Florida State",
      position: "Quarterback",
      count: 1,
      notes: "Starting QB declared for draft. Open competition.",
    });
    
    console.log("✅ Database seeded successfully!");
  } catch (error) {
    console.error("❌ Error seeding database:", error);
    process.exit(1);
  }
  
  process.exit(0);
}

seed();
