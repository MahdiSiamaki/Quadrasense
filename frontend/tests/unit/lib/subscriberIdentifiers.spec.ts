import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/*
  The repository is public, so no subscriber's number, SIM or handset is written in it in full (the owner,
  2026-12-21). Documents mask them as the product masks them when masking is on - `914*****10`,
  `43211******1332`, `35446411******` - and tests use stand-ins of the same shape whose own digits are plainly
  made up: a run like 1234 or 4321, or one digit four times. Until 2026-12-21 six documents, ten test files,
  two comments and four scripts quoted real ones.

  A value is read as real when it has an identifier's shape and its digits are not plainly made up. An IMSI's
  MCC+MNC, 43211, is left out of that test: it is the same on every SIM, and it reads 4321.
*/

const ROOT = '..'

/** Applied migrations are checksummed, and the migrator refuses one whose text changed (Sqm.Migrator, Program.cs). */
const UNCHANGEABLE = new Set([
  // Five IMSIs in a benchmark comment. Masked in ADR-008, which quotes the same table.
  'db/analytics/migrations/018_imsi_search.sql',
])

/** Values with an identifier's shape that belong to no subscriber. */
const NOT_A_SUBSCRIBER = new Map([
  ['49015420323751', 'the IMEI every reference uses as its example, 49-015420-323751-8'],
  ['490154203237518', 'the same, with its check digit'],
  ['490154203237510', 'the same, with a wrong check digit'],
  ['490154203237517', 'the same, with a wrong check digit'],
  ['4901542032375112', 'the same as an IMEISV, software version 12'],
  ['35004012000111', 'a handset of a test fixture, one of a pair'],
  ['35004012000112', 'a handset of a test fixture, one of a pair'],
  ['0011223344556677', 'a key of a test fixture, not an IMEI'],
  ['77182936451729', "this file's own example: reporting body 77, which GSMA never had"],
])

const TEXT = /\.(cs|csproj|ts|vue|js|mjs|cjs|json|md|sql|py|sh|ps1|ya?ml|txt|html|css|toml|conf|ini|xml|http)$/
const SKIP = new Set(['.git', 'node_modules', 'bin', 'obj', 'dist', 'coverage', 'TestResults', '.private', '.vs', '.idea', '.venv', '__pycache__'])

/** The tracked files where git is at hand; otherwise every text file, as in the pipeline's checkout. */
function files(): string[] {
  try {
    return execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 })
      .split('\0').filter(f => TEXT.test(f))
  } catch {
    const found: string[] = []
    const walk = (directory: string) => {
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        if (entry.isDirectory() && !SKIP.has(entry.name)) walk(join(directory, entry.name))
        else if (entry.isFile() && TEXT.test(entry.name)) found.push(relative(ROOT, join(directory, entry.name)).replaceAll('\\', '/'))
      }
    }
    walk(ROOT)
    return found
  }
}

/** One digit four times, or four in a row up or down. */
export function madeUp(digits: string): boolean {
  if (/(\d)\1{3}/.test(digits)) return true
  for (let i = 0; i + 3 < digits.length; i++) {
    const step = digits.charCodeAt(i + 1) - digits.charCodeAt(i)
    if (Math.abs(step) === 1 && digits.charCodeAt(i + 2) - digits.charCodeAt(i + 1) === step
      && digits.charCodeAt(i + 3) - digits.charCodeAt(i + 2) === step) return true
  }
  return false
}

/** The digits that must look made up, or null when the value has no identifier's shape. */
export function ownDigits(digits: string): string | null {
  if (/^43211\d{10,12}$/.test(digits)) return digits.slice(5) // IMSI, and its 16- and 17-digit anomalies
  const number = /^(?:0|98)?(9\d{9})$/.exec(digits) // MSISDN, stored or as dialled
  if (number) return number[1]!
  if (/^8998\d{15,16}$/.test(digits)) return digits // ICCID
  if (/^\d{14,16}$/.test(digits) && !/^(19|20)/.test(digits)) return digits // IMEI; 19 and 20 start dates
  return null
}

// Digits on their own, grouped the way a number or a SIM is shown - 0912 123 4567, 432 11 9990012345 - or
// grouped in threes as a numeric literal: 432_119_990_012_345UL.
const VALUE = /(?<![\w.])(?:0?9\d{2}[ .-]\d{3}[ .-]\d{4}|432[ .-]\d{2}[ .-]\d{10}|\d{1,3}(?:_\d{3}){3,6}|\d{10,20})(?![\d])/g

export function values(text: string): string[] {
  return [...text.matchAll(VALUE)].map(match => match[0].replace(/[ ._-]/g, ''))
}

export function looksReal(digits: string): boolean {
  const own = ownDigits(digits)
  return own !== null && !madeUp(own)
}

export function realLooking(text: string): string[] {
  return values(text).filter(digits => looksReal(digits) && !NOT_A_SUBSCRIBER.has(digits))
}

describe('subscriber identifiers in a public repository', () => {
  it('reads an identifier in every form it is written', () => {
    expect(values('0912 123 4567, 432 11 9990012345, 432.11.9990012345, 432_119_990_012_345UL, 9121234567'))
      .toEqual(['09121234567', '432119990012345', '432119990012345', '432119990012345', '9121234567'])
  })

  it('tells made-up digits from others', () => {
    expect(['1234', '4321', '7777', '90123', '98765'].every(madeUp)).toBe(true)
    expect(['7391', '3991', '3008', '1357'].some(madeUp)).toBe(false)
  })

  it('reads a value as real when its shape is an identifier and its digits are not made up', () => {
    // An IMEI of reporting body 77, which GSMA never had: shaped like a handset, and nobody's.
    expect(looksReal('77182936451729')).toBe(true)
    expect(realLooking('9121234567 0912 123 4567 432119990012345 4321121199123456 35048117123456')).toEqual([])
    expect(realLooking('914*****10 43211******2345 35446411****** 4321199900 20261021153000 1,385 ms')).toEqual([])
  })

  it('is in no tracked file', () => {
    const offenders: string[] = []
    for (const file of files()) {
      if (UNCHANGEABLE.has(file) || statSync(join(ROOT, file)).size > 4 << 20) continue
      const values = realLooking(readFileSync(join(ROOT, file), 'utf8'))
      if (values.length) offenders.push(`${file}: ${values.length} (first ending ${values[0]!.slice(-4)})`)
    }
    expect(offenders).toEqual([])
  })
})
