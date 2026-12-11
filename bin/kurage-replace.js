#!/usr/bin/env kurage
import { kurage } from 'kurage';

const $ = kurage.spellbook;

kurage.argument
  .new($.selfBasename(import.meta.url))
  .parse(kurage.process.args);

await (async () => {
  try {
    const {
      id,
      tmpDir,
      updateLogPath,
      execPath,
      backupName,
      versions,
    } = JSON.parse(
      $.read(kurage.path.join([$.selfDir(import.meta.url), 'kurage-update-config.json']))
    );
    const stagedBinaryPath = execPath + '.kurage-update';
    const stopwatch = kurage.stopwatch.new().start();

    $.copy(execPath, kurage.path.join([tmpDir, backupName]));
    $.copy(
      kurage.path.join([tmpDir, $.basename(execPath)]),
      stagedBinaryPath
    );
    $.rename(stagedBinaryPath, execPath);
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
        action: 'replace',
        versions,
      })
    );
  } catch (e) {
    kurage.process.abort(String(e), 1);
  }
})();
