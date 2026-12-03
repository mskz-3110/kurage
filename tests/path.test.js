import { Path } from '../dist/path.js';
import { Spellbook as $ } from '../dist/spellbook.js';

describe('Path', () => {
  it.each([
    '/$bunfs/kurage.js',
    'B:/~BUN/kurage.js',
    'b:\\~bun\\kurage.js',
  ])('recognizes Bun virtual paths: %s', (path) => {
    expect(Path.isBunfs(path)).toBe(true);
  });

  it.each(['/usr/local/kurage.js', 'B:/Users/user/kurage.js'])('rejects regular paths: %s', (path) => {
    expect(Path.isBunfs(path)).toBe(false);
  });

  it('splits a path into segments', () => {
    const path = $.relative($.absolute('a/b'));
    expect(Path.split(path)).toEqual(['a', 'b']);
  });

  it('joins path segments', () => {
    expect(Path.join(['a', 'b'])).toBe(
      $.relative($.absolute('a/b'))
    );
  });

  it('rebuilds a path with custom split & join functions', () => {
    expect(
      Path.rebuild(
        'a/b',
        (path) => path.split('/'),
        (paths) => paths.join('\\')
      )
    ).toBe('a\\b');
  });

  it('replaces selected path components', () => {
    const filePath = $.absolute('tmp/file.md');
    expect(Path.with(filePath, { name: '.file' })).toBe(
      $.absolute('tmp/.file.md')
    );
    expect(Path.with(filePath, { ext: '.txt' })).toBe(
      $.absolute('tmp/file.txt')
    );
  });
});
