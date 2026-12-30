import fs from 'fs';
import path from 'path';
import { pool } from '../config/db';

function resolveMigrationsDir(): string {
  const candidates = [
    process.env.MIGRATIONS_DIR,
    path.resolve(process.cwd(), 'database/migrations'),
    path.resolve(process.cwd(), '../database/migrations'),
    path.resolve(__dirname, '../../../database/migrations'),
  ].filter(Boolean) as string[];

  for (const dir of candidates) {
    if (fs.existsSync(dir)) {
      return dir;
    }
  }
  throw new Error(`Could not locate database/migrations directory. Checked: ${candidates.join(', ')}`);
}

export async function runMigrations(): Promise<void> {
  const migrationsDir = resolveMigrationsDir();
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  console.log(`[Migrate] Found ${files.length} migration file(s) in ${migrationsDir}`);

  for (const file of files) {
    const filePath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(filePath, 'utf-8');
    console.log(`[Migrate] Applying ${file}...`);
    await pool.query(sql);
    console.log(`[Migrate] Applied ${file}`);
  }
}

if (require.main === module) {
  runMigrations()
    .then(async () => {
      console.log('[Migrate] All migrations completed successfully.');
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[Migrate] Migration failed:', err);
      await pool.end();
      process.exit(1);
    });
}

