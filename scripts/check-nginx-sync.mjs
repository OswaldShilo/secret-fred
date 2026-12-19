// deploy/nginx.conf is the real config; infra/web.yaml carries a copy in UserData for the first boot.
//   node scripts/check-nginx-sync.mjs           exit 1 if the copy differs
//   node scripts/check-nginx-sync.mjs --write   copy deploy/nginx.conf into infra/web.yaml
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const confPath = root + 'deploy/nginx.conf';
const yamlPath = root + 'infra/web.yaml';
const conf = readFileSync(confPath, 'utf8').replace(/\r\n/g, '\n').trimEnd();
const yaml = readFileSync(yamlPath, 'utf8').replace(/\r\n/g, '\n');

const START = "cat > /etc/nginx/nginx.conf <<'NGINX'\n";
const s = yaml.indexOf(START);
if (s < 0) throw new Error('web.yaml: nginx heredoc not found');
const bodyStart = s + START.length;
const lineStart = yaml.lastIndexOf('\n', s) + 1;
const indent = yaml.slice(lineStart, s); // the heredoc's indentation inside the YAML block scalar
const endMarker = '\n' + indent + 'NGINX\n';
const e = yaml.indexOf(endMarker, bodyStart);
if (e < 0) throw new Error('web.yaml: end of nginx heredoc not found');

const embedded = yaml
  .slice(bodyStart, e)
  .split('\n')
  .map((l) => (l.startsWith(indent) ? l.slice(indent.length) : l.trim()))
  .join('\n')
  .trimEnd();

if (process.argv.includes('--write')) {
  const body = conf
    .split('\n')
    .map((l) => (l ? indent + l : ''))
    .join('\n');
  writeFileSync(yamlPath, yaml.slice(0, bodyStart) + body + yaml.slice(e));
  console.log('infra/web.yaml: nginx config updated from deploy/nginx.conf');
} else if (embedded !== conf) {
  console.error(
    'infra/web.yaml UserData nginx config differs from deploy/nginx.conf. Run: node scripts/check-nginx-sync.mjs --write',
  );
  process.exit(1);
} else console.log('nginx config in sync');
