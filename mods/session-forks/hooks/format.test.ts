import { expect, test } from 'claude-code/testing'

import { fitId, isFullscreen, k, usageText } from './format'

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
