import { expect, test } from 'claude-code/testing'

import { fitId, forksText, isFullscreen, k, resumeCommand, treePrefix, usageText, wrapTitle } from './format'

const ID = '6166e785-7d16-4b80-90b7-2820e52d67bf'

test('token counts shorten as in statusline.sh', () => {
  expect([0, 999, 1000, 84213, 1000000, 1250000].map(k)).toEqual(['0', '999', '1k', '84k', '1M', '1.2M'])
})

test('usage shows zeros before the first response', () => {
  expect(usageText({ tokens: 70123, window: 1000000, percent: 18 })).toBe('70k/1M (18%)')
  expect(usageText({ window: 200000 })).toBe('0/200k (0%)')
})

test('the id is whole only when the row has room for it', () => {
  const rest = '(1) · 0/1M (0%)'
  const full = ID.length + 3 + rest.length
  expect(fitId(ID, rest, full)).toBe(ID)
  expect(fitId(ID, rest, full - 1)).toBe('6166e785')
  expect(fitId(ID, rest, full, '└ ')).toBe('6166e785')
})

test('CLAUDE_CODE_NO_FLICKER wins over the tui setting', () => {
  expect(isFullscreen('fullscreen', undefined)).toBe(true)
  expect(isFullscreen('default', undefined)).toBe(false)
  expect(isFullscreen(undefined, undefined)).toBe(false)
  expect(isFullscreen('fullscreen', '0')).toBe(false)
  expect(isFullscreen('default', '1')).toBe(true)
})

test('the resume command quotes a folder that needs it', () => {
  expect(resumeCommand('x', '/home/me/app-1')).toBe('cd /home/me/app-1 && claude --resume x')
  expect(resumeCommand('x', "/a b/it's")).toBe("cd '/a b/it'\\''s' && claude --resume x")
  expect(resumeCommand('x', null)).toBe('claude --resume x')
})

test('one fork is singular', () => {
  expect([1, 2].map(forksText)).toEqual(['1 fork', '2 forks'])
})

test('a title takes at most two lines, cut with an ellipsis', () => {
  expect(wrapTitle('one\n line', 20)).toEqual(['one line'])
  expect(wrapTitle('abcd', 4)).toEqual(['abcd'])
  expect(wrapTitle('one two three', 7)).toEqual(['one two', 'three'])
  expect(wrapTitle('one two three four', 9)).toEqual(['one two', 'three fo…'])
  expect(wrapTitle('abcdefghij', 4)).toEqual(['abcd', 'efg…'])
  expect(wrapTitle('', 4)).toEqual([''])
})

test('tree lines continue only past a session that another follows', () => {
  expect(treePrefix([], true)).toBe('')
  expect(treePrefix([false], false)).toBe('├ ')
  expect(treePrefix([false, true], true)).toBe('│ └ ')
  expect(treePrefix([false, false], true)).toBe('  └ ')
})

test('below its first line, a row keeps only the lines that go on', () => {
  expect(treePrefix([], true, false)).toBe('')
  expect(treePrefix([false], false, false)).toBe('│ ')
  expect(treePrefix([false, true], true, false)).toBe('│   ')
})
