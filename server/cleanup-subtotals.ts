import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { coaches } from "../shared/schema";
import { sql } from "drizzle-orm";

async function cleanupSubtotals() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });
  const db = drizzle(pool);

  // Delete coaches with "TOTAL" in the name
  await db
    .delete(coaches)
    .where(sql`UPPER(name) = 'TOTAL' OR UPPER(name) LIKE '%SUBTOTAL%'`); // Verify
  const remaining = await db.select().from(coaches);
  console.log("Remaining coaches:", remaining.length);

  await pool.end();
}

cleanupSubtotals();
