#!/usr/bin/env kurage
import { kurage } from 'kurage';

const $ = kurage.spellbook;

await (async () => {
  await kurage.command.loggingActionAsync(
    [$.relative($.urlToPath(import.meta.url))],
    async () => {
      await $.sleepAsync(kurage.duration.parse(kurage.process.args[0] ?? '0').ms);
    }
  );
})();
