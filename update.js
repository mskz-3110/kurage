#!/usr/bin/env node
import { kurage } from 'kurage';

const $ = kurage.spellbook;

await (async () => {
  await $.chdirAsync($.selfDir(import.meta.url), async () => {
    await kurage.$(['mise', 'upgrade', '--bump']);

    const versions = {};
    for (const command of ['node', 'bun', 'pnpm']) {
      versions[command] = (await kurage.$out([command, '--version'])) || null;
    }
    $.write('tool-versions.json', JSON.stringify(versions, null, 2));
  });
})();
