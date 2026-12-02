#!/usr/bin/env node
const { kurage } = await import('kurage');

const $ = kurage.spellbook;
const project = $.absolute(
  kurage.path.join([$.dirname($.urlToPath(import.meta.url)), '..'])
);

await $.chdirAsync(project, async () => {
  await kurage.$(['mise', 'install']);
  await kurage.$(['pnpm', 'run', 'install:frozen']);
});
