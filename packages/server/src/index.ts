import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { validateEnv } from './config/envSchema.js';
import { db } from './db/index.js';
import { app } from './app.js';

let env;
try {
  env = validateEnv();
} catch (err) {
  console.error((err as Error).message);
  process.exit(1);
}

// Run migrations at startup
const __dirname = path.dirname(fileURLToPath(import.meta.url));
migrate(db, { migrationsFolder: path.join(__dirname, 'db/migrations') });
console.log('Migrations complete.');

app.listen(env.PORT, () => {
  console.log(`Server running on http://localhost:${env.PORT}`);
});
