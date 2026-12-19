import assert from 'node:assert/strict';
import test from 'node:test';
import { countWords, limitWords } from '../js/word-limit.mjs';

const words = count => Array.from({ length: count }, (_, index) => `word${index + 1}`).join(' ');

test('counts empty, multiline, and ordinary content consistently', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('one\n\n two\tthree'), 3);
  assert.equal(countWords(words(100)), 100);
  assert.equal(countWords(words(299)), 299);
  assert.equal(countWords(words(300)), 300);
});

test('does not change content at or below the word limit', () => {
  const formatted = '# Heading\n\nFirst paragraph.\n\nSecond paragraph with two lines.\nStill second paragraph.';
  assert.equal(limitWords(formatted, 300), formatted);
  assert.equal(limitWords(words(300), 300), words(300));
});

test('removes only the disallowed word and preserves existing formatting', () => {
  const formatted = `${words(299)}\n\nword300\n\nword301`;
  const limited = limitWords(formatted, 300);
  assert.equal(countWords(limited), 300);
  assert.equal(limited, `${words(299)}\n\nword300\n\n`);
});

test('limits pasted 301-word content without flattening paragraph structure', () => {
  const pasted = `# Experience\n\n${words(150)}\n\n${words(150)}\n\nextra`;
  const limited = limitWords(pasted, 300);
  assert.equal(countWords(limited), 300);
  assert.ok(limited.includes('# Experience\n\n'));
  assert.ok(limited.includes('\n\n'));
});
