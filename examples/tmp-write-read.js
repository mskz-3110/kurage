#!/usr/bin/env node
import { kurage } from 'kurage';

const $ = kurage.spellbook;

await (async () => {
  await $.mkdirAsync(kurage.path.join([await $.tmpdirAsync(), 'kurage']), async () => {
    let path = $.absolute('test.txt');
    kurage.logger.out(
      JSON.stringify(
        {
          dirname: $.dirname(path),
          filename: $.filename(path),
          extname: $.extname(path),
          basename: $.basename(path),
        },
        null,
        2
      )
    );
    path = $.basename(path);

    await kurage.$(['ls']);
    if (!$.exists(path)) {
      $.write(path, `あいうえお${kurage.line.eol}かきくけこ`);
    }

    const lines = await $.readLinesAsync(path);
    lines.push('');
    $.assertEqual($.read(path), kurage.line.join(lines), 'Mismatch');
    await kurage.$(['cat', path]);
  });
})();
