const express = require('express')
const cors = require('cors')
const { Pool } = require('pg')
const path = require('path')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { rateLimit } = require('express-rate-limit')
const crypto = require('node:crypto')

require('dotenv').config({
  path: path.join(__dirname, '.env'),
})

const app = express()
const PORT = process.env.PORT || 5001
const pool = new Pool(
  process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {}
)
const JWT_SECRET = process.env.JWT_SECRET

if (!JWT_SECRET || JWT_SECRET.length < 64) {
  throw new Error('JWT_SECRET is missing or too short. Check the backend .env file.')
}

pool.on('error', (err) => {
  console.error('Database connection error:', err.message)
})

if (process.env.NODE_ENV !== 'production') {
  app.use(cors({
    origin: 'http://localhost:5173'
  }))
}
app.use(express.json()) 
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    message: 'Too many attempts. Please try again after 15 minutes.',
  },
})

const attendanceLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user.id),
  skip: (req) => req.user.role !== 'student',
  message: {
    message: 'Too many attendance attempts. Please try again after 5 minutes.'
  }
})

app.use('/api/auth', authLimiter)
app.post('/api/auth/register', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      message: 'Only administrators can create faculty accounts.',
    })
  }
  const { name, email, password } = req.body || {}

  if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string'
  ) {
    return res.status(400).json({
      message: 'Please enter your name, email and password..',
    })
  }

  const cleanName = name.trim()
  const cleanEmail = email.trim().toLowerCase()

  if (
    !cleanName ||
    cleanName.length > 100 ||
    cleanEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
    password.length < 8 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    return res.status(400).json({
      message: 'Please enter a valid name and email. Password must be at least 8 characters and no more than 72 bytes..',
    })
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12)

    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'faculty')
       RETURNING id, name, email, role`,
      [cleanName, cleanEmail, passwordHash]
    )

    return res.status(201).json({
      message: 'Account successfully created! Please log in.',
      user: result.rows[0],
    })
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        message: 'An account with this email already exists.',
      })
    }

    console.error('Register error:', err.message)
    return res.status(500).json({
      message: 'Unable to create your account. Please try again.',
    })
  }
})

app.get('/api/health', (req, res) => {
  res.json({ message: 'Smart Campus backend is running!' })
})

app.get('/api/rooms', requireAuth, requireStaff, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, building, capacity, projector FROM classrooms ORDER BY id'
    )
    res.json(result.rows)
  } catch (err) {
    console.error('Classrooms load error:', err.message)
    res.status(500).json({
      message: 'Unable to load classrooms. Please try again.',
    })
  }
})

app.get('/api/admin/stats', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      message: 'Only administrators can access this dashboard.',
    })
  }

  try {
    const result = await pool.query(`
      SELECT
        (SELECT COUNT(*)::integer FROM classrooms) AS total_classrooms,
        (SELECT COUNT(*)::integer FROM users
         WHERE role = 'faculty') AS total_faculty,
        (SELECT COUNT(*)::integer FROM bookings
         WHERE status = 'active') AS active_bookings,
        (SELECT COUNT(*)::integer FROM bookings
         WHERE status = 'cancelled') AS cancelled_bookings
    `)

    res.json(result.rows[0])
  } catch (err) {
    console.error('Dashboard statistics error:', err.message)
    res.status(500).json({
      message: 'Unable to load dashboard statistics. Please try again.',
    })
  }
})

app.get('/api/bookings', requireAuth, requireStaff, async (req, res) => {
  try {
    const result = await pool.query(
  `SELECT
     b.id,
     b.classroom_id,
     c.name AS room_name,
     b.booked_by,
     b.purpose,
     b.status,
     TO_CHAR(b.booking_date, 'YYYY-MM-DD') AS booking_date,
     b.start_time,
     b.end_time
   FROM bookings b
   JOIN classrooms c ON c.id = b.classroom_id
   WHERE ($1::boolean OR b.user_id = $2)
   ORDER BY b.booking_date, b.start_time, b.id`,
  [req.user.role === 'admin', req.user.id]
)

    res.json(result.rows)
  } catch (err) {
    console.error('Bookings load error:', err.message)
    res.status(500).json({
      message: 'Unable to load bookings. Please try again.',
    })
  }
})
function isValidBookingDate(value) {
  if (typeof value !== 'string') return false
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false

  const date = new Date(`${value}T00:00:00Z`)

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  )
}

function isValidBookingTime(value) {
  return (
    typeof value === 'string' &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
  )
} 

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''

  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Please log in to continue.',
    })
  }

  let payload

  try {
    payload = jwt.verify(header.slice(7), JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'smart-campus',
      audience: 'smart-campus-web',
    })
  } catch {
    return res.status(401).json({
      message: 'Your session has expired. Please log in again.',
    })
  }

  const userId = Number(payload.sub)

  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(401).json({
      message: 'Invalid session. Please log in again.',
    })
  }

  try {
    const result = await pool.query(
      'SELECT id, name, email, role FROM users WHERE id = $1',
      [userId]
    )

    if (!result.rows[0]) {
      return res.status(401).json({
        message: 'Account not found. Please log in again.',
      })
    }

    req.user = result.rows[0]
    return next()
  } catch (err) {
    console.error('Authentication error:', err.message)
    return res.status(500).json({
      message: 'Unable to verify your session. Please try again.',
    })
  }
}
function requireStaff(req, res, next) {
  if (!['admin', 'faculty'].includes(req.user?.role)) {
    return res.status(403).json({
      message: 'Access denied. Staff accounts only.',
    })
  }

  return next()
}
app.post('/api/bookings', requireAuth, requireStaff, async (req, res) => {
  const {
    classroom_id,
    purpose,
    booking_date,
    start_time,
    end_time,
  } = req.body || {}
  const booked_by = req.user.name

  if (
    !Number.isInteger(classroom_id) ||
    classroom_id <= 0 ||
    typeof booked_by !== 'string' ||
    !booked_by.trim() ||
    booked_by.trim().length > 100 ||
    typeof purpose !== 'string' ||
    !purpose.trim() ||
    purpose.trim().length > 200 ||
    !isValidBookingDate(booking_date) ||
    !isValidBookingTime(start_time) ||
    !isValidBookingTime(end_time) ||
    end_time <= start_time
  ) {
    return res.status(400).json({
      message: 'Room, naam, purpose, date aur time sahi bharo.',
    })
  }

  let client

  try {
    client = await pool.connect()
    await client.query('BEGIN')

    const room = await client.query(
      'SELECT id FROM classrooms WHERE id = $1 FOR UPDATE',
      [classroom_id]
    )

    if (room.rows.length === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json({
        message: 'Classroom not found.',
      })
    }
const timetableConflict = await client.query(`
  SELECT subject, start_time, end_time
  FROM classroom_timetable
  WHERE classroom_id = $1
  AND day_of_week = TO_CHAR($2::date, 'FMDay')
  AND start_time < $4::time
  AND end_time > $3::time
`, [classroom_id, booking_date, start_time, end_time]);

if (timetableConflict.rows.length > 0) {
  await client.query('ROLLBACK');

  return res.status(409).json({
    message: 'Classroom is unavailable due to a scheduled lecture: ' +
      timetableConflict.rows[0].subject
  });
}
    const conflict = await client.query(
      `SELECT id FROM bookings
       WHERE classroom_id = $1
         AND booking_date = $2 
         AND status = 'active'
         AND start_time < $4::time
         AND end_time > $3::time`,
      [classroom_id, booking_date, start_time, end_time]
    )

    if (conflict.rows.length > 0) {
      await client.query('ROLLBACK')
      return res.status(409).json({
        message: 'This classroom is already booked for the selected time.',
      })
    }

   const result = await client.query(
  `INSERT INTO bookings
   (classroom_id, booked_by, purpose,
    booking_date, start_time, end_time, user_id)
   VALUES ($1, $2, $3, $4, $5, $6, $7)
   RETURNING id`,
  [
    classroom_id,
    req.user.name,
    purpose.trim(),
    booking_date,
    start_time,
    end_time,
    req.user.id,
  ]
)

    await client.query('COMMIT')

    res.status(201).json({
      message: 'Classroom successfully booked!',
      booking_id: result.rows[0].id,
    })
  } catch (err) {
    if (client) {
      await client.query('ROLLBACK').catch(() => {})
    }

    console.error('Booking save error:', err.message)
    res.status(500).json({
      message: 'Unable to save booking. Please try again.',
    })
  } finally {
    if (client) client.release()
  }
})

app.patch('/api/bookings/:id/cancel', requireAuth, requireStaff, async (req, res) => {
  const id = Number(req.params.id)

  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) {
    return res.status(400).json({
      message: 'Invalid booking ID.',
    })
  }

  try {
    const result = await pool.query(
      `UPDATE bookings
       SET status = 'cancelled'
       WHERE id = $1
         AND (user_id = $2 OR $3::boolean)
         AND status = 'active'
       RETURNING id, status`,
      [id, req.user.id, req.user.role === 'admin']
    )

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: 'No active booking available for you to cancel.',
      })
    }

    res.json({
      message: 'Booking successfully cancelled.',
      booking: result.rows[0],
    })
  } catch (err) {
    console.error('Booking cancellation error:', err.message)
    res.status(500).json({
      message: 'Unable to cancel booking. Please try again.',
    })
  }
})

app.get('/api/rooms/available', requireAuth, requireStaff, async (req, res) => {
  const { booking_date, start_time, end_time } = req.query

  if (
    !isValidBookingDate(booking_date) ||
    !isValidBookingTime(start_time) ||
    !isValidBookingTime(end_time) ||
    end_time <= start_time
  ) {
    return res.status(400).json({
      message: 'Valid date aur time bharo. End time start time ke baad hona chahiye.'
    })
  }

  try {
    const result = await pool.query(
      `SELECT c.id, c.name, c.building, c.capacity, c.projector
       FROM classrooms c
       WHERE NOT EXISTS (
         SELECT 1
         FROM bookings b
         WHERE b.classroom_id = c.id
           AND b.booking_date = $1::date
           AND b.status = 'active'
           AND b.start_time < $3::time
           AND b.end_time > $2::time
       )
           AND NOT EXISTS (
  SELECT 1
  FROM classroom_timetable t
  WHERE t.classroom_id = c.id
  AND t.day_of_week = TO_CHAR($1::date, 'FMDay')
  AND t.start_time < $3::time
  AND t.end_time > $2::time
)
       ORDER BY c.capacity, c.id`,
      [booking_date, start_time, end_time]
    )

    res.json(result.rows)
  } catch (err) {
    console.error('Available rooms error:', err.message)
    res.status(500).json({
      message: 'Unable to load available classrooms. Please try again.'
    })
  }
})

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {}

  if (
    typeof email !== 'string' ||
    typeof password !== 'string'
  ) {
    return res.status(400).json({
      message: 'Please enter your email and password.',
    })
  }

  const cleanEmail = email.trim().toLowerCase()

  if (
    !cleanEmail ||
    cleanEmail.length > 254 ||
    !password ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    return res.status(400).json({
      message: 'Please enter a valid email and password.',
    })
  }

  try {
    const result = await pool.query(
      `SELECT id, name, email, role, password_hash
       FROM users
       WHERE email = $1`,
      [cleanEmail]
    )

    const user = result.rows[0]

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({
        message: 'Incorrect email or password.',
      })
    }

    const token = jwt.sign(
      {},
      JWT_SECRET,
      {
        algorithm: 'HS256',
        subject: String(user.id),
        expiresIn: '1h',
        issuer: 'smart-campus',
        audience: 'smart-campus-web',
      }
    )

    return res.json({
      message: 'Login successful!',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    })
  } catch (err) {
    console.error('Login error:', err.message)
    return res.status(500).json({
      message: 'Unable to log in. Please try again.',
    })
  }
})
// Admin - Add New Classroom
app.post('/api/admin/rooms', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      message: 'Only administrators can add classrooms.'
    })
  }

  const { name, building, capacity, projector } = req.body

  if (
    typeof name !== 'string' ||
    !name.trim() ||
    typeof building !== 'string' ||
    !building.trim() ||
    !Number.isSafeInteger(Number(capacity)) ||
    Number(capacity) <= 0 ||
    typeof projector !== 'boolean'
  ) {
    return res.status(400).json({
      message: 'Please enter valid classroom details.'
    })
  }

  try {
    const result = await pool.query(
      `INSERT INTO classrooms
       (name, building, capacity, projector)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [name.trim(), building.trim(), Number(capacity), projector]
    )

    res.status(201).json({
      message: 'Classroom added successfully!',
      classroom: result.rows[0]
    })
  } catch (err) {
    console.error('Add classroom error:', err.message)

    if (err.code === '23505') {
      return res.status(409).json({
        message: 'Classroom already exists.'
      })
    }

    res.status(500).json({
      message: 'Unable to add classroom.'
    })
  }
})

// Admin - Edit Classroom
app.put('/api/admin/rooms/:id', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      message: 'Only administrators can edit classrooms.'
    })
  }

  const id = Number(req.params.id)
  const { name, building, capacity, projector } = req.body

  if (
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    typeof name !== 'string' ||
    !name.trim() ||
    typeof building !== 'string' ||
    !building.trim() ||
    !Number.isSafeInteger(Number(capacity)) ||
    Number(capacity) <= 0 ||
    typeof projector !== 'boolean'
  ) {
    return res.status(400).json({
      message: 'Please enter valid classroom details.'
    })
  }

  try {
    const result = await pool.query(
      `UPDATE classrooms
       SET name = $1,
           building = $2,
           capacity = $3,
           projector = $4
       WHERE id = $5
       RETURNING *`,
      [
        name.trim(),
        building.trim(),
        Number(capacity),
        projector,
        id
      ]
    )

    if (result.rowCount === 0) {
      return res.status(404).json({
        message: 'Classroom not found.'
      })
    }

    res.json({
      message: 'Classroom updated successfully!',
      classroom: result.rows[0]
    })

  } catch (err) {
    console.error('Edit classroom error:', err.message)

    if (err.code === '23505') {
      return res.status(409).json({
        message: 'Classroom already exists.'
      })
    }

    res.status(500).json({
      message: 'Unable to update classroom.'
    })
  }
})

// Admin - Delete Classroom
app.delete('/api/admin/rooms/:id', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      message: 'Only administrators can delete classrooms.'
    })
  }

  const id = Number(req.params.id)

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({
      message: 'Invalid classroom ID.'
    })
  }

  try {
    const result = await pool.query(
      `DELETE FROM classrooms
       WHERE id = $1
       AND NOT EXISTS (
         SELECT 1 FROM bookings
         WHERE classroom_id = $1
       )
       RETURNING id`,
      [id]
    )

    if (result.rowCount === 0) {
      return res.status(409).json({
        message: 'Classroom not found or has existing booking history.'
      })
    }

    res.json({
      message: 'Classroom deleted successfully!'
    })

  } catch (err) {
    console.error('Delete classroom error:', err.message)

    if (err.code === '23503') {
      return res.status(409).json({
        message: 'Cannot delete a classroom with existing records.'
      })
    }

    res.status(500).json({
      message: 'Unable to delete classroom.'
    })
  }
})
// Admin - Create Student Account
app.post('/api/admin/students', requireAuth, async (req, res) => {

  if (req.user.role !== 'admin') {
    return res.status(403).json({
      message: 'Only administrators can create student accounts.'
    })
  }

  const {
    name,
    email,
    password,
    registration_no,
    department,
    semester
  } = req.body

  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > 100 ||
    typeof email !== 'string' ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof password !== 'string' ||
    password.length < 8 ||
    Buffer.byteLength(password, 'utf8') > 72 ||
    typeof registration_no !== 'string' ||
    !registration_no.trim() ||
    registration_no.length > 50 ||
    typeof department !== 'string' ||
    !department.trim() ||
    department.length > 100 ||
    !Number.isInteger(Number(semester)) ||
    Number(semester) <= 0
  ) {
    return res.status(400).json({
      message: 'Please enter valid student details.'
    })
  }

  let client

  try {
    client = await pool.connect()

    await client.query('BEGIN')

    const passwordHash = await bcrypt.hash(password, 12)

    const userResult = await client.query(
      `INSERT INTO users
       (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'student')
       RETURNING id`,
      [
        name.trim(),
        email.trim().toLowerCase(),
        passwordHash
      ]
    )

    const userId = userResult.rows[0].id

    await client.query(
      `INSERT INTO students
       (registration_no, name, email, department, semester, user_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        registration_no.trim().toUpperCase(),
        name.trim(),
        email.trim().toLowerCase(),
        department.trim(),
        Number(semester),
        userId
      ]
    )

    await client.query('COMMIT')

    res.status(201).json({
      message: 'Student account created successfully!'
    })

  } catch (err) {

    if (client) {
      await client.query('ROLLBACK')
    }

    console.error('Student creation error:', err.message)

    if (err.code === '23505') {
      return res.status(409).json({
        message: 'Email or registration number already exists.'
      })
    }

    res.status(500).json({
      message: 'Unable to create student account.'
    })

  } finally {
    if (client) client.release()
  }
})
// Student - Get Own Profile
app.get('/api/student/profile', requireAuth, async (req, res) => {

  if (req.user.role !== 'student') {
    return res.status(403).json({
      message: 'Access denied. Student accounts only.'
    })
  }

  try {
    const result = await pool.query(
      `SELECT
        u.id AS user_id,
        u.name,
        u.email,
        u.role,
        s.registration_no,
        s.department,
        s.semester
       FROM users u
       JOIN students s ON s.user_id = u.id
       WHERE u.id = $1`,
      [req.user.id]
    )

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: 'Student profile not found.'
      })
    }

    return res.json(result.rows[0])

  } catch (err) {
    console.error('Student profile error:', err.message)

    return res.status(500).json({
      message: 'Unable to load student profile.'
    })
  }
})
// Faculty - Create Attendance Session
app.post('/api/attendance/sessions', requireAuth, async (req, res) => {

  if (req.user.role !== 'faculty') {
    return res.status(403).json({
      message: 'Only faculty members can create attendance sessions.'
    })
  }

  const {
    classroom_id,
    subject,
    department,
    semester
  } = req.body || {}

  if (
    !Number.isInteger(Number(classroom_id)) ||
    Number(classroom_id) <= 0 ||
    typeof subject !== 'string' ||
    !subject.trim() ||
    subject.length > 150 ||
    typeof department !== 'string' ||
    !department.trim() ||
    department.length > 100 ||
    !Number.isInteger(Number(semester)) ||
    Number(semester) <= 0
  ) {
    return res.status(400).json({
      message: 'Please enter valid attendance session details.'
    })
  }

  try {

    const classroom = await pool.query(
      'SELECT id FROM classrooms WHERE id = $1',
      [Number(classroom_id)]
    )

    if (classroom.rows.length === 0) {
      return res.status(404).json({
        message: 'Classroom not found.'
      })
    }

    // Deactivate expired sessions
    await pool.query(
      `UPDATE attendance_sessions
       SET is_active = FALSE
       WHERE is_active = TRUE
       AND expires_at <= NOW()`
    )

    // Generate a unique random attendance code
    for (let attempt = 0; attempt < 10; attempt++) {

      const attendanceCode = crypto
        .randomInt(0, 10000)
        .toString()
        .padStart(4, '0')

      try {

        const result = await pool.query(
  `WITH new_session AS (
     INSERT INTO attendance_sessions
     (
       faculty_id,
       classroom_id,
       subject,
       department,
       semester,
       attendance_code,
       expires_at,
       is_active
     )
     VALUES (
       $1, $2, $3, $4, $5, $6,
       NOW() + INTERVAL '5 minutes',
       TRUE
     )
     RETURNING *
   ),
   eligible_students AS (
     INSERT INTO attendance_session_students
     (session_id, student_id)
     SELECT ns.id, s.id
     FROM new_session ns
     JOIN students s
       ON LOWER(TRIM(s.department)) =
          LOWER(TRIM(ns.department))
       AND s.semester = ns.semester
     RETURNING student_id
   )
   SELECT ns.*,
     (SELECT COUNT(*)::INTEGER FROM eligible_students)
       AS eligible_count
   FROM new_session ns`,
  [
    req.user.id,
    Number(classroom_id),
    subject.trim(),
    department.trim(),
    Number(semester),
    attendanceCode
  ]
)

        return res.status(201).json({
          message: 'Attendance session created successfully!',
          session: result.rows[0]
        })

      } catch (err) {

        if (err.code !== '23505') {
          throw err
        }

      }
    }

    return res.status(503).json({
      message: 'Unable to generate a unique code. Please try again.'
    })

  } catch (err) {

    console.error('Attendance session error:', err.message)

    return res.status(500).json({
      message: 'Unable to create attendance session.'
    })
  }
})

// Student - Mark Attendance
app.post('/api/attendance/mark', requireAuth, attendanceLimiter, async (req, res) => {

  if (req.user.role !== 'student') {
    return res.status(403).json({
      message: 'Only students can mark attendance.'
    })
  }

  const { code, latitude, longitude, accuracy } = req.body || {}

  if (typeof code !== 'string' || !/^[0-9]{4}$/.test(code)) {
    return res.status(400).json({
      message: 'Please enter a valid 4-digit attendance code.'
    })
  }

const locationCheck = verifyCampusLocation(
  latitude,
  longitude,
  accuracy
)

if (!locationCheck.allowed) {
  return res.status(403).json({
    message: locationCheck.message
  })
}

  try {

    const result = await pool.query(
  `INSERT INTO attendance_records
   (session_id, student_id, status)
   SELECT a.id, s.id, 'present'
   FROM attendance_sessions a
   JOIN attendance_session_students ass
     ON ass.session_id = a.id
   JOIN students s
     ON s.id = ass.student_id
   WHERE s.user_id = $1
     AND a.attendance_code = $2
     AND a.is_active = TRUE
     AND a.expires_at > NOW()
   ON CONFLICT (session_id, student_id)
   DO NOTHING
   RETURNING id, session_id, marked_at, status`,
  [req.user.id, code]
)

    if (result.rows.length === 0) {
      return res.status(400).json({
        message: 'Invalid or expired code, ineligible student, or attendance already marked.'
      })
    }

    return res.status(201).json({
      message: 'Attendance marked successfully!',
      attendance: result.rows[0]
    })

  } catch (err) {

    console.error('Mark attendance error:', err.message)

    return res.status(500).json({
      message: 'Unable to mark attendance. Please try again.'
    })
  }
})

// Student - Get Own Attendance History
app.get('/api/student/attendance', requireAuth, async (req, res) => {

  if (req.user.role !== 'student') {
    return res.status(403).json({
      message: 'Access denied. Student accounts only.'
    })
  }

  try {

    const result = await pool.query(
  `WITH student_sessions AS (
     SELECT ar.session_id, ar.student_id
     FROM attendance_records ar
     JOIN students s ON s.id = ar.student_id
     WHERE s.user_id = $1

     UNION

     SELECT ess.session_id, ess.student_id
     FROM attendance_session_students ess
     JOIN students s ON s.id = ess.student_id
     JOIN attendance_sessions a ON a.id = ess.session_id
     WHERE s.user_id = $1
       AND a.expires_at <= NOW()
   )
   SELECT
     a.id AS id,
     a.subject,
     c.name AS classroom,
     c.building,
     u.name AS faculty_name,
     a.department,
     a.semester,
     COALESCE(ar.status, 'absent') AS status,
     COALESCE(ar.marked_at, a.expires_at) AS marked_at
   FROM student_sessions ss
   JOIN attendance_sessions a ON a.id = ss.session_id
   JOIN classrooms c ON c.id = a.classroom_id
   JOIN users u ON u.id = a.faculty_id
   LEFT JOIN attendance_records ar
     ON ar.session_id = ss.session_id
     AND ar.student_id = ss.student_id
   ORDER BY marked_at DESC`,
  [req.user.id]
)

    return res.json(result.rows)

  } catch (err) {

    console.error('Attendance history error:', err.message)

    return res.status(500).json({
      message: 'Unable to load attendance history.'
    })
  }
})

// Student - Get Attendance Statistics
app.get('/api/student/attendance/stats', requireAuth, async (req, res) => {

  if (req.user.role !== 'student') {
    return res.status(403).json({
      message: 'Access denied. Student accounts only.'
    })
  }

  try {

    const result = await pool.query(
      `SELECT
         COUNT(*)::INTEGER AS total_classes,

         COUNT(*) FILTER (
           WHERE ar.status = 'present'
         )::INTEGER AS present,

         COUNT(*) FILTER (
           WHERE ar.status = 'late'
         )::INTEGER AS late,

         COUNT(*) FILTER (
           WHERE ar.id IS NULL
           OR ar.status = 'absent'
         )::INTEGER AS absent

       FROM attendance_session_students ess

       JOIN students s
         ON s.id = ess.student_id

       JOIN attendance_sessions a
         ON a.id = ess.session_id

       LEFT JOIN attendance_records ar
         ON ar.session_id = ess.session_id
         AND ar.student_id = ess.student_id

       WHERE s.user_id = $1
         AND a.expires_at <= NOW()`,
      [req.user.id]
    )

    const stats = result.rows[0]

    const percentage = stats.total_classes > 0
      ? Number(
          (
            ((stats.present + stats.late) /
              stats.total_classes) * 100
          ).toFixed(2)
        )
      : null

    return res.json({
      ...stats,
      percentage
    })

  } catch (err) {

    console.error('Attendance statistics error:', err.message)

    return res.status(500).json({
      message: 'Unable to load attendance statistics.'
    })
  }
})

// Faculty - Dashboard Statistics
app.get('/api/faculty/stats', requireAuth, async (req, res) => {

  if (req.user.role !== 'faculty') {
    return res.status(403).json({
      message: 'Access denied. Faculty accounts only.'
    })
  }

  try {

    const result = await pool.query(
      `SELECT

        (
          SELECT COUNT(*)::INTEGER
          FROM attendance_sessions
          WHERE faculty_id = $1
        ) AS total_sessions,

        (
          SELECT COUNT(*)::INTEGER
          FROM attendance_records ar
          JOIN attendance_sessions a
            ON a.id = ar.session_id
          WHERE a.faculty_id = $1
            AND ar.status IN ('present', 'late')
        ) AS student_checkins,

        (
          SELECT COUNT(*)::INTEGER
          FROM bookings
          WHERE user_id = $1
        ) AS total_bookings,

        (
          SELECT COUNT(*)::INTEGER
          FROM attendance_sessions
          WHERE faculty_id = $1
            AND is_active = TRUE
            AND expires_at > NOW()
        ) AS active_sessions`,

      [req.user.id]
    )

    return res.json(result.rows[0])

  } catch (err) {

    console.error('Faculty statistics error:', err.message)

    return res.status(500).json({
      message: 'Unable to load faculty statistics.'
    })
  }
})

// Faculty - Attendance Session Reports
app.get('/api/faculty/attendance/reports', requireAuth, async (req, res) => {

  if (req.user.role !== 'faculty') {
    return res.status(403).json({
      message: 'Access denied. Faculty accounts only.'
    })
  }

  try {

    const result = await pool.query(
      `SELECT
         a.id,
         a.subject,
         a.department,
         a.semester,
         c.name AS classroom,
         c.building,
         a.created_at,
         a.expires_at,

         CASE
           WHEN a.is_active = TRUE
             AND a.expires_at > NOW()
           THEN 'active'
           ELSE 'completed'
         END AS session_status,

         (
           SELECT COUNT(*)::INTEGER
           FROM attendance_session_students ess
           WHERE ess.session_id = a.id
         ) AS total_students,

         (
           SELECT COUNT(*)::INTEGER
           FROM attendance_records ar
           WHERE ar.session_id = a.id
             AND ar.status IN ('present', 'late')
         ) AS attended,

         CASE
           WHEN a.expires_at <= NOW()
           THEN (
             SELECT COUNT(*)::INTEGER
             FROM attendance_session_students ess
             LEFT JOIN attendance_records ar
               ON ar.session_id = ess.session_id
               AND ar.student_id = ess.student_id
             WHERE ess.session_id = a.id
               AND (
                 ar.id IS NULL
                 OR ar.status = 'absent'
               )
           )
           ELSE NULL
         END AS absent

       FROM attendance_sessions a
       JOIN classrooms c
         ON c.id = a.classroom_id
       WHERE a.faculty_id = $1
       ORDER BY a.created_at DESC`,

      [req.user.id]
    )

    return res.json(result.rows)

  } catch (err) {

    console.error('Faculty reports error:', err.message)

    return res.status(500).json({
      message: 'Unable to load attendance reports.'
    })
  }
})

// Faculty - Individual Student Attendance Report
app.get('/api/faculty/attendance/reports/:id/students', requireAuth, async (req, res) => {

  if (req.user.role !== 'faculty') {
    return res.status(403).json({
      message: 'Access denied. Faculty accounts only.'
    })
  }

  const sessionId = Number(req.params.id)

  if (
    !Number.isInteger(sessionId) ||
    sessionId <= 0
  ) {
    return res.status(400).json({
      message: 'Invalid attendance session.'
    })
  }

  try {

    const session = await pool.query(
      `SELECT id
       FROM attendance_sessions
       WHERE id = $1
       AND faculty_id = $2`,
      [sessionId, req.user.id]
    )

    if (session.rows.length === 0) {
      return res.status(404).json({
        message: 'Attendance session not found.'
      })
    }

    const result = await pool.query(
      `WITH session_students AS (

         SELECT student_id
         FROM attendance_session_students
         WHERE session_id = $1

         UNION

         SELECT student_id
         FROM attendance_records
         WHERE session_id = $1

       )

       SELECT
         s.id,
         s.name,
         s.registration_no,
         s.department,
         s.semester,

         CASE
           WHEN ar.status IS NOT NULL
           THEN ar.status

           WHEN a.expires_at <= NOW()
           THEN 'absent'

           ELSE 'pending'
         END AS status,

         ar.marked_at

       FROM session_students ss

       JOIN students s
         ON s.id = ss.student_id

       JOIN attendance_sessions a
         ON a.id = $1

       LEFT JOIN attendance_records ar
         ON ar.session_id = a.id
         AND ar.student_id = s.id

       WHERE a.faculty_id = $2

       ORDER BY s.name ASC`,

      [sessionId, req.user.id]
    )

    return res.json(result.rows)

  } catch (err) {

    console.error('Student report error:', err.message)

    return res.status(500).json({
      message: 'Unable to load student attendance report.'
    })
  }
})

// Admin - University Attendance Statistics
app.get('/api/admin/attendance/stats', requireAuth, async (req, res) => {

  if (req.user.role !== 'admin') {
    return res.status(403).json({
      message: 'Access denied. Admin accounts only.'
    })
  }

  try {

    const result = await pool.query(
      `SELECT

        (
          SELECT COUNT(*)::INTEGER
          FROM students
        ) AS total_students,

        (
          SELECT COUNT(*)::INTEGER
          FROM users
          WHERE role = 'faculty'
        ) AS total_faculty,

        (
          SELECT COUNT(*)::INTEGER
          FROM attendance_sessions
        ) AS total_sessions,

        (
          SELECT COUNT(*)::INTEGER
          FROM attendance_records
          WHERE status IN ('present', 'late')
        ) AS total_checkins,

        (
          SELECT COUNT(*)::INTEGER
          FROM attendance_sessions
          WHERE is_active = TRUE
            AND expires_at > NOW()
        ) AS active_sessions,

        COUNT(*)::INTEGER AS total_eligible,

        COUNT(*) FILTER (
          WHERE ar.status IN ('present', 'late')
        )::INTEGER AS attended,

        COUNT(*) FILTER (
          WHERE ar.id IS NULL
          OR ar.status = 'absent'
        )::INTEGER AS absent

       FROM attendance_session_students ess

       JOIN attendance_sessions a
         ON a.id = ess.session_id

       LEFT JOIN attendance_records ar
         ON ar.session_id = ess.session_id
         AND ar.student_id = ess.student_id

       WHERE a.expires_at <= NOW()`
    )

    const stats = result.rows[0]

    const percentage = stats.total_eligible > 0
      ? Number(
          ((stats.attended / stats.total_eligible) * 100).toFixed(2)
        )
      : null

    return res.json({
      ...stats,
      percentage
    })

  } catch (err) {

    console.error('Admin attendance statistics error:', err.message)

    return res.status(500).json({
      message: 'Unable to load university attendance statistics.'
    })
  }
})

// Admin - University-wide Attendance Reports
app.get('/api/admin/attendance/reports', requireAuth, async (req, res) => {

  if (req.user.role !== 'admin') {
    return res.status(403).json({
      message: 'Access denied. Admin accounts only.'
    })
  }

  try {

    const result = await pool.query(
      `SELECT
         a.id,
         a.subject,
         a.department,
         a.semester,
         u.name AS faculty_name,
         c.name AS classroom,
         c.building,
         a.created_at,
         a.expires_at,

         CASE
           WHEN a.is_active = TRUE
             AND a.expires_at > NOW()
           THEN 'active'
           ELSE 'completed'
         END AS session_status,

         (
           SELECT COUNT(*)::INTEGER
           FROM attendance_session_students ess
           WHERE ess.session_id = a.id
         ) AS total_students,

         (
           SELECT COUNT(*)::INTEGER
           FROM attendance_records ar
           WHERE ar.session_id = a.id
             AND ar.status IN ('present', 'late')
         ) AS attended,

         CASE
           WHEN a.expires_at <= NOW()
           THEN (
             SELECT COUNT(*)::INTEGER
             FROM attendance_session_students ess
             LEFT JOIN attendance_records ar
               ON ar.session_id = ess.session_id
               AND ar.student_id = ess.student_id
             WHERE ess.session_id = a.id
               AND (
                 ar.id IS NULL
                 OR ar.status = 'absent'
               )
           )
           ELSE NULL
         END AS absent

       FROM attendance_sessions a

       JOIN classrooms c
         ON c.id = a.classroom_id

       JOIN users u
         ON u.id = a.faculty_id

       ORDER BY a.created_at DESC`
    )

    return res.json(result.rows)

  } catch (err) {

    console.error('Admin attendance reports error:', err.message)

    return res.status(500).json({
      message: 'Unable to load university attendance reports.'
    })
  }
})

// Admin - Individual Student Attendance Details
app.get('/api/admin/attendance/reports/:id/students', requireAuth, async (req, res) => {

  if (req.user.role !== 'admin') {
    return res.status(403).json({
      message: 'Access denied. Admin accounts only.'
    })
  }

  const sessionId = Number(req.params.id)

  if (
    !Number.isInteger(sessionId) ||
    sessionId <= 0
  ) {
    return res.status(400).json({
      message: 'Invalid attendance session.'
    })
  }

  try {

    const session = await pool.query(
      `SELECT id
       FROM attendance_sessions
       WHERE id = $1`,
      [sessionId]
    )

    if (session.rows.length === 0) {
      return res.status(404).json({
        message: 'Attendance session not found.'
      })
    }

    const result = await pool.query(
      `WITH session_students AS (

         SELECT student_id
         FROM attendance_session_students
         WHERE session_id = $1

         UNION

         SELECT student_id
         FROM attendance_records
         WHERE session_id = $1

       )

       SELECT
         s.id,
         s.name,
         s.registration_no,
         s.department,
         s.semester,

         CASE
           WHEN ar.status IS NOT NULL
           THEN ar.status

           WHEN a.expires_at <= NOW()
           THEN 'absent'

           ELSE 'pending'
         END AS status,

         ar.marked_at

       FROM session_students ss

       JOIN students s
         ON s.id = ss.student_id

       JOIN attendance_sessions a
         ON a.id = $1

       LEFT JOIN attendance_records ar
         ON ar.session_id = a.id
         AND ar.student_id = s.id

       ORDER BY s.name ASC`,

      [sessionId]
    )

    return res.json(result.rows)

  } catch (err) {

    console.error('Admin student report error:', err.message)

    return res.status(500).json({
      message: 'Unable to load student attendance details.'
    })
  }
})

// GPS-Based Campus Geofencing

function calculateDistance(lat1, lon1, lat2, lon2) {

  const earthRadius = 6371000

  const toRadians = degrees => degrees * Math.PI / 180

  const dLat = toRadians(lat2 - lat1)
  const dLon = toRadians(lon2 - lon1)

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
    Math.cos(toRadians(lat2)) *
    Math.sin(dLon / 2) ** 2

  const safeA = Math.min(1, Math.max(0, a))

  const c = 2 * Math.atan2(
    Math.sqrt(safeA),
    Math.sqrt(1 - safeA)
  )

  return earthRadius * c
}

// Verify Student Campus Location

function verifyCampusLocation(latitude, longitude, accuracy) {

  const campusLat = Number(process.env.CAMPUS_LATITUDE)
  const campusLon = Number(process.env.CAMPUS_LONGITUDE)
  const campusRadius = Number(process.env.CAMPUS_RADIUS_METERS)
  const maxAccuracy = Number(process.env.CAMPUS_MAX_ACCURACY_METERS)

  if (
    !process.env.CAMPUS_LATITUDE?.trim() ||
    !process.env.CAMPUS_LONGITUDE?.trim() ||
    !Number.isFinite(campusLat) ||
    !Number.isFinite(campusLon) ||
    Math.abs(campusLat) > 90 ||
    Math.abs(campusLon) > 180 ||
    !Number.isFinite(campusRadius) ||
    campusRadius <= 0 ||
    !Number.isFinite(maxAccuracy) ||
    maxAccuracy <= 0
  ) {
    return {
      allowed: false,
      message: 'Campus location is not configured correctly.'
    }
  }

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    !Number.isFinite(accuracy) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180 ||
    accuracy <= 0
  ) {
    return {
      allowed: false,
      message: 'Valid GPS location is required.'
    }
  }

  if (accuracy > maxAccuracy) {
    return {
      allowed: false,
      message: 'Location accuracy is too low. Please try again.'
    }
  }

  const distance = calculateDistance(
    campusLat,
    campusLon,
    latitude,
    longitude
  )

  if (distance + accuracy > campusRadius) {
    return {
      allowed: false,
      message: 'Attendance is only allowed inside the university campus.'
    }
  }

  return {
    allowed: true,
    message: 'Campus location verified successfully.'
  }
}
app.get('/api/timetable', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        t.id,
        t.classroom_id,
        c.name AS classroom_name,
        c.building,
        t.department,
        t.semester,
        t.subject,
        t.faculty_name,
        t.day_of_week,
        t.start_time,
        t.end_time
      FROM classroom_timetable t
      JOIN classrooms c ON c.id = t.classroom_id
      ORDER BY
        CASE t.day_of_week
          WHEN 'Monday' THEN 1
          WHEN 'Tuesday' THEN 2
          WHEN 'Wednesday' THEN 3
          WHEN 'Thursday' THEN 4
          WHEN 'Friday' THEN 5
          WHEN 'Saturday' THEN 6
          WHEN 'Sunday' THEN 7
        END,
        t.start_time,
        c.name
    `);

    res.json(result.rows);
  } catch (err) {
    console.error('Timetable error:', err.message);
    res.status(500).json({
      message: 'Failed to fetch timetable.'
    });
  }
});

app.post('/api/timetable', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      message: 'Only administrators can manage timetables.'
    });
  }

  const {
    classroom_id,
    department,
    semester,
    subject,
    faculty_name,
    day_of_week,
    start_time,
    end_time
  } = req.body;

  if (
    !classroom_id || !department || !semester ||
    !subject || !faculty_name || !day_of_week ||
    !start_time || !end_time
  ) {
    return res.status(400).json({
      message: 'Please fill all timetable fields.'
    });
  }
let client;

try {
  client = await pool.connect();
  await client.query('BEGIN');

  const room = await client.query(
    'SELECT id FROM classrooms WHERE id = $1 FOR UPDATE',
    [classroom_id]
  );

  if (room.rows.length === 0) {
    await client.query('ROLLBACK');

    return res.status(404).json({
      message: 'Classroom not found.'
    });
  }

  const conflict = await client.query(`
      SELECT id FROM classroom_timetable
      WHERE classroom_id = $1
      AND day_of_week = $2
      AND start_time < $4::time
      AND end_time > $3::time
    `, [
      classroom_id, day_of_week, start_time, end_time
    ]);

    if (conflict.rows.length > 0) {
      await client.query('ROLLBACK');

      return res.status(409).json({
        message: 'Classroom already has a scheduled lecture at this time.'
      });
    }
const bookingConflict = await client.query(`
  SELECT id
  FROM bookings
  WHERE classroom_id = $1
  AND status = 'active'
  AND booking_date >=
      (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
  AND TO_CHAR(booking_date, 'FMDay') = $2
  AND start_time < $4::time
  AND end_time > $3::time
`, [
  classroom_id, day_of_week, start_time, end_time
]);

if (bookingConflict.rows.length > 0) {
  await client.query('ROLLBACK');
  return res.status(409).json({
    message: 'Classroom already has an active booking during this time.'
  });
}
    const result = await client.query(`
      INSERT INTO classroom_timetable
      (classroom_id, department, semester, subject,
       faculty_name, day_of_week, start_time, end_time)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING *
    `, [
      classroom_id, department, semester, subject,
      faculty_name, day_of_week, start_time, end_time
    ]);
await client.query('COMMIT');
    res.status(201).json(result.rows[0]);

} catch (err) {
  if (client) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('Rollback error:', rollbackErr.message);
    }
  }

  console.error('Add timetable error:', err.message);

  res.status(500).json({
    message: 'Failed to add timetable entry.'
  });

} finally {
  if (client) {
    client.release();
  }
}
});

app.delete('/api/timetable/:id', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      message: 'Only administrators can delete timetable entries.'
    });
  }

  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({
      message: 'Invalid timetable ID.'
    });
  }

  try {
    const result = await pool.query(
      'DELETE FROM classroom_timetable WHERE id = $1 RETURNING id',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: 'Timetable entry not found.'
      });
    }

    res.json({
      message: 'Timetable entry deleted successfully.'
    });

  } catch (err) {
    console.error('Delete timetable error:', err.message);

    res.status(500).json({
      message: 'Failed to delete timetable entry.'
    });
  }
});

app.put('/api/timetable/:id', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      message: 'Only administrators can edit timetables.'
    });
  }

  const id = Number(req.params.id);

  const {
    classroom_id,
    department,
    semester,
    subject,
    faculty_name,
    day_of_week,
    start_time,
    end_time
  } = req.body;

  if (
    !Number.isSafeInteger(id) || id <= 0 ||
    !classroom_id || !department || !semester ||
    !subject || !faculty_name || !day_of_week ||
    !start_time || !end_time
  ) {
    return res.status(400).json({
      message: 'Please provide valid timetable details.'
    });
  }

  let client;

try {
  client = await pool.connect();
  await client.query('BEGIN');

  const room = await client.query(
    'SELECT id FROM classrooms WHERE id = $1 FOR UPDATE',
    [classroom_id]
  );

  if (room.rows.length === 0) {
    await client.query('ROLLBACK');
    await client.query('ROLLBACK');

    return res.status(404).json({
      message: 'Classroom not found.'
    });
  }

  const conflict = await client.query(`
      SELECT id FROM classroom_timetable
      WHERE classroom_id = $1
      AND day_of_week = $2
      AND start_time < $4::time
      AND end_time > $3::time
      AND id != $5
    `, [
      classroom_id, day_of_week,
      start_time, end_time, id
    ]);

    if (conflict.rows.length > 0) {
      return res.status(409).json({
        message: 'Classroom already has a scheduled lecture at this time.'
      });
    }
const bookingConflict = await client.query(`
  SELECT id
  FROM bookings
  WHERE classroom_id = $1
  AND status = 'active'
  AND booking_date >=
      (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
  AND TO_CHAR(booking_date, 'FMDay') = $2
  AND start_time < $4::time
  AND end_time > $3::time
`, [
  classroom_id, day_of_week, start_time, end_time
]);

if (bookingConflict.rows.length > 0) {
  await client.query('ROLLBACK');
  return res.status(409).json({
    message: 'Classroom already has an active booking during this time.'
  });
}
    const result = await client.query(`
      UPDATE classroom_timetable
      SET classroom_id = $1,
          department = $2,
          semester = $3,
          subject = $4,
          faculty_name = $5,
          day_of_week = $6,
          start_time = $7,
          end_time = $8
      WHERE id = $9
      RETURNING *
    `, [
      classroom_id, department, semester,
      subject, faculty_name, day_of_week,
      start_time, end_time, id
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: 'Timetable entry not found.'
      });
    }
    await client.query('COMMIT');
    res.json(result.rows[0]);

  } catch (err) {
  if (client) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('Rollback error:', rollbackErr.message);
      client.release(true);
      client = null;
    }
  }

  console.error('Edit timetable error:', err.message);

  res.status(500).json({
    message: 'Failed to update timetable entry.'
  });

} finally {
  if (client) {
    client.release();
  }
}
});
const frontendPath = path.join(__dirname, '../frontend/dist');

app.use(express.static(frontendPath));

app.get(/.*/, (req, res) => {
  if (req.path === '/api' || req.path.startsWith('/api/')) {
    return res.status(404).json({
      message: 'API endpoint not found.'
    });
  }

  res.sendFile(path.join(frontendPath, 'index.html'));
});
async function startServer() {
  try {
    await pool.query('SELECT 1')
    console.log('PostgreSQL connected successfully!')

    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`)
    })
  } catch (err) {
    console.error('Database connection failed:', err.message)
    await pool.end()
    process.exitCode = 1
  }
}

startServer()