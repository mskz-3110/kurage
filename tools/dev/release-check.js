#!/usr/bin/env kurage
import { kurage } from 'kurage';

const $ = kurage.spellbook;

await (async () => {
  await $.chdirAsync($.selfDir(import.meta.url, '../..'), async () => {
    if ($.needsUpdate($.stat('README.ja.md'), $.stat('README.md'))) {
      kurage.process.abort('README.md needs to be updated from README.ja.md.');
    }
  });

  await kurage.$(['pnpm', 'audit', '--fix']);

  const gitStatus = await kurage.$out(['git', 'status', '--short']);
  if (gitStatus) {
    kurage.process.abort(`Working tree is not clean:\n${gitStatus}`);
  }
})();
