#!/usr/bin/env node
import { kurage } from 'kurage';

const $ = kurage.spellbook;

const argument = kurage.argument
  .new($.selfBasename(import.meta.url))
  .requiredOption('--host <HOST>', 'Host name or IP address to ping')
  .option('-c, --count <N>', 'Number of echo requests', { default: '1' })
  .option('-w, --wait <SECONDS>', 'Reply timeout in seconds', { default: '1' })
  .parse(kurage.process.args);

function getPingArgs(count, wait, host) {
  const flags =
    process.platform === 'win32'
      ? { count: '-n', timeout: '-w', milliseconds: true }
      : process.platform === 'darwin'
        ? { count: '-c', timeout: '-W', milliseconds: true }
        : { count: '-c', timeout: '-W', milliseconds: false };

  return [
    'ping',
    flags.count,
    String(count),
    flags.timeout,
    String(flags.milliseconds ? Math.ceil(wait * 1000) : Math.ceil(wait)),
    host,
  ];
}

function parsePingOutput(text, count) {
  const replies = [...text.matchAll(/(?:time|時間)[=<]\s*([\d.]+)\s*ms/gi)].map((match) =>
    Number(match[1])
  );
  const isWindows = process.platform === 'win32';
  const stats = isWindows
    ? (text.match(
        /最小\s*=\s*([\d.]+)\s*ms[、,]\s*最大\s*=\s*([\d.]+)\s*ms[、,]\s*平均\s*=\s*([\d.]+)\s*ms/
      ) ??
      text.match(
        /Minimum\s*=\s*([\d.]+)\s*ms,\s*Maximum\s*=\s*([\d.]+)\s*ms,\s*Average\s*=\s*([\d.]+)\s*ms/i
      ) ??
      text.match(/([\d.]+)\s*ms[^\d\r\n]+([\d.]+)\s*ms[^\d\r\n]+([\d.]+)\s*ms/))
    : text.match(
        /(?:rtt|round-trip) min\/avg\/max(?:\/mdev)?\s*=\s*([\d.]+)\/([\d.]+)\/([\d.]+)/i
      );
  const statsLine = isWindows
    ? (text.match(/送信\s*=\s*(\d+)[、,]\s*受信\s*=\s*(\d+)/) ??
      text.match(/Packets:\s*Sent\s*=\s*(\d+),\s*Received\s*=\s*(\d+)/i) ??
      text.match(/(\d+)[^\d\r\n]+(\d+)[^\d\r\n]+\d+\s*\(([\d.]+)\s*%/))
    : text.match(
        /(?:^|\n)\s*(\d+)\s+packets transmitted,\s*(\d+)\s+(?:packets )?received/i
      );
  const sentMatch = text.match(
    /(?:^|\n)\s*(\d+)\s+(?:packets transmitted|個のパケットを送信)/i
  );
  const receivedMatch = text.match(
    /(?:^|\n)\s*(\d+)\s+(?:packets received|個のパケットを受信)/i
  );
  const sent = statsLine
    ? Number(statsLine[1])
    : sentMatch
      ? Number(sentMatch[1])
      : count;
  const received = statsLine
    ? Number(statsLine[2])
    : receivedMatch
      ? Number(receivedMatch[1])
      : replies.length;
  const rttMs = stats
    ? isWindows
      ? { min: Number(stats[1]), avg: Number(stats[3]), max: Number(stats[2]) }
      : { min: Number(stats[1]), avg: Number(stats[2]), max: Number(stats[3]) }
    : replies.length
      ? {
          min: Math.min(...replies),
          avg: replies.reduce((sum, value) => sum + value, 0) / replies.length,
          max: Math.max(...replies),
        }
      : { min: null, avg: null, max: null };

  return {
    sent,
    received,
    lossPercent: sent === 0 ? 0 : ((sent - received) / sent) * 100,
    rttMs,
  };
}

await (async () => {
  const host = argument.options.host;

  const count = Number(argument.options.count);
  const wait = Number(argument.options.wait);
  if (!Number.isInteger(count) || count < 1)
    argument.abort('Count must be a positive integer.');
  if (!Number.isFinite(wait) || wait <= 0)
    argument.abort('Wait must be a positive number.');

  const stdout = kurage.command.stream.new();
  const stderr = kurage.command.stream.new();
  const stdoutBuffer = stdout.buffer();
  const stderrBuffer = stderr.buffer();
  const pingArgs = getPingArgs(count, wait, host);
  kurage.logger.err(kurage.color.paint('green', pingArgs.join(' ')));
  const command = await kurage.command
    .new(pingArgs)
    .execAsync({ stdio: ['ignore', stdout, stderr] }, {});
  const [stdoutBytes, stderrBytes] = await Promise.all([stdoutBuffer, stderrBuffer]);
  const stdoutText = stdoutBytes.toString();
  const stderrText = stderrBytes.toString();
  const text = `${stdoutText}\n${stderrText}`;
  if (command.exception != null) kurage.process.abort(command.exception.message, 1);
  if (
    command.exitCode !== 0 &&
    !/(?:\d+\s+packets transmitted|個のパケットを送信|送信\s*=\s*\d+)/i.test(text)
  ) {
    kurage.process.abort(text.trim() || `ping exited with code ${command.exitCode}.`, 1);
  }
  kurage.logger.out(JSON.stringify({ host, ...parsePingOutput(text, count) }, null, 2));
})();
