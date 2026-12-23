// Baut das Docker-Image und legt es mit der Version aus package.json und als "latest" in die lokale Registry.
//   npm run release
// Die Adresse der Registry kommt aus KASSA_REGISTRY, gesetzt als Umgebungsvariable oder in .env (nicht eingecheckt).
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const envFile = new URL('../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);
const REGISTRY = process.env.KASSA_REGISTRY;
if (!REGISTRY) {
  console.error('KASSA_REGISTRY fehlt: Adresse der Docker-Registry als Umgebungsvariable oder in .env setzen.');
  process.exit(1);
}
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
