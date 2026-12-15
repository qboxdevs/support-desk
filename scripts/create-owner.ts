import { createDb } from "../src/lib/db";
import { migrateToLatest } from "../src/lib/db/migrate";
import { createFirstOwner } from "../src/lib/services/agents";

// Non-interactive alternative to the /setup page, for scripted installs:
//   OWNER_NAME="Jane" OWNER_EMAIL=jane@example.com OWNER_PASSWORD=... npm run create-owner
const { OWNER_NAME, OWNER_EMAIL, OWNER_PASSWORD } = process.env;
if (!OWNER_NAME || !OWNER_EMAIL || !OWNER_PASSWORD) {
  console.error("Set OWNER_NAME, OWNER_EMAIL and OWNER_PASSWORD.");
  process.exit(1);
}

const db = createDb();
migrateToLatest(db)
  .then(() => createFirstOwner(db, { name: OWNER_NAME, email: OWNER_EMAIL, password: OWNER_PASSWORD }))
  .then((id) => console.log(`Created account owner #${id} (${OWNER_EMAIL}).`))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.destroy());
