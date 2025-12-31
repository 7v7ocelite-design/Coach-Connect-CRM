// @ts-nocheck
// @ts-nocheck
// @ts-nocheck
import ExcelJS from "exceljs";
import { storage } from "./storage";
import { type InsertCoach } from "@shared/schema";
import { readFileSync } from "fs";

async function importCoaches() {
  console.log("📁 Reading Excel file...");
  
  const buffer = readFileSync("attached_assets/New_College_Coaches_Report-2025-12-11-10-18-53_1765484183501.xlsx");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const worksheet = workbook.worksheets[0];
  const rows: any[][] = [];
  worksheet.eachRow({ includeEmpty: true }, (row) => {
    rows.push(row.values as any[]);
  });
  
  console.log(`Found ${rows.length} total rows`);
  
  const results = { added: 0, skipped: 0, errors: 0 };
  
  for (let i = 9; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length < 5) continue;
    
    const name = row[2]?.toString().trim();
    const school = row[5]?.toString().trim();
    const division = row[6]?.toString().trim() || "FBS";
    const phone = row[7]?.toString().trim() || null;
    const position = row[8]?.toString().trim() || "Staff";
    const twitter = row[9]?.toString().trim() || null;
    const email = row[10]?.toString().trim() || null;
    
      if (!name || !school || name.toUpperCase().includes('SUBTOTAL') || name.toUpperCase().includes('TOTAL')) {      results.skipped++;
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
        console.log(`Progress: ${results.added} coaches added...`);
      }
    } catch (err: any) {
      if (err.message?.includes('duplicate') || err.code === '23505') {
        results.skipped++;
      } else {
        results.errors++;
        console.error(`Error on row ${i}: ${err.message}`);
      }
    }
  }
  
  console.log("\n✅ Import complete!");
  console.log(`   Added: ${results.added}`);
  console.log(`   Skipped: ${results.skipped}`);
  console.log(`   Errors: ${results.errors}`);
  
  process.exit(0);
}

importCoaches().catch(err => {
  console.error("Import failed:", err);
  process.exit(1);
});
