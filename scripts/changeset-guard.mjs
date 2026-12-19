// Refuses a CloudFormation change set that would replace or delete a resource.
//   node scripts/changeset-guard.mjs <describe-change-set.json>
// Prints every change; exits 0 when all are in-place updates or additions, 3 when anything would be
// replaced (Replacement True or Conditional) or removed, 2 on bad input. The deploy scripts run it before
// executing any web-stack change set, so the EC2 instance is never replaced without the owner saying so.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** @returns {{ lines: string[], blocked: string[] }} */
export function reviewChangeSet(changeSet) {
  const lines = [];
  const blocked = [];
  for (const c of changeSet?.Changes ?? []) {
    const r = c.ResourceChange ?? {};
    const what = `${r.LogicalResourceId} (${r.ResourceType})`;
    const replacement = r.Replacement ?? 'n/a';
    lines.push(`${r.Action} ${what} replacement=${replacement}`);
    if (r.Action === 'Remove') blocked.push(`${what} would be DELETED`);
    else if (replacement === 'True') blocked.push(`${what} would be REPLACED`);
    else if (replacement === 'Conditional') blocked.push(`${what} MIGHT be replaced (Conditional)`);
  }
  return { lines, blocked };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let cs;
  try {
    cs = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  } catch (e) {
    console.error(`changeset-guard: can't read ${process.argv[2]}: ${e.message}`);
    process.exit(2);
  }
  const { lines, blocked } = reviewChangeSet(cs);
  console.log(lines.length ? lines.map((l) => '  ' + l).join('\n') : '  (no changes)');
  if (blocked.length) {
    console.error('\nRefusing this stack update:\n' + blocked.map((b) => '  - ' + b).join('\n'));
    console.error('Nothing was changed. Ask the owner first; to go ahead anyway, re-run with ALLOW_REPLACEMENT=1.');
    process.exit(3);
  }
}
