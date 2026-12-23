// Baut das Docker-Image und legt es mit der Version aus package.json und als "latest" in die lokale Registry.
//   npm run release
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const REGISTRY = 'registry.intern.doerr.io';
const { name, version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const image = `${REGISTRY}/${name}`;

const run = (cmd) => {
  console.log(`> ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
};

run(`docker build -t ${image}:${version} -t ${image}:latest .`);
run(`docker push ${image}:${version}`);
run(`docker push ${image}:latest`);
console.log(`\nHochgeladen: ${image}:${version}`);
