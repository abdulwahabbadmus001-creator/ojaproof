import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const srcDir = path.join(rootDir, 'src')
const contentDir = path.join(srcDir, 'content')

const LOCALES = ['en', 'pcm', 'yo', 'ha', 'ig']
const NAMESPACES = [
  'common',
  'auth',
  'receipt',
  'send',
  'history',
  'customers',
  'reports',
  'settings',
  'privacy',
  'terms',
  'faq',
  'errors',
  'verify',
  'landing',
]

const violations = []

function addViolation(relPath, lineNum, detail) {
  violations.push(`[audit-i18n] ${relPath}:${lineNum} -> ${detail}`)
}

// 1. Validate all locale JSON files and load English bundle
const enBundle = {}

for (const locale of LOCALES) {
  for (const ns of NAMESPACES) {
    const filePath = path.join(contentDir, locale, `${ns}.json`)
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/')
    if (!fs.existsSync(filePath)) {
      addViolation(relPath, 1, `Missing locale file: ${relPath}`)
      continue
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        addViolation(relPath, 1, `Locale file must be a JSON object: ${relPath}`)
      } else if (locale === 'en') {
        enBundle[ns] = parsed
      }
    } catch (err) {
      addViolation(relPath, 1, `Invalid JSON in ${relPath}: ${err.message}`)
    }
  }
}

function lookupNode(bundle, dottedKey) {
  const parts = dottedKey.split('.')
  let cur = bundle
  for (const part of parts) {
    if (typeof cur !== 'object' || cur === null || !(part in cur)) {
      return undefined
    }
    cur = cur[part]
  }
  return cur
}

function isValidTranslationLeaf(node) {
  if (typeof node === 'string') return node.trim().length > 0
  if (typeof node === 'object' && node !== null && !Array.isArray(node)) {
    return typeof node.one === 'string' && typeof node.other === 'string'
  }
  return false
}

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkFiles(fullPath, out)
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(fullPath)
    }
  }
  return out
}

const KNOWN_TEMPLATE_ENUMS = {
  'receipt.recordTypes.': ['sale', 'purchase', 'service', 'transfer'],
  'receipt.paymentMethods.': ['cash', 'transfer', 'pos', 'credit'],
  'auth.register.languages.': ['en', 'pcm', 'yo', 'ha', 'ig'],
  'landing.recordTypes.': [
    'sale',
    'saleBody',
    'purchase',
    'purchaseBody',
    'service',
    'serviceBody',
    'transfer',
    'transferBody',
  ],
}

for (const absPath of walkFiles(srcDir)) {
  const relPath = path.relative(rootDir, absPath).replace(/\\/g, '/')
  const content = fs.readFileSync(absPath, 'utf8')
  const sourceFile = ts.createSourceFile(
    relPath,
    content,
    ts.ScriptTarget.Latest,
    true,
    relPath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )

  function visit(node) {
    // Check t('...') calls
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 't' &&
      node.arguments.length > 0
    ) {
      const firstArg = node.arguments[0]
      const { line } = sourceFile.getLineAndCharacterOfPosition(firstArg.getStart(sourceFile))
      if (ts.isStringLiteral(firstArg) || ts.isNoSubstitutionTemplateLiteral(firstArg)) {
        const key = firstArg.text
        const resolved = lookupNode(enBundle, key)
        if (!isValidTranslationLeaf(resolved)) {
          addViolation(relPath, line + 1, `Missing or non-leaf translation key: "${key}"`)
        }
      } else if (ts.isTemplateExpression(firstArg)) {
        const headText = firstArg.head.text
        const expandValues = KNOWN_TEMPLATE_ENUMS[headText]
        if (expandValues) {
          for (const val of expandValues) {
            const fullKey = `${headText}${val}`
            if (!isValidTranslationLeaf(lookupNode(enBundle, fullKey))) {
              addViolation(relPath, line + 1, `Missing template translation key: "${fullKey}"`)
            }
          }
        } else {
          const cleanPrefix = headText.replace(/\.$/, '')
          if (cleanPrefix && lookupNode(enBundle, cleanPrefix) === undefined) {
            addViolation(relPath, line + 1, `Missing template prefix in en bundle: "${cleanPrefix}"`)
          }
        }
      }
    }

    // Check static *Key properties in constants.ts (e.g. purposeKey, typeKey, durationKey)
    if (
      relPath === 'src/config/constants.ts' &&
      ts.isPropertyAssignment(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text.endsWith('Key') &&
      ts.isStringLiteral(node.initializer)
    ) {
      const subKey = node.initializer.text
      const fullKey = subKey.startsWith('disclosure.') ? `privacy.${subKey}` : subKey
      const { line } = sourceFile.getLineAndCharacterOfPosition(node.initializer.getStart(sourceFile))
      if (!isValidTranslationLeaf(lookupNode(enBundle, fullKey))) {
        addViolation(relPath, line + 1, `Missing constant translation key: "${fullKey}"`)
      }
    }

    // Check static greeting key literals in greeting.ts
    if (
      relPath === 'src/modules/proof/utils/greeting.ts' &&
      ts.isStringLiteral(node) &&
      node.text.startsWith('common.greeting.')
    ) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile))
      if (!isValidTranslationLeaf(lookupNode(enBundle, node.text))) {
        addViolation(relPath, line + 1, `Missing greeting translation key: "${node.text}"`)
      }
    }

    // Check FAQ_IDS entries in constants.ts exist in src/content/en/faq.json
    if (
      relPath === 'src/config/constants.ts' &&
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'FAQ_IDS' &&
      node.initializer
    ) {
      const objExpr = ts.isAsExpression(node.initializer)
        ? node.initializer.expression
        : node.initializer
      if (ts.isObjectLiteralExpression(objExpr)) {
        const faqItems = Array.isArray(enBundle.faq?.items) ? enBundle.faq.items : []
        for (const prop of objExpr.properties) {
          if (ts.isPropertyAssignment(prop) && ts.isStringLiteral(prop.initializer)) {
            const faqId = prop.initializer.text
            const { line } = sourceFile.getLineAndCharacterOfPosition(
              prop.initializer.getStart(sourceFile),
            )
            const matched = faqItems.find((item) => item && item.id === faqId)
            if (
              !matched ||
              typeof matched.question !== 'string' ||
              !matched.question.trim() ||
              typeof matched.answer !== 'string' ||
              !matched.answer.trim()
            ) {
              addViolation(relPath, line + 1, `Missing or incomplete FAQ entry in faq.json: "${faqId}"`)
            }
          }
        }
      }
    }

    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
}

const REQUIRED_STATIC_KEYS = [
  'verify.issuerDisclosure',
  'landing.trust.issuerDisclosure',
]

for (const reqKey of REQUIRED_STATIC_KEYS) {
  if (!isValidTranslationLeaf(lookupNode(enBundle, reqKey))) {
    addViolation('src/content/en', 1, `Missing required translation key: "${reqKey}"`)
  }
}

if (violations.length > 0) {
  process.stderr.write(`\n[audit-i18n] FAILED with ${violations.length} missing key(s):\n`)
  for (const v of violations) {
    process.stderr.write(`  - ${v}\n`)
  }
  process.exit(1)
}

process.stdout.write('[audit-i18n] PASSED: All translation keys and locale JSON files are valid.\n')
