#!/usr/bin/env node
import { kurage } from 'kurage';

const $ = kurage.spellbook;

const project = $.selfDir(import.meta.url);
const isWindows = process.platform === 'win32';
const actions = new Map([
  ['install', installAsync],
  ['uninstall', uninstallAsync],
]);
const rcPaths = {
  bash: kurage.path.join([process.env.HOME, '.bashrc']),
  zsh: kurage.path.join([process.env.HOME, '.zshrc']),
};
const rcActionStart = '# kurage-start';
const rcActionEnd = '# kurage-end';
const rcActionCode = kurage.line.join(
  [
    'eval "$(\$HOME/.local/bin/mise activate {shell})"',
    'eval "$(direnv hook {shell})"',
  ]
);
const localMise = kurage.path.join([process.env.HOME, '.local', 'bin', 'mise']);
const installerUrls = {
  mise: 'https://mise.run',
};

async function installActionAsync(name, action) {
  const installer = kurage.path.join([
    await $.tmpdirAsync(),
    `kurage-${name}-install-${$.uuid()}.sh`,
  ]);
  try {
    await action(installer);
  } finally {
    $.remove(installer);
  }
}

async function updateRcActionAsync(path, action) {
  if (!$.exists(path)) {
    return false;
  }

  const lines = await $.readLinesAsync(path);
  const builder = kurage.line.builder.new(lines);
  await action(builder);
  if (kurage.transcluder.equals(lines, builder.lines)) {
    return false;
  }

  $.write(path, kurage.line.join(builder.lines));
  return true;
}

async function addRcActionAsync(path, code) {
  return await updateRcActionAsync(path, async (builder) => {
    builder.lines = $.squeezeBlankLines(
      await $.extrangeAsync(builder.lines, rcActionStart, rcActionEnd, true)
    );
    builder.line('', 0 < builder.lines.length).line(rcActionStart);
    for (const line of kurage.line.split(code)) {
      builder.line(line);
    }
    builder.line(rcActionEnd);
  });
}

async function removeRcActionAsync(path) {
  return await updateRcActionAsync(path, async (builder) => {
    builder.lines = $.squeezeBlankLines(
      await $.extrangeAsync(builder.lines, rcActionStart, rcActionEnd, true)
    );
  });
}

async function installAsync() {
  if (!$.exists(localMise)) {
    await installActionAsync('mise', async (installer) => {
      await $.downloadAsync(installerUrls.mise, installer);
      await kurage.$(['sh', installer]);
    });
  }

  await $.chdirAsync(project, async () => {
    await kurage.$([localMise, 'install']);
    await kurage.$([localMise, 'use', '-g', 'direnv']);
    await $.mkdirAsync(kurage.path.join([process.env.HOME, '.config', 'direnv']), () => {
      $.write(
        'direnv.toml',
        kurage.line.join(
          kurage.line.builder
            .new()
            .line('[whitelist]')
            .line('prefix = [')
            .line(`  "${project}"`)
            .line(']').lines
        )
      );
    });
  });

  for (const [shell, path] of Object.entries(rcPaths)) {
    const updated = await addRcActionAsync(
      path,
      rcActionCode.replaceAll('{shell}', shell)
    );
    if (updated) {
      kurage.logger.out(kurage.color.paint('cyan', `source ${path}`));
    }
  }
}

async function uninstallAsync() {
  for (const path of $.glob(`${process.env.HOME}/{.local,.cache}/**/{direnv,mise}`)) {
    $.remove(path);
  }

  for (const path of Object.values(rcPaths)) {
    const updated = await removeRcActionAsync(path);
    if (updated) {
      kurage.logger.out(kurage.color.paint('cyan', 'exit'));
    }
  }
}

const argument = kurage.argument
  .new($.selfBasename(import.meta.url))
  .option('-v, --version', 'Show version information')
  .command('install', 'Install dev tools')
  .command('uninstall', 'Uninstall dev tools')
  .parse(kurage.process.args);

await (async () => {
  if (argument.options.version) {
    const commands = ['direnv', 'mise', 'node', 'bun', 'pnpm'];
    const versions = {};

    for (const command of commands) {
      versions[command] = (await kurage.$out([command, '--version'])) || null;
    }

    kurage.logger.out(JSON.stringify(versions, null, 2));
    return;
  }

  if (isWindows) {
    let hex = '';
    await $.chdirAsync(
      project,
      async () =>
        (hex = await kurage.$out([
          'powershell',
          '-Command',
          '[System.BitConverter]::ToString([System.Text.Encoding]::UTF8.GetBytes((Get-Location).Path)).Replace("-", "").ToLower()',
        ]))
    );
    await kurage.$([
      kurage.path.join([
        process.env.LOCALAPPDATA,
        'Programs',
        'Microsoft VS Code',
        'Code.exe',
      ]),
      '--folder-uri',
      `vscode-remote://dev-container+${hex}/workspaces/kurage`,
    ]);
    return;
  }

  const mode = argument.args[0] ?? '';
  const action = actions.get(mode);
  if (action == null) {
    argument.abort(`Invalid arg: ${mode}`);
  }

  await action();
})();
