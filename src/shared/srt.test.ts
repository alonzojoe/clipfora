import { expect, test } from 'vitest'
import { parseSrt } from './srt'

test('parseSrt reads times and joins multi-line text', () => {
  const srt =
    '1\n00:00:00,000 --> 00:00:03,920\n Posting every day\nalmost killed it.\n\n2\n01:02:03,500 --> 01:02:05,000\nNext\n'
  expect(parseSrt(srt)).toEqual([
    { start: 0, end: 3.92, text: 'Posting every day almost killed it.' },
    { start: 3723.5, end: 3725, text: 'Next' }
  ])
})

test('parseSrt accepts Windows line ends and dots in times', () => {
  expect(parseSrt('1\r\n00:00:01.250 --> 00:00:02.000\r\nHi\r\n')).toEqual([
    { start: 1.25, end: 2, text: 'Hi' }
  ])
})

test('parseSrt skips broken, empty and backwards blocks', () => {
  const srt =
    'garbage\n\n1\n00:00:01,000 --> 00:00:02,000\n\n\n2\n00:00:05,000 --> 00:00:04,000\nBackwards\n\n3\n00:00:0'
  expect(parseSrt(srt)).toEqual([])
  expect(parseSrt('')).toEqual([])
})
