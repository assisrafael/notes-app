import { describe, expect, it } from 'vitest';
import { buildIndex, SearchIndex } from './index';

const note = (id: string, title: string, body = '', tags: string[] = []) => ({
  id,
  title,
  body,
  tags,
});

describe('SearchIndex', () => {
  it('ranks a title match above a body match', () => {
    const idx = buildIndex([
      note('body', 'Groceries', 'remember the pineapple'),
      note('title', 'Pineapple', 'fruit'),
    ]);
    expect(idx.search('pineapple')).toEqual(['title', 'body']);
  });

  it('matches tags', () => {
    const idx = buildIndex([note('a', 'One', 'text', ['recipes', 'dinner']), note('b', 'Two')]);
    expect(idx.search('dinner')).toEqual(['a']);
  });

  it('matches prefixes', () => {
    const idx = buildIndex([note('a', 'Meeting notes')]);
    expect(idx.search('meet')).toEqual(['a']);
  });

  it('matches fuzzily', () => {
    const idx = buildIndex([note('a', 'Meeting notes')]);
    expect(idx.search('metting')).toEqual(['a']);
  });

  it('returns nothing for blank or unmatched queries', () => {
    const idx = buildIndex([note('a', 'Hello')]);
    expect(idx.search('  ')).toEqual([]);
    expect(idx.search('zzzzzzzz')).toEqual([]);
  });

  it('adds, updates and removes notes', () => {
    const idx = new SearchIndex();
    idx.add(note('a', 'Alpha'));
    expect(idx.search('alpha')).toEqual(['a']);

    idx.update(note('a', 'Beta'));
    expect(idx.search('alpha')).toEqual([]);
    expect(idx.search('beta')).toEqual(['a']);
    expect(idx.size).toBe(1);

    idx.remove('a');
    expect(idx.search('beta')).toEqual([]);
    expect(idx.size).toBe(0);
    expect(() => idx.remove('missing')).not.toThrow();
  });

  it('replaces on add with an existing id', () => {
    const idx = buildIndex([note('a', 'Old')]);
    idx.add(note('a', 'New'));
    expect(idx.search('old')).toEqual([]);
    expect(idx.search('new')).toEqual(['a']);
  });
});
