import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

// Resolve Windows directory junctions/symlinks so Vite/Astro dev sees canonical paths
const realCwd = fs.realpathSync.native(process.cwd());
const astroBin = path.join(realCwd, 'node_modules', 'astro', 'astro.js');
const child = spawn(process.execPath, [astroBin, 'dev', ...process.argv.slice(2)], {
  cwd: realCwd,
  stdio: 'inherit',
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
