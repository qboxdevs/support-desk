import { createDb } from "../src/lib/db";
import { migrateToLatest } from "../src/lib/db/migrate";

const db = createDb();
migrateToLatest(db)
  .then((applied) => {
    console.log(applied.length ? `Applied migrations: ${applied.join(", ")}` : "Database is up to date.");
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.destroy());
