#!/usr/bin/env node
const { kurage } = await import('kurage');
const $ = kurage.spellbook;

await (async () => {
  await $.chdirAsync($.selfDir(import.meta.url), async () => {
    await kurage.$(['kurage', 'tools/dev-tools.js', 'install']);
    await kurage.$(['mise', 'install']);
    await kurage.$(['pnpm', 'run', 'install:frozen']);
  });
})();
