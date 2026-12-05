#!/usr/bin/env node
const { kurage } = await import('kurage');
const $ = kurage.spellbook;

await (async () => {
  await $.chdirAsync($.selfDir(import.meta.url), async () => {
    await kurage.$([
      await kurage.command.find(['bun', 'node'], 'kurage'),
      'dev-tools.js',
      'install',
    ]);
    await kurage.$(['mise', 'install']);
    await kurage.$(['pnpm', 'run', 'install:frozen']);
  });
})();
