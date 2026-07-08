import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL!);
async function main() {
  await sql`DROP TABLE IF EXISTS containers CASCADE;`;
  console.log("Dropped containers table");
}
main();
