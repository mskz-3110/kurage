#!/usr/bin/env kurage
import { kurage } from 'kurage';

const $ = kurage.spellbook;

const packageName = kurage.packageJson.name;
const targets =
  kurage.process.args.length === 0
    ? ['linux-x64', 'linux-arm64', 'windows-x64', 'darwin-arm64']
    : kurage.process.args;

await (async () => {
  await $.chdirAsync($.selfDir(import.meta.url, '../..'), async () => {
    for (const target of targets) {
      const isWindows = target.includes('windows');
      const outputName = isWindows ? `${packageName}.exe` : packageName;
      const outputDir = `bin/${target}`;
      await $.mkdirAsync(outputDir);
      await kurage.$([
        'bun',
        'build',
        `src/cli/${packageName}.ts`,
        '--compile',
        '--compile-autoload-package-json',
        '--outfile',
        `${outputDir}/${outputName}`,
      ]);

      await $.chdirAsync(outputDir, async () => {
        await kurage.$(
          isWindows
            ? ['zip', `../${packageName}-${target}.zip`, outputName]
            : ['tar', '-czf', `../${packageName}-${target}.tar.gz`, outputName]
        );
      });
    }
  });
})();
