import { describe, expect, it } from 'vitest'

import { formatDate, formatTime, formatTimeRange, groupByDate } from './format'

describe('formatTime', () => {
  it.each([
    ['09:00:00', '9:00 AM'],
    ['12:00:00', '12:00 PM'],
    ['17:30:00', '5:30 PM'],
    ['00:00:00', '12:00 AM'],
    ['23:45:00', '11:45 PM'],
  ])('renders %s as %s', (input, expected) => {
    expect(formatTime(input)).toBe(expected)
  })

  it('formats a range', () => {
    expect(formatTimeRange('17:00:00', '22:00:00')).toBe('5:00 PM – 10:00 PM')
  })
})

describe('formatDate', () => {
  it('names the weekday and day of month', () => {
    expect(formatDate('2026-08-11')).toContain('August 11')
  })

  it('does not shift the date in timezones behind UTC', () => {
    // Parsing "2026-08-11" as local midnight and formatting in UTC would land
    // on the 10th west of the meridian; this must stay on the 11th everywhere.
    expect(formatDate('2026-08-11')).toContain('11')
    expect(formatDate('2026-01-01')).toContain('January 1')
  })
})

describe('groupByDate', () => {
  it('groups consecutive dates while preserving order', () => {
    const shifts = [
      { date: '2026-08-10', id: 1 },
      { date: '2026-08-10', id: 2 },
      { date: '2026-08-11', id: 3 },
    ]

    expect(groupByDate(shifts)).toEqual([
      ['2026-08-10', [shifts[0], shifts[1]]],
      ['2026-08-11', [shifts[2]]],
    ])
  })

  it('returns nothing for an empty list', () => {
    expect(groupByDate([])).toEqual([])
  })
})
