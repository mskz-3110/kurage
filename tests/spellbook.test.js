import { Spellbook } from '../dist/spellbook.js';
import { Path } from '../dist/path.js';
import { Line } from '../dist/line.js';
import fsModule from 'node:fs';
import osModule from 'node:os';
import pathModule from 'node:path';
import { PassThrough } from 'node:stream';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Spellbook', () => {
  const testUrl = 'https://example.kurage.invalid';
  const originalCwd = process.cwd();
  const dir = fsModule.mkdtempSync(
    pathModule.join(osModule.tmpdir(), 'spellbook-test-')
  );

  afterAll(() => {
    process.chdir(originalCwd);
    fsModule.rmSync(dir, { recursive: true, force: true });
  });

  describe('homedir', () => {
    it('returns the current user home directory', () => {
      expect(Spellbook.homedir()).toBe(osModule.homedir());
    });
  });

  describe('root', () => {
    it('gets & updates the root directory', () => {
      const root = Spellbook.root();
      expect(Spellbook.root(dir)).toBe(dir);
      expect(Spellbook.root()).toBe(dir);
      Spellbook.root(root);
    });

    it('defaults to cwd when INIT_CWD is undefined', async () => {
      const initCwd = process.env.INIT_CWD;
      try {
        delete process.env.INIT_CWD;
        vi.resetModules();
        const { Spellbook: isolatedSpellbook } = await import('../dist/spellbook.js');
        expect(isolatedSpellbook.root()).toBe(process.cwd());
      } finally {
        if (initCwd == null) {
          delete process.env.INIT_CWD;
        } else {
          process.env.INIT_CWD = initCwd;
        }
        vi.resetModules();
      }
    });
  });

  describe('chdirAsync', () => {
    it('changes directory during block & restores it', async () => {
      const cwd = process.cwd();
      const target = pathModule.join(dir, 'chdir');
      fsModule.mkdirSync(target);

      const result = await Spellbook.chdirAsync(target, async () => {
        expect(process.cwd()).toBe(target);
      });

      expect(result).toBe(target);
      expect(process.cwd()).toBe(cwd);
    });

    it('does not restore when the directory is unchanged', async () => {
      const cwd = process.cwd();
      expect(await Spellbook.chdirAsync(cwd)).toBe(cwd);
      expect(process.cwd()).toBe(cwd);
    });

    it('restores directory when block rejects', async () => {
      const cwd = process.cwd();
      await expect(
        Spellbook.chdirAsync(dir, async () => {
          throw new Error('block failed');
        })
      ).rejects.toThrow('block failed');
      expect(process.cwd()).toBe(cwd);
    });
  });

  describe('sleepAsync', () => {
    it('resolves after the specified time', async () => {
      vi.useFakeTimers();
      const promise = Spellbook.sleepAsync(1000);
      let resolved = false;
      promise.then(() => {
        resolved = true;
      });

      await vi.advanceTimersByTimeAsync(999);
      expect(resolved).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await expect(promise).resolves.toBeUndefined();
    });

    it('resolves when the delay is zero', async () => {
      vi.useFakeTimers();
      const promise = Spellbook.sleepAsync(0);

      await vi.advanceTimersByTimeAsync(0);
      await expect(promise).resolves.toBeUndefined();
    });

    it('does not block the caller while waiting', async () => {
      vi.useFakeTimers();
      const promise = Spellbook.sleepAsync(1000);
      let callerContinued = false;

      Promise.resolve().then(() => {
        callerContinued = true;
      });
      await Promise.resolve();

      expect(callerContinued).toBe(true);
      await vi.advanceTimersByTimeAsync(1000);
      await promise;
    });
  });

  describe('mkdirAsync', () => {
    it('creates a directory & runs from it', async () => {
      const target = pathModule.join(dir, 'mkdir');
      const created = await Spellbook.mkdirAsync(target);
      expect(created).toBe(target);
      expect(fsModule.statSync(target).isDirectory()).toBe(true);
    });
  });

  describe('tmpdirAsync', () => {
    it('returns the temporary directory without changing cwd when block is omitted', async () => {
      const cwd = process.cwd();
      expect(await Spellbook.tmpdirAsync()).toBe(osModule.tmpdir());
      expect(process.cwd()).toBe(cwd);
    });

    it('runs from the temporary directory & restores cwd when block is provided', async () => {
      const cwd = process.cwd();
      expect(
        await Spellbook.tmpdirAsync(async () => {
          expect(process.cwd()).toBe(osModule.tmpdir());
        })
      ).toBe(osModule.tmpdir());
      expect(process.cwd()).toBe(cwd);
    });
  });

  describe('uuid', () => {
    it('returns a UUID v4', () => {
      expect(Spellbook.uuid()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
      );
    });
  });

  describe('format', () => {
    it('interpolates values and zero-pads safe integers', () => {
      expect(
        Spellbook.format('{year:00}{month:00}{day:00}_{hour:00}{minute:00}{second:00}', {
          year: 6,
          month: 12,
          day: 5,
          hour: 8,
          minute: 9,
          second: 7,
        })
      ).toBe('061205_080907');
      expect(Spellbook.format('hello {name}', { name: 'kurage' })).toBe('hello kurage');
      expect(Spellbook.format('{{{value}}}', { value: 1 })).toBe('{1}');
      expect(Spellbook.format('{value:000}', { value: -7 })).toBe('-007');
      expect(Spellbook.format('{year:  }', { year: 6 })).toBe(' 6');
      expect(Spellbook.format('{value:ab}', { value: 3 })).toBe('a3');
    });

    it('leaves missing values and invalid placeholders unchanged', () => {
      expect(
        Spellbook.format('{missing} {value:00:00} {value:ab} {value:}', { value: 1.5 })
      ).toBe('{missing} {value:00:00} {value:ab} {value:}');
    });
  });

  describe('parseSemver', () => {
    it('parses numeric major, minor, and patch components', () => {
      expect(Spellbook.parseSemver('2.10.3')).toEqual({
        major: 2,
        minor: 10,
        patch: 3,
      });
    });

    it('returns undefined for unsupported or unsafe versions', () => {
      expect(Spellbook.parseSemver('2.10')).toBeUndefined();
      expect(Spellbook.parseSemver('2.10.3-beta')).toBeUndefined();
      expect(Spellbook.parseSemver('2.10.3+build')).toBeUndefined();
      expect(Spellbook.parseSemver('02.10.3')).toBeUndefined();
      expect(Spellbook.parseSemver('9007199254740992.0.0')).toBeUndefined();
    });
  });

  describe('compareSemver', () => {
    it('compares numeric components in order', () => {
      expect(Spellbook.compareSemver('1.10.0', '1.2.0')).toBe(1);
      expect(Spellbook.compareSemver('1.2.4', '1.2.3')).toBe(1);
      expect(Spellbook.compareSemver('1.2.3', '1.2.3')).toBe(0);
      expect(Spellbook.compareSemver('1.2.3', '2.0.0')).toBe(-1);
    });

    it('returns zero when distinct inputs parse to equal components', () => {
      vi.spyOn(Spellbook, 'parseSemver').mockReturnValue({
        major: 1,
        minor: 2,
        patch: 3,
      });

      expect(Spellbook.compareSemver('left', 'right')).toBe(0);
    });

    it('returns undefined when either version cannot be parsed', () => {
      expect(Spellbook.compareSemver('1.2.3-beta', '1.2.3')).toBeUndefined();
      expect(Spellbook.compareSemver('1.2.3', '1.2.3+build')).toBeUndefined();
      expect(Spellbook.compareSemver('9007199254740992.0.0', '1.0.0')).toBeUndefined();
    });
  });

  describe('findIndex', () => {
    it('returns the first matching index from the requested position', () => {
      const values = ['a', 'b', 'c'];
      expect(Spellbook.findIndex(values, (value) => value === 'b')).toBe(1);
      expect(Spellbook.findIndex(values, (value) => value === 'a', 1)).toBe(-1);
      expect(Spellbook.findIndex(values, (value) => value === 'a', -1)).toBe(0);
      expect(Spellbook.findIndex(values, () => false)).toBe(-1);
    });
  });

  describe('squeezeBlankLines', () => {
    it('squeezes consecutive blank lines throughout the array', () => {
      const lines = ['first', '', '  ', 'second', '', ''];
      const result = Spellbook.squeezeBlankLines(lines);

      expect(result).not.toBe(lines);
      expect(result).toEqual(['first', '', 'second']);
      expect(lines).toEqual(['first', '', '  ', 'second', '', '']);
    });

    it('returns an empty array when all lines are blank', () => {
      const lines = ['', '  '];

      expect(Spellbook.squeezeBlankLines(lines)).toEqual([]);
      expect(lines).toEqual(['', '  ']);
    });

    it('removes leading blank lines', () => {
      expect(Spellbook.squeezeBlankLines(['', '  ', 'first'])).toEqual(['first']);
    });

    it('leaves arrays without trailing blank lines unchanged', () => {
      const lines = ['first', '  second'];

      const result = Spellbook.squeezeBlankLines(lines);

      expect(result).not.toBe(lines);
      expect(result).toEqual(['first', '  second']);
      expect(lines).toEqual(['first', '  second']);
    });
  });

  describe('sliceRange', () => {
    it('returns the selected range or its inverse', () => {
      const values = ['a', 'b', 'c', 'd', 'e'];
      expect(Spellbook.sliceRange(values, 0, 4)).toEqual(['b', 'c', 'd']);
      expect(Spellbook.sliceRange(values, 1, 3, true)).toEqual(['a', 'e']);
    });
  });

  describe('extrangeAsync', () => {
    it('selects lines between the first start marker and next end marker', async () => {
      const lines = ['before', 'start', 'inside', 'end', 'after'];
      expect(await Spellbook.extrangeAsync(lines, 'start', 'end')).toEqual(['inside']);
      expect(await Spellbook.extrangeAsync(lines, 'start', 'end', true)).toEqual([
        'before', 'after'
      ]);
    });

    it('returns an empty array when either marker is missing', async () => {
      const lines = ['a', 'b'];
      expect(await Spellbook.extrangeAsync(lines, 'missing', 'b')).toEqual([]);
      expect(await Spellbook.extrangeAsync(lines, 'a', 'missing')).toEqual([]);
    });

    it('returns the original lines when a marker is missing & invert is true', async () => {
      const lines = ['a', 'b'];

      expect(await Spellbook.extrangeAsync(lines, 'missing', 'b', true)).toBe(lines);
      expect(await Spellbook.extrangeAsync(lines, 'a', 'missing', true)).toBe(lines);
    });
  });

  describe('exists & absolute & relative & stat', () => {
    it('checks paths & resolves file metadata', () => {
      const file = pathModule.join(dir, 'exists.txt');
      fsModule.writeFileSync(file, 'value');

      expect(Spellbook.exists(file)).toBe(true);
      expect(Spellbook.exists(pathModule.join(dir, 'missing'))).toBe(false);
      expect(Spellbook.exists('')).toBe(false);
      expect(Spellbook.absolute('.')).toBe(process.cwd());
      expect(Spellbook.relative(file, dir)).toBe('exists.txt');
      expect(Spellbook.stat(file).isFile()).toBe(true);
      expect(Spellbook.stat(pathModule.join(dir, 'missing'))).toBeUndefined();
    });
  });

  describe('needsUpdate', () => {
    it('compares source & destination modification times', () => {
      const older = new Date(1000);
      const newer = new Date(2000);
      expect(Spellbook.needsUpdate({ mtime: newer }, undefined)).toBe(true);
      expect(Spellbook.needsUpdate({ mtime: newer }, { mtime: older })).toBe(true);
      expect(Spellbook.needsUpdate({ mtime: older }, { mtime: newer })).toBe(false);
      expect(Spellbook.needsUpdate({ mtime: older }, { mtime: older })).toBe(false);
    });
  });

  describe('copy & rename & remove', () => {
    it('copies, renames & removes files', () => {
      const source = pathModule.join(dir, 'source.txt');
      const copied = pathModule.join(dir, 'copied.txt');
      const renamed = pathModule.join(dir, 'renamed.txt');
      fsModule.writeFileSync(source, 'source');

      Spellbook.copy(source, copied);
      expect(Spellbook.read(copied)).toBe('source');
      Spellbook.rename(copied, renamed);
      expect(Spellbook.exists(copied)).toBe(false);
      expect(Spellbook.read(renamed)).toBe('source');

      Spellbook.remove(renamed);
      Spellbook.remove(renamed);
      expect(Spellbook.exists(renamed)).toBe(false);
    });
  });

  describe('glob', () => {
    it('returns matching directory entries', () => {
      fsModule.writeFileSync(pathModule.join(dir, 'glob-a.txt'), 'a');
      fsModule.writeFileSync(pathModule.join(dir, 'glob-b.md'), 'b');
      const entries = Spellbook.glob('glob-*.txt', { cwd: dir, withFileTypes: true });
      expect(entries.map((entry) => entry.name)).toEqual(['glob-a.txt']);
    });
  });

  describe('urlToPath', () => {
    it('converts a file URL to a path', () => {
      const file = pathModule.join(dir, 'url.txt');
      expect(Spellbook.urlToPath(new URL(`file://${file}`))).toBe(file);
    });
  });

  describe('normalizePath', () => {
    it('converts file URLs to paths only on WSL', () => {
      const isWsl =
        process.platform === 'linux' &&
        (process.env.WSL_INTEROP != null || osModule.release().toLowerCase().includes('microsoft'));
      expect(Spellbook.normalizePath('file:///tmp/a%20b.js')).toBe(
        isWsl ? '/tmp/a b.js' : 'file:///tmp/a%20b.js'
      );
    });

    it('preserves file paths', () => {
      expect(Spellbook.normalizePath('/tmp/example.js')).toBe('/tmp/example.js');
    });

    it('preserves file URLs when the module initializes outside Linux', async () => {
      const platform = Object.getOwnPropertyDescriptor(process, 'platform');
      Object.defineProperty(process, 'platform', { ...platform, value: 'darwin' });
      try {
        vi.resetModules();
        const { Spellbook: nonLinuxSpellbook } = await import('../dist/spellbook.js');
        expect(nonLinuxSpellbook.normalizePath('file:///tmp/a%20b.js')).toBe(
          'file:///tmp/a%20b.js'
        );
      } finally {
        Object.defineProperty(process, 'platform', platform);
      }
    });

    it('preserves file URLs on Linux without WSL markers', async () => {
      const platform = Object.getOwnPropertyDescriptor(process, 'platform');
      const wslInterop = process.env.WSL_INTEROP;
      Object.defineProperty(process, 'platform', { ...platform, value: 'linux' });
      delete process.env.WSL_INTEROP;
      vi.spyOn(osModule, 'release').mockReturnValue('6.0.0-generic');
      try {
        vi.resetModules();
        const { Spellbook: linuxSpellbook } = await import('../dist/spellbook.js');
        expect(linuxSpellbook.normalizePath('file:///tmp/a%20b.js')).toBe(
          'file:///tmp/a%20b.js'
        );
      } finally {
        if (wslInterop != null) process.env.WSL_INTEROP = wslInterop;
        Object.defineProperty(process, 'platform', platform);
      }
    });
  });

  describe('selfDir', () => {
    it('returns the directory of the calling module when the relative path is omitted', () => {
      expect(Spellbook.selfDir(import.meta.url)).toBe(pathModule.dirname(Spellbook.urlToPath(import.meta.url)));
    });

    it('resolves a relative path from the calling module directory', () => {
      const moduleDir = pathModule.dirname(Spellbook.urlToPath(import.meta.url));
      expect(Spellbook.selfDir(import.meta.url, '..')).toBe(pathModule.resolve(moduleDir, '..'));
      expect(Spellbook.selfDir(import.meta.url, '../..')).toBe(pathModule.resolve(moduleDir, '../..'));
    });
  });

  describe('selfBasename', () => {
    it('returns the calling module basename including its extension', () => {
      expect(Spellbook.selfBasename(import.meta.url)).toBe(
        pathModule.basename(Spellbook.urlToPath(import.meta.url))
      );
    });
  });

  describe('path name helpers', () => {
    it('returns directory, file name & extension components', () => {
      const file = pathModule.join(dir, 'name.test.txt');
      expect(Spellbook.dirname(file)).toBe(dir);
      expect(Spellbook.filename(file)).toBe('name.test');
      expect(Spellbook.extname(file)).toBe('.txt');
      expect(Spellbook.basename(file)).toBe('name.test.txt');
    });
  });

  describe('write', () => {
    it('creates directories & appends text & writes bytes', () => {
      const file = pathModule.join(dir, 'nested', 'write.txt');
      Spellbook.write(file, 'first');
      Spellbook.write(file, 'second', true);
      expect(Spellbook.read(file)).toBe('first\nsecond\n');

      const binary = pathModule.join(dir, 'binary');
      Spellbook.write(binary, new Uint8Array([0, 1, 255]));
      expect(fsModule.readFileSync(binary)).toEqual(Buffer.from([0, 1, 255]));
    });

    it('closes the file when writing fails', () => {
      vi.spyOn(fsModule, 'fsyncSync').mockImplementation(() => {
        throw new Error('sync failed');
      });

      expect(() =>
        Spellbook.write(pathModule.join(dir, 'failed.txt'), 'value')
      ).toThrow('sync failed');
    });
  });

  describe('inspect', () => {
    it('supports objects with a null prototype', () => {
      expect(Spellbook.inspect(Object.create(null), { colors: false })).toBe(
        '{ properties: [], accessors: [], methods: [] }'
      );
    });

    it('reads members from the prototype when there are no own properties', () => {
      class Sample {
        method() {}
      }

      expect(Spellbook.inspect(new Sample(), { colors: false })).toBe(
        '{ properties: [], accessors: [], methods: [ \'method\' ] }'
      );
    });

    it('formats primitives, JSON values, classes & objects', () => {
      expect(Spellbook.inspect(null)).toBe('null');
      expect(Spellbook.inspect('text', { colors: false })).toBe("'text'");
      expect(
        Spellbook.inspect({ toJSON: () => ({ value: 1 }) }, { colors: false })
      ).toContain('value: 1');
      expect(Spellbook.inspect({ value: 1 }, { colors: false })).toBe(
        '{ properties: [ \'value\' ], accessors: [], methods: [] }'
      );
      expect(Spellbook.inspect(class Example {}, { colors: false })).toContain(
        '[class Example]'
      );
    });
  });

  describe('replace', () => {
    it('preserves an existing file with the temporary base name', () => {
      const dir = fsModule.mkdtempSync(
        pathModule.join(osModule.tmpdir(), 'spellbook-replace-')
      );
      const filePath = pathModule.join(dir, 'file.txt');
      const temporaryPath = pathModule.join(dir, '.file.txt');

      try {
        fsModule.writeFileSync(filePath, 'before');
        fsModule.writeFileSync(temporaryPath, 'keep');

        Spellbook.replace(filePath, 'after');

        expect(Spellbook.read(filePath)).toBe('after\n');
        expect(Spellbook.read(temporaryPath)).toBe('keep');
      } finally {
        fsModule.rmSync(dir, { recursive: true, force: true });
      }
    });
  });

  describe('readLinesAsync & readStreamLinesAsync', () => {
    it('reads lines from a file & a readable stream', async () => {
      const file = pathModule.join(dir, 'lines.txt');
      fsModule.writeFileSync(file, 'one\r\ntwo\n');
      expect(await Spellbook.readLinesAsync(file)).toEqual(['one', 'two']);

      const stream = fsModule.createReadStream(file);
      expect(await Spellbook.readStreamLinesAsync(stream)).toEqual(['one', 'two']);
    });
  });

  describe('readStream', () => {
    it('returns a readable file stream', async () => {
      const file = pathModule.join(dir, 'stream.txt');
      fsModule.writeFileSync(file, 'stream content');

      const stream = Spellbook.readStream(file);
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);

      expect(Buffer.concat(chunks).toString()).toBe('stream content');
    });
  });

  describe('promptAsync', () => {
    it('rejects hidden input when the input is not a TTY', async () => {
      vi.stubGlobal('process', {
        stdin: new PassThrough(),
        stdout: new PassThrough(),
      });

      await expect(
        Spellbook.promptAsync((_prompt, hidden) => hidden('Password: '))
      ).rejects.toThrow('Hidden input requires an interactive terminal.');
    });

    it('reads regular and hidden input and restores terminal mode', async () => {
      const input = new PassThrough();
      input.isTTY = true;
      input.isRaw = false;
      input.setRawMode = vi.fn((isRaw) => {
        input.isRaw = isRaw;
        return input;
      });
      const output = new PassThrough();
      const outputChunks = [];
      output.on('data', (chunk) => outputChunks.push(chunk));
      vi.stubGlobal('process', { stdin: input, stdout: output });

      const { host, password } = await Spellbook.promptAsync(async (prompt, hidden) => {
        const hostResponse = prompt('Host: ');
        input.write('localhost\n');
        const host = await hostResponse;
        const response = hidden('Password: ');
        input.write('secret-value\n');
        return { host, password: await response };
      });

      expect(host).toBe('localhost');
      expect(password).toBe('secret-value');
      expect(input.setRawMode).toHaveBeenNthCalledWith(1, true);
      expect(input.setRawMode).toHaveBeenNthCalledWith(2, false);
      expect(input.isRaw).toBe(false);
      expect(Buffer.concat(outputChunks).toString()).toBe(`Host: Password: ${Line.eol}`);
    });
  });

  describe('downloadAsync', () => {
    it('downloads response bytes to a file and creates parent directories', async () => {
      const file = pathModule.join(dir, 'download', 'nested', 'file.bin');
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response(new Uint8Array([0, 1, 255]), { status: 200 })
        )
      );

      await expect(Spellbook.downloadAsync(`${testUrl}/file.bin`, file)).resolves.toBe(file);
      expect(fsModule.readFileSync(file)).toEqual(Buffer.from([0, 1, 255]));
      expect(fetch).toHaveBeenCalledWith(`${testUrl}/file.bin`);
    });

    it('rejects unsuccessful HTTP responses', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
      await expect(
        Spellbook.downloadAsync(`${testUrl}/missing`, pathModule.join(dir, 'missing'))
      ).rejects.toThrow(`{"status":404,"url":"${testUrl}/missing"}`);
      try {
        await Spellbook.downloadAsync(`${testUrl}/missing`, pathModule.join(dir, 'missing'));
      } catch (error) {
        expect(JSON.parse(JSON.stringify(error))).toEqual({
          name: 'DownloadError',
          status: 404,
          url: `${testUrl}/missing`,
        });
        expect(error.name).toBe('DownloadError');
      }
    });

    it('writes an empty file when the response has no body', async () => {
      const file = pathModule.join(dir, 'download', 'empty');
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 200 })));

      await expect(Spellbook.downloadAsync(`${testUrl}/empty`, file)).resolves.toBe(file);
      expect(fsModule.readFileSync(file)).toEqual(Buffer.alloc(0));
    });
  });

  describe('fetchAsync', () => {
    it('passes request options and attaches a timeout signal', async () => {
      const fetchMock = vi.fn().mockResolvedValue(new Response('ok'));
      vi.stubGlobal('fetch', fetchMock);

      await Spellbook.fetchAsync(`${testUrl}/data`, {
        headers: { Accept: 'application/json' },
        timeout: 1000,
      });

      expect(fetchMock).toHaveBeenCalledWith(
        `${testUrl}/data`,
        expect.objectContaining({
          headers: { Accept: 'application/json' },
          signal: expect.any(AbortSignal),
        })
      );
    });

    it('combines the request signal with the timeout signal', async () => {
      const fetchMock = vi.fn().mockResolvedValue(new Response('ok'));
      const controller = new AbortController();
      vi.stubGlobal('fetch', fetchMock);

      await Spellbook.fetchAsync(`${testUrl}/data`, {
        signal: controller.signal,
        timeout: 1000,
      });

      const [, requestInit] = fetchMock.mock.calls[0];
      expect(requestInit.signal).toBeInstanceOf(AbortSignal);
      expect(requestInit.signal).not.toBe(controller.signal);
      controller.abort();
      expect(requestInit.signal.aborted).toBe(true);
    });

    it('aborts the request when the timeout expires', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn((_url, { signal }) =>
          new Promise((_resolve, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason), { once: true });
          })
        )
      );

      await expect(
        Spellbook.fetchAsync(`${testUrl}/slow`, { timeout: 1 })
      ).rejects.toMatchObject({ name: 'TimeoutError' });
    });
  });

  describe('assertEqual', () => {
    it('does not throw for equal values & reports unequal values', () => {
      expect(() => Spellbook.assertEqual('same', 'same')).not.toThrow();
      expect(() => Spellbook.assertEqual('left', 'right')).toThrow(
        '[\n  "left",\n  "right"\n]'
      );
      expect(() => Spellbook.assertEqual(1, 2, 'values differ')).toThrow(
        'values differ [\n  1,\n  2\n]'
      );
    });
  });

  describe('parseMemberNames', () => {
    it('lists class properties, accessors & methods', () => {
      class Sample {
        static property = 1;
        static method() {}
        value = 2;
        get accessor() {
          return this.value;
        }
        method() {}
      }

      expect(
        Spellbook.parseMemberNames(Sample, ['name', 'length', 'prototype'])
      ).toEqual({
        properties: ['property'],
        accessors: [],
        methods: ['method'],
      });
      const instance = new Sample();
      Object.defineProperty(instance, 'accessor', {
        get() {
          return this.value;
        },
      });
      expect(Spellbook.parseMemberNames(instance, ['constructor'])).toEqual({
        properties: ['value'],
        accessors: ['accessor'],
        methods: [],
      });
    });

    it('lists class-valued members as properties', () => {
      class Nested {}

      expect(Spellbook.parseMemberNames({ Nested }, [])).toEqual({
        properties: ['Nested'],
        accessors: [],
        methods: [],
      });
    });
  });

});
