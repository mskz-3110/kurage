#!/usr/bin/env node
import { kurage } from 'kurage';

const $ = kurage.spellbook;

await (async () => {
  await $.chdirAsync($.selfDir(import.meta.url), async () => {
    await kurage.$(['mise', 'upgrade', '--bump']);
    await kurage.$([
      await kurage.command.find(['bun', 'node'], 'kurage'),
      'tool-versions.js',
    ]);
  });
})();
