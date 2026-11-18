import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

function loadDotEnvFile(filePath) {
  if (!existsSync(filePath)) return {}
  const content = readFileSync(filePath, 'utf8')
  const result = {}
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIdx = line.indexOf('=')
    if (eqIdx <= 0) continue
    const key = line.slice(0, eqIdx).trim()
    const value = line.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '')
    result[key] = value
  }
  return result
}

const rootDir = process.cwd()
const isProductionCI =
  process.env.NODE_ENV === 'production' ||
  process.env.CI === 'true' ||
  process.env.NETLIFY === 'true'

const dotEnv = isProductionCI ? {} : {
  ...loadDotEnvFile(resolve(rootDir, '.env')),
  ...loadDotEnvFile(resolve(rootDir, '.env.local')),
}

const rawTarget = (process.env.API_PROXY_TARGET ?? dotEnv.API_PROXY_TARGET ?? '').trim()

if (!rawTarget) {
  process.stderr.write(
    'ERROR: Missing required environment variable API_PROXY_TARGET.\n' +
      'Set API_PROXY_TARGET to your backend origin before building so public/_redirects can be generated.\n',
  )
  process.exit(1)
}

const normalizedTarget = rawTarget.replace(/\/+$/, '')
const redirectsContent = [
  `/api/* ${normalizedTarget}/api/:splat 200`,
  '/* /index.html 200',
  '',
].join('\n')

const targetPath = resolve(rootDir, 'public', '_redirects')
writeFileSync(targetPath, redirectsContent, 'utf8')
