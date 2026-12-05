#!/usr/bin/env node
import { kurage } from 'kurage';

const $ = kurage.spellbook;

const argument = kurage.argument
  .new($.basename($.urlToPath(import.meta.url)))
  .requiredOption('-c, --config <PATH>', 'Path to SSH connection JSON')
  .option('-s, --script <PATH>', 'Path to a local script file')
  .option('-e, --exec', 'Execute the SSH command')
  .command('[COMMAND...]', 'Remote command (defaults to bash -s with --script)')
  .parse(kurage.process.args);

function getConfigErrors(config) {
  if (config == null || typeof config !== 'object' || Array.isArray(config)) {
    return ['configuration must be a JSON object'];
  }

  const { host, port, username } = config;
  const errors = [];
  if (typeof host !== 'string' || host.length === 0 || /\s/.test(host)) {
    errors.push(
      `host must be a non-empty string without whitespace: ${JSON.stringify(host)}`
    );
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push(`port must be an integer between 1 and 65535: ${JSON.stringify(port)}`);
  }
  if (typeof username !== 'string' || !/^[A-Za-z_][A-Za-z0-9_.-]*\$?$/.test(username)) {
    errors.push(`username must be a valid SSH user name: ${JSON.stringify(username)}`);
  }
  return errors;
}

function createSshCommand(config, remoteArgs, scriptPath, hasScript) {
  const args = [
    'ssh',
    '-o',
    'StrictHostKeyChecking=accept-new',
    '-p',
    String(config.port),
    `${config.username}@${config.host}`,
    ...remoteArgs,
  ];
  return {
    args,
    command: [args.join(' '), ...(hasScript ? ['<', $.absolute(scriptPath)] : [])].join(
      ' '
    ),
  };
}

await (async () => {
  const configPath = $.absolute(argument.options.config);
  const isNewConfig = $.stat(configPath) == null;
  let config;

  if (isNewConfig) {
    config = await $.promptAsync(async (prompt) => {
      const host = (await prompt('Host: ')).trim();
      const port = Number((await prompt('Port: ')).trim());
      const username = (await prompt('Username: ')).trim();
      return { host, port, username };
    });
  } else {
    try {
      config = JSON.parse($.read(configPath));
      config = Object.fromEntries(
        ['host', 'port', 'username'].map((key) => [key, config?.[key]])
      );
    } catch {
      argument.abort('Could not read SSH connection JSON.');
    }
  }

  const configErrors = getConfigErrors(config);
  if (configErrors.length > 0) {
    argument.abort(
      `Invalid SSH connection config:\n${configErrors.map((error) => `  ${error}`).join('\n')}`
    );
  }

  if (isNewConfig) {
    $.write(configPath, `${JSON.stringify(config, null, 2)}\n`);
    kurage.logger.out(`Created SSH connection JSON: ${configPath}`);
  }

  const scriptPath = argument.options.script;
  const hasScript = scriptPath !== '';
  const sshCommand = createSshCommand(
    config,
    argument.args.length > 0 ? argument.args : hasScript ? ['bash', '-s'] : [],
    scriptPath,
    hasScript
  );

  if (!argument.options.exec) {
    kurage.logger.out(kurage.color.paint('green', sshCommand.command));
    return;
  }

  await kurage.$(sshCommand.args, {
    stdio: hasScript ? [$.readStream(scriptPath), 'inherit', 'inherit'] : 'inherit',
  });
})();
