import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()

const targets = [
  'client/src/auth.tsx',
  'client/src/pages/Login.tsx',
  'client/src/pages/Register.tsx',
  'server/src/routes.js',
]

const files = {}

for (const file of targets) {
  const location = path.join(root, file)

  if (!fs.existsSync(location)) {
    console.error('File not found: ' + file)
    console.error('Run this script from the project root.')
    process.exit(1)
  }

  files[file] = fs.readFileSync(location, 'utf8')
}

function replaceRequired(file, pattern, replacement) {
  const original = files[file]

  const updated = original.replace(
    pattern,
    replacement
  )

  if (original === updated) {
    throw new Error(
      'Expected code not found in ' + file +
      '. No files have been changed.'
    )
  }

  files[file] = updated
}

try {

  // ==========================================
  // FRONTEND AUTHENTICATION
  // ==========================================

  replaceRequired(
    'client/src/auth.tsx',
    /,\s*enrollmentCode\?: string/g,
    ''
  )

  replaceRequired(
    'client/src/auth.tsx',
    /,\s*enrollmentCode\b/g,
    ''
  )

  // ==========================================
  // ADMIN LOGIN PAGE
  // ==========================================

  replaceRequired(
    'client/src/pages/Login.tsx',
    /,\s*String\(f\.get\('enrollmentCode'\)\s*\|\|\s*''\)/g,
    ''
  )

  replaceRequired(
    'client/src/pages/Login.tsx',
    /^[ \t]*<IconField[^\r\n]*id="enrollmentCode"[^\r\n]*\/>[ \t]*\r?\n/gm,
    ''
  )

  // ==========================================
  // ADMIN REGISTRATION PAGE
  // ==========================================

  replaceRequired(
    'client/src/pages/Register.tsx',
    /,\s*String\(f\.get\('enrollmentCode'\)\s*\|\|\s*''\)/g,
    ''
  )

  replaceRequired(
    'client/src/pages/Register.tsx',
    /^[ \t]*<IconField[^\r\n]*id="enrollmentCode"[^\r\n]*\/>[ \t]*\r?\n/gm,
    ''
  )

  // ==========================================
  // BACKEND ADMIN AUTHENTICATION
  // ==========================================

  replaceRequired(
    'server/src/routes.js',
    /^import \{ timingSafeEqual, createHash \} from 'node:crypto'\r?\n/m,
    ''
  )

  replaceRequired(
    'server/src/routes.js',
    /\/\/ A deployment-wide enrollment code[\s\S]*?function validEnrollment\(value\) \{[\s\S]*?^\}\r?\n/m,
    ''
  )

  replaceRequired(
    'server/src/routes.js',
    /^[ \t]*if \(!validEnrollment\(req\.body\?\.enrollmentCode\)\)[^\r\n]*\r?\n/gm,
    ''
  )

  // Existing members are automatically activated
  // after their email and password are verified.
  //
  // New administrators are already created with
  // is_admin = true in the existing registration API.

  for (const file of targets) {
    if (/enrollmentCode|validEnrollment|ADMIN_ENROLLMENT_CODE/i.test(files[file])) {
      throw new Error(
        'Enrollment references still exist in ' + file
      )
    }
  }

  // ==========================================
  // BACKUP ORIGINAL FILES
  // ==========================================

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, '-')

  const backup = path.join(
    root,
    'admin-auth-backup-' + timestamp
  )

  for (const file of targets) {
    const source = path.join(root, file)
    const destination = path.join(backup, file)

    fs.mkdirSync(
      path.dirname(destination),
      { recursive: true }
    )

    fs.copyFileSync(source, destination)
  }

  // ==========================================
  // WRITE COMPLETE UPDATED FILES
  // ==========================================

  for (const file of targets) {
    fs.writeFileSync(
      path.join(root, file),
      files[file],
      'utf8'
    )

    console.log('Updated: ' + file)
  }

  console.log('')
  console.log('Admin enrollment code removed successfully.')
  console.log('Normal admin registration enabled.')
  console.log('Normal admin login enabled.')
  console.log('Farmer registration and login retained.')
  console.log('Existing reports and modules retained.')
  console.log('')
  console.log('Original files backed up to:')
  console.log(backup)

} catch (error) {
  console.error('')
  console.error('Update failed: ' + error.message)
  process.exitCode = 1
}