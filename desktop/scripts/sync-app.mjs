// Copies the real Agora web app (the parent folder) into desktop/app so it ships inside the installer.
import { cpSync, rmSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const out = join(here, '..', 'app');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
// Everything the web app serves, minus repo tooling, docs and this desktop folder.
const skip = new Set(['.git', '.github', '.nojekyll', 'desktop', 'tests', 'scripts', 'training', 'workers', 'node_modules',
  'README.md', 'CHANGELOG.md', 'DECISIONS.md', 'KNOWN_ISSUES.md', 'CNAME']);
for (const item of readdirSync(root)) {
  if (!skip.has(item)) cpSync(join(root, item), join(out, item), { recursive: true });
}
console.log('Agora app files copied to', out);
