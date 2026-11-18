import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const srcDir = path.join(rootDir, 'src')
const allowlistPath = path.join(__dirname, 'audit-allowlist.json')

const allowlist = JSON.parse(fs.readFileSync(allowlistPath, 'utf8'))

function isAllowlisted(category, relPath) {
  const list = allowlist[category] ?? []
  return list.some((entry) => entry.file === relPath && Boolean(entry.reason?.trim()))
}

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkFiles(fullPath, out)
    } else {
      out.push(fullPath)
    }
  }
  return out
}

const violations = []

function addViolation(category, relPath, lineNum, detail) {
  violations.push(`[${category}] ${relPath}:${lineNum} -> ${detail}`)
}

const allSrcFiles = walkFiles(srcDir)

const URL_REGEX = /\bhttps?:\/\/[^\s"'`)]+/g
const HEX_COLOR_REGEX = /#[0-9a-fA-F]{3,8}\b/g
const RGB_COLOR_REGEX = /\brgba?\s*\(/g
const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g
const STORAGE_KEY_CALL_REGEX =
  /\b(?:localStorage|sessionStorage)\.(?:getItem|setItem|removeItem)\s*\(\s*['"`]([^'"`]+)['"`]/g
const RAW_SETTING_KEY_REGEX =
  /\b(?:getSetting|saveSetting)\s*\(\s*['"`]([^'"`]+)['"`]/g

for (const absPath of allSrcFiles) {
  const relPath = path.relative(rootDir, absPath).replace(/\\/g, '/')
  if (/\.(png|jpg|jpeg|webp|ico|woff2?)$/i.test(relPath)) {
    continue
  }
  const content = fs.readFileSync(absPath, 'utf8')
  const lines = content.split(/\r?\n/)

  const isInConfig = relPath.startsWith('src/config/')
  const isInContent = relPath.startsWith('src/content/')
  const isLandingModule = relPath.startsWith('src/modules/landing/')
  const isThemeCss = relPath === 'src/config/theme.css'
  const isConstantsTs = relPath === 'src/config/constants.ts'

  lines.forEach((line, idx) => {
    const lineNum = idx + 1
    const trimmed = line.trim()
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
      return
    }

    // 1. Check URLs outside src/config/ and src/content/
    if (!isInConfig && !isInContent && (isLandingModule || !isAllowlisted('urls', relPath))) {
      const urlMatches = line.match(URL_REGEX)
      if (urlMatches) {
        addViolation('URL', relPath, lineNum, `Hardcoded URL found: ${urlMatches.join(', ')}`)
      }
    }

    // 2. Check Hex / RGB colors outside src/config/theme.css
    if (!isThemeCss && !isInContent && (isLandingModule || !isAllowlisted('hexColors', relPath))) {
      const hexMatches = line.match(HEX_COLOR_REGEX)
      if (hexMatches) {
        addViolation('COLOR', relPath, lineNum, `Hex color outside theme.css: ${hexMatches.join(', ')}`)
      }
      const rgbMatches = line.match(RGB_COLOR_REGEX)
      if (rgbMatches) {
        addViolation('COLOR', relPath, lineNum, `RGB/RGBA color outside theme.css: ${rgbMatches.join(', ')}`)
      }
    }

    // 3. Check Email addresses outside src/config/ and src/content/
    if (!isInConfig && !isInContent && (isLandingModule || !isAllowlisted('emails', relPath))) {
      const emailMatches = line.match(EMAIL_REGEX)
      if (emailMatches) {
        addViolation('EMAIL', relPath, lineNum, `Hardcoded email found: ${emailMatches.join(', ')}`)
      }
    }

    // 4. Check Storage keys outside src/config/constants.ts
    if (!isConstantsTs && !isInContent && (isLandingModule || !isAllowlisted('storageKeys', relPath))) {
      let match
      STORAGE_KEY_CALL_REGEX.lastIndex = 0
      while ((match = STORAGE_KEY_CALL_REGEX.exec(line)) !== null) {
        addViolation('STORAGE_KEY', relPath, lineNum, `Literal web storage key: '${match[1]}'`)
      }
      RAW_SETTING_KEY_REGEX.lastIndex = 0
      while ((match = RAW_SETTING_KEY_REGEX.exec(line)) !== null) {
        addViolation('STORAGE_KEY', relPath, lineNum, `Literal setting key: '${match[1]}'`)
      }
    }
  })

  // 5. Check user-facing JSX text in .tsx files outside src/content/ using TypeScript AST
  if (
    relPath.endsWith('.tsx') &&
    !isInContent &&
    (isLandingModule || !isAllowlisted('jsxText', relPath))
  ) {
    const sourceFile = ts.createSourceFile(
      relPath,
      content,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    )

    function visit(node) {
      if (node.kind === ts.SyntaxKind.JsxText) {
        const rawText = node.getText(sourceFile).trim()
        if (rawText.length > 0) {
          const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile))
          addViolation('JSX_TEXT', relPath, line + 1, `Hardcoded JSX text node: "${rawText}"`)
        }
      }
      ts.forEachChild(node, visit)
    }

    visit(sourceFile)
  }
}

// 6. Check index.html for external URLs
const indexHtmlPath = path.join(rootDir, 'index.html')
if (fs.existsSync(indexHtmlPath)) {
  const htmlLines = fs.readFileSync(indexHtmlPath, 'utf8').split(/\r?\n/)
  htmlLines.forEach((line, idx) => {
    const urlMatches = line.match(URL_REGEX)
    if (urlMatches) {
      addViolation('EXTERNAL_ASSET', 'index.html', idx + 1, `External URL in index.html: ${urlMatches.join(', ')}`)
    }
  })
}

if (violations.length > 0) {
  process.stderr.write(`\n[audit-hardcoded] FAILED with ${violations.length} violation(s):\n`)
  for (const v of violations) {
    process.stderr.write(`  - ${v}\n`)
  }
  process.exit(1)
}

process.stdout.write('[audit-hardcoded] PASSED: Zero hardcoded URLs, colors, JSX strings, storage keys, or emails found.\n')
