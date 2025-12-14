import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { coaches } from '../shared/schema';
import { sql } from 'drizzle-orm';

// Common school name mappings to ESPN abbreviations
const schoolMappings: Record<string, string> = {
  'Alabama': 'bama',
  'Ohio State': 'ohio-state',
  'Michigan': 'michigan',
  'Georgia': 'georgia',
  'Texas': 'texas',
  'LSU': 'lsu',
  'Oklahoma': 'oklahoma',
  'Penn State': 'penn-state',
  'USC': 'usc',
  'Florida': 'florida',
  'Notre Dame': 'notre-dame',
  'Clemson': 'clemson',
  'Auburn': 'auburn',
  'Wisconsin': 'wisconsin',
  'Oregon': 'oregon',
  'Miami': 'miami',
  'Nebraska': 'nebraska',
  'Tennessee': 'tennessee',
  'Washington': 'washington',
  'Texas A&M': 'texas-am',
};

async function fetchESPNLogos() {
  const pool = new Pool({ 
    connectionString: process.env.DATABASE_URL 
  });
  const db = drizzle(pool);

  // Get schools without logos
  const schoolsWithoutLogos = await db.execute(sql`
    SELECT DISTINCT school FROM coaches 
    WHERE (logo_url IS NULL OR logo_url = '') 
    AND school IS NOT NULL AND school != ''
  `);

  console.log(`Found ${schoolsWithoutLogos.rows.length} schools without logos`);

  let updated = 0;
  let notFound = 0;

  for (const row of schoolsWithoutLogos.rows) {
    const schoolName = row.school as string;
    const abbrev = schoolMappings[schoolName] || schoolName.toLowerCase().replace(/\s+/g, '-');
    
    try {
      // Try ESPN team API
      const apiUrl = `https://site.api.espn.com/apis/site/v2/sports/football/college-football/teams/${abbrev}`;
      const response = await fetch(apiUrl);
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.team && data.team.logos && data.team.logos.length > 0) {
          const logoUrl = data.team.logos[0].href;
          
          // Update all coaches from this school
          await db.execute(sql`
            UPDATE coaches SET logo_url = ${logoUrl} WHERE school = ${schoolName}
          `);
          
          console.log(`✓ Updated ${schoolName}: ${logoUrl}`);
          updated++;
        } else {
          console.log(`✗ No logo in API for ${schoolName}`);
          notFound++;
        }
      } else {
        console.log(`✗ API error for ${schoolName} (${response.status})`);
        notFound++;
      }
      
      // Small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 150));
      
    } catch (error) {
      console.error(`Error fetching logo for ${schoolName}:`, error);
      notFound++;
    }
  }

  console.log(`\nResults: ${updated} schools updated, ${notFound} not found`);
  await pool.end();
}

fetchESPNLogos();
