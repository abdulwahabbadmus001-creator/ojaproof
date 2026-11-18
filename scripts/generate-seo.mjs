import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function readEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {}
  const parsed = {}
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const separator = line.indexOf('=')
    if (separator <= 0) continue
    parsed[line.slice(0, separator).trim()] = line
      .slice(separator + 1)
      .trim()
      .replace(/^['"]|['"]$/g, '')
  }
  return parsed
}

const isProduction = process.env.NODE_ENV === 'production' || process.env.CI === 'true'
const localEnv = isProduction
  ? {}
  : {
      ...readEnvFile(path.join(rootDir, '.env.example')),
      ...readEnvFile(path.join(rootDir, '.env')),
      ...readEnvFile(path.join(rootDir, '.env.local')),
    }
const rawBaseUrl = (process.env.VITE_PUBLIC_BASE_URL ?? localEnv.VITE_PUBLIC_BASE_URL ?? '').trim()
if (!rawBaseUrl) {
  process.stderr.write('ERROR: VITE_PUBLIC_BASE_URL is required to generate SEO files.\n')
  process.exit(1)
}

let baseUrl
try {
  baseUrl = new URL(rawBaseUrl).toString().replace(/\/+$/, '')
} catch {
  process.stderr.write('ERROR: VITE_PUBLIC_BASE_URL must be an absolute URL.\n')
  process.exit(1)
}

const constantsSource = fs.readFileSync(path.join(rootDir, 'src/config/constants.ts'), 'utf8')
const routesMatch = constantsSource.match(/export const ROUTES = \{([\s\S]*?)\} as const/)
if (!routesMatch) throw new Error('Unable to find ROUTES in src/config/constants.ts')
const routesSource = routesMatch[1]

function routeFromConstants(name) {
  const match = routesSource.match(new RegExp(`\\b${name}:\\s*'([^']+)'`))
  if (!match) throw new Error(`Missing route constant: ${name}`)
  return match[1]
}

function xmlEscape(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

const publicDir = path.join(rootDir, 'public')
const appRouteNames = [
  'LOGIN',
  'REGISTER',
  'WELCOME',
  'NEW_RECEIPT',
  'RECEIPT_DETAIL',
  'HISTORY',
  'CUSTOMERS',
  'CUSTOMER_DETAIL',
  'MORE',
  'BUSINESS',
  'REPORTS',
  'SETTINGS',
  'FAQ',
]
const disallowed = new Set(['/v/'])
for (const name of appRouteNames) {
  const route = routeFromConstants(name)
  const normalizedRoute = route.endsWith('/:id') ? `${route.slice(0, -4)}/` : route
  disallowed.add(normalizedRoute)
  if (name === 'MORE') disallowed.add(`${normalizedRoute}/`)
}
const robots = [
  'User-agent: *',
  'Allow: /',
  `Allow: ${routeFromConstants('PRIVACY')}`,
  `Allow: ${routeFromConstants('TERMS')}`,
  ...Array.from(disallowed, (route) => `Disallow: ${route}`),
  `Sitemap: ${baseUrl}/sitemap.xml`,
  '',
].join('\n')
fs.writeFileSync(path.join(publicDir, 'robots.txt'), robots, 'utf8')

const policyPaths = [routeFromConstants('PRIVACY'), routeFromConstants('TERMS')]
const sitemapPaths = ['/', ...policyPaths]
const lastModified = new Date().toISOString().slice(0, 10)
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...sitemapPaths.map(
    (route) =>
      `  <url><loc>${xmlEscape(`${baseUrl}${route === '/' ? '/' : route}`)}</loc><lastmod>${lastModified}</lastmod></url>`,
  ),
  '</urlset>',
  '',
].join('\n')
fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemap, 'utf8')

const landing = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'src/content/en/landing.json'), 'utf8'),
)
const common = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'src/content/en/common.json'), 'utf8'),
)
const appName = (process.env.VITE_APP_NAME ?? localEnv.VITE_APP_NAME ?? common.appName).trim()
const title = landing.meta.title.replaceAll('{{appName}}', appName)
const description = landing.meta.description.replaceAll('{{appName}}', appName)
const theme = fs.readFileSync(path.join(rootDir, 'src/config/theme.css'), 'utf8')
function themeToken(name) {
  const match = theme.match(new RegExp(`${name}:\\s*([^;]+);`))
  if (!match) throw new Error(`Missing theme token: ${name}`)
  return match[1].trim()
}
function svgEscape(value) {
  return xmlEscape(value)
}
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">',
  `<rect width="1200" height="630" fill="${themeToken('--background')}"/>`,
  `<circle cx="1020" cy="90" r="290" fill="${themeToken('--green-soft')}"/>`,
  `<rect x="70" y="70" width="1060" height="490" rx="42" fill="${themeToken('--surface-solid')}" stroke="${themeToken('--surface-border')}" stroke-width="2"/>`,
  `<rect x="120" y="122" width="70" height="70" rx="20" fill="${themeToken('--green')}"/>`,
  `<path d="m140 158 12 12 24-28" fill="none" stroke="${themeToken('--on-primary')}" stroke-linecap="round" stroke-linejoin="round" stroke-width="8"/>`,
  `<text x="220" y="169" fill="${themeToken('--text')}" font-family="Arial,sans-serif" font-size="29" font-weight="700">${svgEscape(appName)}</text>`,
  `<text x="120" y="310" fill="${themeToken('--text')}" font-family="Arial,sans-serif" font-size="74" font-weight="700">${svgEscape(title.replace(` | ${appName}`, ''))}</text>`,
  `<text x="124" y="380" fill="${themeToken('--muted')}" font-family="Arial,sans-serif" font-size="27">${svgEscape(description.slice(0, 72))}</text>`,
  `<text x="124" y="486" fill="${themeToken('--green')}" font-family="Arial,sans-serif" font-size="22" font-weight="700">${svgEscape(landing.hero.eyebrow)}</text>`,
  '</svg>',
].join('')
const svgPath = path.join(publicDir, 'og-image.svg')
fs.writeFileSync(svgPath, svg, 'utf8')

try {
  const { default: sharp } = await import('sharp')
  await sharp(Buffer.from(svg)).png().resize(1200, 630).toFile(path.join(publicDir, 'og-image.png'))
  process.stdout.write('[generate-seo] Generated robots.txt, sitemap.xml, and 1200x630 og-image.png.\n')
} catch (error) {
  if (error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
  process.stdout.write('[generate-seo] Generated robots.txt and sitemap.xml; sharp is unavailable, so only og-image.svg was generated.\n')
}
