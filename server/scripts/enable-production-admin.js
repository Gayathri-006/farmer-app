import 'dotenv/config'
import { pool, migrate } from '../src/db.js'

const email = process.argv[2]?.trim()

try {
  if (!email) {
    throw new Error(
      'Enter the registered member email address.'
    )
  }

  // Ensure the database migrations have been applied

  await migrate()

  // Enable production access for the selected member

  const result = await pool.query(
    `UPDATE members
     SET is_production_admin = true
     WHERE LOWER(email) = LOWER($1)
     RETURNING
       id,
       full_name,
       email,
       is_production_admin`,
    [email]
  )

  if (!result.rowCount) {
    throw new Error(
      'No registered member found with this email.'
    )
  }

  console.log('\nProduction administrator enabled successfully.')
  console.table(result.rows)

} catch (error) {
  console.error('\nError:', error.message)
  process.exitCode = 1

} finally {
  await pool.end()
}