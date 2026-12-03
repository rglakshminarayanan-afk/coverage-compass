import { expect, test } from '@playwright/test'
import Ajv from 'ajv'
import { readFileSync } from 'node:fs'

const load = (name) => JSON.parse(readFileSync(new URL(`./schemas/${name}`, import.meta.url)))
const ajv = new Ajv({ allErrors: true })
const validateAssumptions = ajv.compile(load('cover-assumptions.schema.json'))
const validateError = ajv.compile(load('error.schema.json'))

const expectValid = (validate, body) => {
  const ok = validate(body)
  expect(ok, ajv.errorsText(validate.errors)).toBe(true)
}

test.describe('BFF contract: cover assumptions', () => {
  test('GET /api/v1/cover-assumptions returns the shape the SPA depends on', async ({
    request,
  }) => {
    const res = await request.get('/api/v1/cover-assumptions')
    expect(res.status()).toBe(200)
    expect(res.headers()['content-type']).toContain('application/json')
    expectValid(validateAssumptions, await res.json())
  })

  test('unknown routes return the standard error envelope', async ({ request }) => {
    const res = await request.get('/api/v1/does-not-exist')
    expect(res.status()).toBe(404)
    expectValid(validateError, await res.json())
  })
})
