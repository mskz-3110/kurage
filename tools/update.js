#!/usr/bin/env node
const { kurage } = await import('kurage');

const $ = kurage.spellbook;
const project = $.absolute(
  kurage.path.join([$.dirname($.urlToPath(import.meta.url)), '..'])
);

await (async () => {
  await $.chdirAsync(project, async () => {
    await kurage.$(['mise', 'upgrade', '--bump']);

    const versions = {};
    for (const command of ['node', 'bun', 'pnpm']) {
      versions[command] = (await kurage.$out([command, '--version'])) || null;
    }
    delete versions.direnv;
    delete versions.mise;
    $.write('tool-versions.json', JSON.stringify(versions, null, 2));
  });
})();
