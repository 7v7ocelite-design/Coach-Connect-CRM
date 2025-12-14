import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { coaches } from '../shared/schema';
import { sql } from 'drizzle-orm';

async function fetchLogos() {
  const pool = new Pool({ 
    connectionString: process.env.DATABASE_URL 
  });
  const db = drizzle(pool);

  // Get unique schools
  const uniqueSchools = await db.execute(sql`
    SELECT DISTINCT school FROM coaches WHERE school IS NOT NULL AND school != ''
  `);

  console.log(`Found ${uniqueSchools.rows.length} unique schools`);

  let updated = 0;
  let notFound = 0;

  for (const row of uniqueSchools.rows) {
    const schoolName = row.school as string;
    
    try {
      // Query SportsDB API
      const response = await fetch(
        `https://www.thesportsdb.com/api/v1/json/3/searchteams.php?t=${encodeURIComponent(schoolName)}`
      );
      
      const data = await response.json();
      
      if (data.teams && data.teams.length > 0) {
        const logoUrl = data.teams[0].strBadge;
        
        if (logoUrl) {
          // Update all coaches from this school
          await db.execute(sql`
            UPDATE coaches SET logo_url = ${logoUrl} WHERE school = ${schoolName}
          `);
          
          console.log(`✓ Updated ${schoolName}: ${logoUrl}`);
          updated++;
        }
      } else {
        console.log(`✗ No logo found for ${schoolName}`);
        notFound++;
      }
      
      // Small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100));
      
    } catch (error) {
      console.error(`Error fetching logo for ${schoolName}:`, error);
    }
  }

  console.log(`\nResults: ${updated} schools updated, ${notFound} not found`);
  await pool.end();
}

fetchLogos();
