#!/usr/bin/env node
import { kurage } from 'kurage';

const $ = kurage.spellbook;

await (async () => {
  const versions = {};
  for (const command of ['node', 'bun', 'pnpm']) {
    versions[command] = (await kurage.$out([command, '--version'])) || null;
  }
  $.write('tool-versions.json', JSON.stringify(versions, null, 2));
})();
