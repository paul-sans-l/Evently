import path from 'node:path';
import { openDatabase } from './db.js';
import { ensurePosterAssets } from './artwork.js';
import { seedDatabaseIfEmpty } from './seed.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 3001;
const rootDir = process.cwd();
const uploadsDir = path.join(rootDir, 'uploads');
const distDir = path.join(rootDir, 'dist');

ensurePosterAssets(uploadsDir);
const db = openDatabase(path.join(rootDir, 'data', 'evently.db'));
seedDatabaseIfEmpty(db);

const app = createApp({ db, uploadsDir, distDir });

app.listen(PORT, () => {
  console.log(`Evently server running at http://localhost:${PORT}`);
});
