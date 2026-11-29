import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const output = 'dist';
mkdirSync(output, { recursive: true });
cpSync('assets', output + '/assets', { recursive: true });

// Only combine adjacent, unconditional links. Inline styles retain their position.
const link = /<link rel="stylesheet" href="\/?([\w-]+\.css)(?:\?[^"]*)?">/g;
const group = new RegExp(link.source + '(?:\\s*' + link.source + ')+', 'g');

function bundle(styles) {
  const css = Array.from(styles.matchAll(link), ([, path]) => readFileSync(path, 'utf8')).join('\n');
  const hash = createHash('sha256').update(css).digest('hex').slice(0, 20);
  const name = 'wayne-bundle-' + hash + '.css';
  // Keep bundles at the document root so relative CSS asset URLs resolve as before.
  writeFileSync(output + '/' + name, css);
  return '<link rel="stylesheet" href="/' + name + '">';
}

for (const entry of readdirSync('.', { withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const name = entry.name;
  if (name.endsWith('.html')) {
    const html = readFileSync(name, 'utf8').replace(group, bundle);
    writeFileSync(output + '/' + name, html);
  } else if (/\.(?:js|css|webmanifest)$/.test(name)) {
    cpSync(name, output + '/' + name);
  }
}
