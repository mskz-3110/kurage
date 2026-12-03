#!/usr/bin/env node
import { setTimeout } from 'node:timers/promises';
import { kurage } from 'kurage';

const $ = kurage.spellbook;

await (async () => {
  await kurage.command.loggingActionAsync(
    [$.relative($.urlToPath(import.meta.url))],
    async () => {
      await setTimeout(kurage.duration.parse(kurage.process.args[0] ?? '0').ms);
    }
  );
})();
