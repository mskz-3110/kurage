#!/usr/bin/env node
const { kurage } = await import('kurage');

const $ = kurage.spellbook;
const project = $.absolute(
  $.dirname($.urlToPath(import.meta.url))
);

await $.chdirAsync(project, async () => {
  await kurage.$(['kurage', 'tools/dev-tools.js', 'install']);
  await kurage.$(['mise', 'install']);
  await kurage.$(['pnpm', 'run', 'install:frozen']);
});
