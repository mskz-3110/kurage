#!/usr/bin/env kurage
import { kurage } from 'kurage';

const $ = kurage.spellbook;

const options = kurage.argument
  .new($.selfBasename(import.meta.url))
  .requiredOption('-s, --start <TEXT>', 'Start marker')
  .requiredOption('-e, --end <TEXT>', 'End marker')
  .requiredOption('-f, --file <PATH>', 'Input file')
  .option('-v, --invert', 'Print lines outside the range')
  .parse(kurage.process.args).options;

await (async () => {
  kurage.logger.out(
    kurage.line.join(
      await $.extrangeAsync(
        await $.readLinesAsync(options.file),
        options.start,
        options.end,
        options.invert
      )
    )
  );
})();
