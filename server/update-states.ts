// @ts-nocheck
// @ts-nocheck
// @ts-nocheck
import { drizzle } from "drizzle-orm/node-postgres";
import { coaches } from "../shared/schema";
import { eq } from "drizzle-orm";
import pg from "pg";

const { Pool } = pg;

// Comprehensive school-to-state mapping for college football
const SCHOOL_TO_STATE: Record<string, string> = {
  // FBS Schools - Alabama
  Alabama: "Alabama",
  UAB: "Alabama",
  Troy: "Alabama",
  "South Alabama": "Alabama",
  Auburn: "Alabama",
  // Arizona
  Arizona: "Arizona",
  "Arizona State": "Arizona",
  // Arkansas
  Arkansas: "Arkansas",
  "Arkansas State": "Arkansas",
  // California
  California: "California",
  UCLA: "California",
  USC: "California",
  Stanford: "California",
  "San Diego State": "California",
  "San Jose State": "California",
  "Fresno State": "California",
  // Colorado
  Colorado: "Colorado",
  "Colorado State": "Colorado",
  "Air Force": "Colorado",
  // Connecticut
  UConn: "Connecticut",
  // Florida
  Miami: "Florida",
  Florida: "Florida",
  "Florida State": "Florida",
  UCF: "Florida",
  USF: "Florida",
  "Florida Atlantic": "Florida",
  "Florida International": "Florida",
  // Georgia
  Georgia: "Georgia",
  "Georgia Tech": "Georgia",
  "Georgia State": "Georgia",
  "Georgia Southern": "Georgia",
  // Hawaii
  Hawaii: "Hawaii",
  // Idaho
  "Boise State": "Idaho",
  Idaho: "Idaho",
  // Illinois
  Illinois: "Illinois",
  Northwestern: "Illinois",
  "Northern Illinois": "Illinois",
  // Indiana
  Indiana: "Indiana",
  Purdue: "Indiana",
  "Notre Dame": "Indiana",
  "Ball State": "Indiana",
  // Iowa
  Iowa: "Iowa",
  "Iowa State": "Iowa",
  // Kansas
  Kansas: "Kansas",
  "Kansas State": "Kansas",
  // Kentucky
  Kentucky: "Kentucky",
  Louisville: "Kentucky",
  "Western Kentucky": "Kentucky",
  // Louisiana
  LSU: "Louisiana",
  Tulane: "Louisiana",
  "Louisiana Tech": "Louisiana",
  "UL Monroe": "Louisiana",
  "UL Lafayette": "Louisiana",
  "Louisiana-Lafayette": "Louisiana",
  // Maryland
  Maryland: "Maryland",
  Navy: "Maryland",
  // Massachusetts
  "Boston College": "Massachusetts",
  UMass: "Massachusetts",
  // Michigan
  "Central Michigan": "Michigan",
  "Eastern Michigan": "Michigan",
  Michigan: "Michigan",
  "Michigan State": "Michigan",
  "Western Michigan": "Michigan",
  // Minnesota
  Minnesota: "Minnesota",
  // Mississippi
  "Ole Miss": "Mississippi",
  "Mississippi State": "Mississippi",
  "Southern Miss": "Mississippi",
  // Missouri
  Missouri: "Missouri",
  // Montana
  Montana: "Montana",
  "Montana State": "Montana",
  // Nebraska
  Nebraska: "Nebraska",
  // Nevada
  UNLV: "Nevada",
  Nevada: "Nevada",
  // New Jersey
  Rutgers: "New Jersey",
  // New Mexico
  "New Mexico": "New Mexico",
  "New Mexico State": "New Mexico",
  UTEP: "Texas",
  // New York
  Buffalo: "New York",
  Syracuse: "New York",
  Army: "New York",
  // North Carolina
  Duke: "North Carolina",
  UNC: "North Carolina",
  "NC State": "North Carolina",
  "Wake Forest": "North Carolina",
  "App State": "North Carolina",
  Charlotte: "North Carolina",
  "East Carolina": "North Carolina",
  "Appalachian State": "North Carolina",
  // North Dakota
  "North Dakota State": "North Dakota",
  "North Dakota": "North Dakota",
  // Ohio
  Akron: "Ohio",
  "Bowling Green": "Ohio",
  Cincinnati: "Ohio",
  "Kent State": "Ohio",
  "Miami (OH)": "Ohio",
  Ohio: "Ohio",
  "Ohio State": "Ohio",
  Toledo: "Ohio",
  // Oklahoma
  Oklahoma: "Oklahoma",
  "Oklahoma State": "Oklahoma",
  Tulsa: "Oklahoma",
  // Oregon
  Oregon: "Oregon",
  "Oregon State": "Oregon",
  // Pennsylvania
  "Penn State": "Pennsylvania",
  Pittsburgh: "Pennsylvania",
  Temple: "Pennsylvania",
  // South Carolina
  Clemson: "South Carolina",
  "South Carolina": "South Carolina",
  // South Dakota
  "South Dakota State": "South Dakota",
  "South Dakota": "South Dakota",
  // Tennessee
  Memphis: "Tennessee",
  "Middle Tennessee": "Tennessee",
  Tennessee: "Tennessee",
  Vanderbilt: "Tennessee",
  // Texas
  Baylor: "Texas",
  Houston: "Texas",
  "North Texas": "Texas",
  Rice: "Texas",
  SMU: "Texas",
  TCU: "Texas",
  Texas: "Texas",
  "Texas A&M": "Texas",
  "Texas State": "Texas",
  "Texas Tech": "Texas",
  UTSA: "Texas",
  // Utah
  BYU: "Utah",
  Utah: "Utah",
  "Utah State": "Utah",
  // Virginia
  Virginia: "Virginia",
  "Virginia Tech": "Virginia",
  "James Madison": "Virginia",
  "Old Dominion": "Virginia",
  // Washington
  Washington: "Washington",
  "Washington State": "Washington",
  // West Virginia
  Marshall: "West Virginia",
  "West Virginia": "West Virginia",
  // Wisconsin
  Wisconsin: "Wisconsin",
  // 106

  Wyoming: "Wyoming",

  // FCS Schools
  Albany: "New York",
  "Abilene Christian": "Texas",
  "Austin Peay": "Tennessee",
  Bryant: "Rhode Island",
  Bucknell: "Pennsylvania",
  Butler: "Indiana",
  Campbell: "North Carolina",
  "Central Connecticut": "Connecticut",
  "Charleston Southern": "South Carolina",
  Chattanooga: "Tennessee",
  "The Citadel": "South Carolina",
  Colgate: "New York",
  Columbia: "New York",
  Cornell: "New York",
  Dartmouth: "New Hampshire",
  Davidson: "North Carolina",
  Dayton: "Ohio",
  Delaware: "Delaware",
  Drake: "Iowa",
  Duquesne: "Pennsylvania",
  Elon: "North Carolina",
  Fordham: "New York",
  Furman: "South Carolina",
  Georgetown: "District of Columbia",
  "Grambling State": "Louisiana",
  Hampton: "Virginia",
  Harvard: "Massachusetts",
  "Holy Cross": "Massachusetts",
  Howard: "District of Columbia",
  "Idaho State": "Idaho",
  "Illinois State": "Illinois",
  "Indiana State": "Indiana",
  "Jackson State": "Mississippi",
  "Jacksonville State": "Alabama",
  Lafayette: "Pennsylvania",
  Lehigh: "Pennsylvania",
  Liberty: "Virginia",
  Maine: "Maine",
  Marist: "New York",
  McNeese: "Louisiana",
  Mercer: "Georgia",
  "Missouri State": "Missouri",
  Monmouth: "New Jersey",
  "Morgan State": "Maryland",
  "Murray State": "Kentucky",
  "New Hampshire": "New Hampshire",
  Nicholls: "Louisiana",
  "Norfolk State": "Virginia",
  "North Alabama": "Alabama",
  "North Carolina A&T": "North Carolina",
  "North Carolina Central": "North Carolina",
  "Northern Arizona": "Arizona",
  "Northern Colorado": "Colorado",
  "Northern Iowa": "Iowa",
  Pennsylvania: "Pennsylvania",
  "Portland State": "Oregon",
  "Prairie View A&M": "Texas",
  Presbyterian: "South Carolina",
  Princeton: "New Jersey",
  "Rhode Island": "Rhode Island",
  Richmond: "Virginia",
  "Robert Morris": "Pennsylvania",
  "Sacramento State": "California",
  "Sam Houston": "Texas",
  Samford: "Alabama",
  "San Diego": "California",
  "South Carolina State": "South Carolina",
  "Southeast Missouri State": "Missouri",
  "Southeastern Louisiana": "Louisiana",
  Southern: "Louisiana",
  "Southern Illinois": "Illinois",
  "Southern Utah": "Utah",
  "St. Francis": "Pennsylvania",
  "Stephen F. Austin": "Texas",
  Stetson: "Florida",
  "Stony Brook": "New York",
  "Tennessee State": "Tennessee",
  "Tennessee Tech": "Tennessee",
  "Texas Southern": "Texas",
  Towson: "Maryland",
  "UC Davis": "California",
  Valparaiso: "Indiana",
  Villanova: "Pennsylvania",
  VMI: "Virginia",
  Wagner: "New York",
  "Weber State": "Utah",
  "William & Mary": "Virginia",
  Wofford: "South Carolina",
  Yale: "Connecticut",
  "Youngstown State": "Ohio",

  // Division II Schools
  "Grand Valley State": "Michigan",
  "Ferris State": "Michigan",
  "Saginaw Valley State": "Michigan",
  Ashland: "Ohio",
  Findlay: "Ohio",
  Tiffin: "Ohio",
  Indianapolis: "Indiana",
  "Pittsburg State": "Kansas",
  "Northwest Missouri State": "Missouri",
  "Central Oklahoma": "Oklahoma",
  Harding: "Arkansas",
  "Henderson State": "Arkansas",
  "West Florida": "Florida",
  "Valdosta State": "Georgia",
  "West Georgia": "Georgia",
  "Lenoir-Rhyne": "North Carolina",
  Wingate: "North Carolina",
  "Mars Hill": "North Carolina",
  Shepherd: "West Virginia",
  "West Chester": "Pennsylvania",
  "Slippery Rock": "Pennsylvania",
};

async function updateCoachStates() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool);

  console.log("Starting state updates for coaches...");

  let updated = 0;
  let notFound = 0;
  const missingSchools: Set<string> = new Set();

  try {
    const allCoaches = await db.select().from(coaches);
    console.log(`Found ${allCoaches.length} coaches to update`);

    for (const coach of allCoaches) {
      const state = SCHOOL_TO_STATE[coach.schoolName];

      if (state) {
        await db.update(coaches).set({ state }).where(eq(coaches.id, coach.id));
        updated++;

        if (updated % 100 === 0) {
          console.log(`Updated ${updated} coaches...`);
        }
      } else {
        notFound++;
        missingSchools.add(coach.schoolName);
      }
    }

    console.log(`\n✅ Update complete!`);
    console.log(`   Updated: ${updated} coaches`);
    console.log(`   Not found: ${notFound} schools`);

    if (missingSchools.size > 0) {
      console.log(`\n⚠️  Schools not in mapping:`);
      Array.from(missingSchools)
        .sort()
        .forEach((school) => console.log(`   - ${school}`));
    }
  } catch (error) {
    console.error("Error updating states:", error);
  } finally {
    await pool.end();
  }
}

updateCoachStates();
