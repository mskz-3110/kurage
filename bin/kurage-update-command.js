#!/usr/bin/env kurage
import { kurage } from 'kurage';

const $ = kurage.spellbook;

const argument = kurage.argument
  .new($.selfBasename(import.meta.url))
  .option('-v, --version <VERSION>', 'Update to a specific release version')
  .parse(kurage.process.args);

const githubReleasesApi = 'https://api.github.com/repos/mskz-3110/kurage/releases';
const releaseApiTimeout = 10000;
const updateDirName = 'kurage-update';
const createUpdateId = () => `${kurage.time.new().date.toISOString().slice(0, 10).replaceAll('-', '')}-${crypto.randomUUID()}`;
const quoteShellPath = (path) => `'${path.replaceAll("'", "'\\''")}'`;
const updateScriptsDir = $.selfDir(import.meta.url);
const downloadScriptPath = kurage.path.join([updateScriptsDir, 'kurage-download.js']);
const replaceScriptPath = kurage.path.join([updateScriptsDir, 'kurage-replace.js']);

async function getReleaseAsync(requestedVersion) {
  const response = await $.fetchAsync(
    requestedVersion
      ? `${githubReleasesApi}/tags/v${encodeURIComponent(requestedVersion.replace(/^v/, ''))}`
      : `${githubReleasesApi}/latest`,
    {
      headers: { Accept: 'application/vnd.github+json' },
      timeout: releaseApiTimeout,
    }
  );
  if (!response.ok) throw new Error(`GitHub Releases API returned HTTP ${response.status}`);

  const release = await response.json();
  if (release.draft || release.prerelease) {
    throw new Error('The requested release is not a stable release');
  }
  return release;
}

function getUpdateAsset(release, platform, arch) {
  const osName = platform === 'win32' ? 'windows' : platform;
  const archiveExtension = platform === 'win32' ? '.zip' : '.tar.gz';
  const assetName = `kurage-${osName}-${arch}${archiveExtension}`;

  const asset = release.assets.find((item) => item.name === assetName);
  if (asset == null) throw new Error(`Release ${release.tag_name} has no ${assetName} asset`);
  return asset;
}

await (async () => {
  try {
    const currentVersion = await kurage.$out(['kurage', '-v']);
    const release = await getReleaseAsync(argument.options.version);
    const targetVersion = String(release.tag_name).replace(/^v/, '');
    const comparison = kurage.spellbook.compareSemver(targetVersion, currentVersion);
    if (comparison == null) throw new Error(`Unable to compare versions: ${targetVersion}, ${currentVersion}`);

    if (comparison === 0) {
      kurage.logger.err(`Skip: Already at version ${currentVersion}.`);
      return;
    }

    const platform = process.platform;
    const tmpDir = kurage.path.join([await $.tmpdirAsync(), updateDirName]);
    const config = {
      id: createUpdateId(),
      tmpDir,
      updateLogPath: kurage.path.join([updateScriptsDir, 'kurage-update-log.jsonl']),
      url: getUpdateAsset(release, platform, process.arch).browser_download_url,
      execPath: process.execPath,
      backupName: platform === 'win32' ? 'kurage-backup.exe' : 'kurage-backup',
      versions: { from: currentVersion, to: targetVersion },
      command: [
        `kurage run ${quoteShellPath(downloadScriptPath)}`,
        `${quoteShellPath(kurage.path.join([tmpDir, $.basename(config.execPath)]))} run ${quoteShellPath(replaceScriptPath)}`,
      ].join(' && '),
    };

    await $.mkdirAsync(tmpDir);
    $.write(
      kurage.path.join([updateScriptsDir, 'kurage-update-config.json']),
      JSON.stringify(config, null, 2)
    );

    kurage.logger.out(config.command);
  } catch (e) {
    kurage.process.abort(String(e), 1);
  }
})();
