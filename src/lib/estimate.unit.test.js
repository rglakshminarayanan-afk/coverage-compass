import { describe, expect, it } from 'vitest'
import { DEFAULTS, estimateCover } from './estimate.js'

describe('estimateCover', () => {
  it('adds income replacement, debts and education into the need', () => {
    const r = estimateCover(DEFAULTS)
    expect(r.parts).toEqual({ income: 950000, debts: 450000, education: 120000 })
    expect(r.need).toBe(1520000)
    expect(r.have).toBe(290000)
    expect(r.gap).toBe(1230000)
  })

  it('never returns a negative gap', () => {
    const r = estimateCover({ ...DEFAULTS, existingCover: '5000000' })
    expect(r.gap).toBe(0)
  })

  it('treats empty and negative inputs as zero', () => {
    const r = estimateCover({ income: '', years: '-3', debts: 'abc', children: '0' })
    expect(r.need).toBe(0)
    expect(r.gap).toBe(0)
  })
})
