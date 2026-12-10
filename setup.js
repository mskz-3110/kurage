#!/usr/bin/env node
import { kurage } from 'kurage';

const $ = kurage.spellbook;

const runtime = await kurage.command.find(['bun', 'node'], 'kurage');

await (async () => {
  await $.chdirAsync($.selfDir(import.meta.url), async () => {
    await kurage.$([
      runtime,
      'dev-tools.js',
      'install',
    ]);
    if ($.exists('tool-versions.json')) {
      const versions = JSON.parse($.read('tool-versions.json'));
      for (const [tool, version] of Object.entries(versions)) {
        if (version) await kurage.$(['mise', 'install', `${tool}@${version}`]);
      }
    } else {
      await kurage.$(['mise', 'install']);
      await kurage.$([
        runtime,
        'tool-versions.js',
      ]);
    }
    await kurage.$(['pnpm', 'run', 'install:frozen']);
  });
})();
