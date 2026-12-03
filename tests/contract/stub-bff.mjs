// Minimal local stand-in for the BFF so contract tests run without a backend.
// In CI, set BFF_BASE_URL to a real BFF (for example the dev environment)
// to verify the actual service honours the contract.
import { createServer } from 'node:http'

const port = Number(process.env.STUB_BFF_PORT || 4010)

const routes = {
  'GET /api/v1/cover-assumptions': () => [
    200,
    {
      currency: 'AUD',
      educationPerChild: 60000,
      defaultYearsToReplace: 10,
      updatedAt: '2026-11-01T00:00:00Z',
    },
  ],
  'GET /health': () => [200, { status: 'ok' }],
}

createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  const handler = routes[`${req.method} ${path}`]
  const [status, body] = handler
    ? handler()
    : [404, { error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${path}` } }]
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}).listen(port, '127.0.0.1', () => console.log(`Stub BFF on http://127.0.0.1:${port}`))
