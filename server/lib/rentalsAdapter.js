import { pool } from '../db/pool.js'

/**
 * Integration boundary with Adylzhan's rentals/bookings module.
 * When Adylzhan adds the `rentals` table, this adapter automatically queries it.
 * Also supports an explicit `hasActiveRentals` check hook or `rentals` table lookup.
 */
let externalChecker = null

export function registerRentalsChecker(fn) {
  externalChecker = fn
}

export async function getActiveAndFutureRentals(userId) {
  if (typeof externalChecker === 'function') {
    return externalChecker(userId)
  }

  // Check if Adylzhan's `rentals` table already exists in the shared PostgreSQL DB
  const tableCheck = await pool.query(`SELECT to_regclass('public.rentals') AS tbl`)
  if (!tableCheck.rows[0]?.tbl) {
    return []
  }

  const res = await pool.query(
    `
    SELECT id, status, start_date, end_date
    FROM rentals
    WHERE (renter_user_id = $1 OR owner_user_id = $1)
      AND status IN ('pending', 'confirmed', 'active', 'paid')
      AND (end_date IS NULL OR end_date >= CURRENT_DATE)
    `,
    [userId],
  )
  return res.rows
}
