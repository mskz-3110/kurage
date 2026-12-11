#!/usr/bin/env kurage
import { kurage } from 'kurage';

const $ = kurage.spellbook;

kurage.argument.new($.selfBasename(import.meta.url)).parse(kurage.process.args);

const downloadTimeout = 10000;

await (async () => {
  try {
    const { execPath, id, tmpDir, updateLogPath, url, versions } = JSON.parse(
      $.read(kurage.path.join([$.selfDir(import.meta.url), 'kurage-update-config.json']))
    );
    const archiveCommands =
      process.platform === 'win32'
        ? { list: ['unzip', '-Z1'], extract: ['unzip', '-oq'], directoryOption: '-d' }
        : { list: ['tar', '-tzf'], extract: ['tar', '-xzf'], directoryOption: '-C' };
    const stopwatch = kurage.stopwatch.new().start();

    await $.mkdirAsync(tmpDir);
    const archive = kurage.path.join([
      tmpDir,
      decodeURIComponent($.basename(new URL(url).pathname)),
    ]);
    await $.downloadAsync(url, archive, { timeout: downloadTimeout });

    if (
      (await kurage.$out(archiveCommands.list.concat([archive]))).replace(/\r?\n$/, '') !==
      $.basename(execPath)
    ) {
      throw new Error('Unexpected or unsafe archive contents');
    }

    await kurage.$(
      archiveCommands.extract.concat([archive, archiveCommands.directoryOption, tmpDir])
    );
    stopwatch.stop();
    $.append(
      updateLogPath,
      JSON.stringify({
        id,
        timestamp: {
          start: stopwatch.startTime.date.toISOString(),
          end: stopwatch.stopTime.date.toISOString(),
          duration: stopwatch.duration,
        },
        action: 'download',
        versions,
      })
    );
  } catch (e) {
    kurage.process.abort(String(e), 1);
  }
})();
