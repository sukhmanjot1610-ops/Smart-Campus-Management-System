import { useEffect, useState } from 'react'
import BookingForm from './BookingForm'
import BookingList from './BookingList'
import AuthForm from './AuthForm'
import AdminDashboard from './AdminDashboard'
import ClassroomManagement from './ClassroomManagement'
import TimetableManagement from './TimetableManagement'
import AccountManagement from './AccountManagement'
import StudentDashboard from './StudentDashboard'
import StudentProfile from './StudentProfile'
import FacultyAttendance from './FacultyAttendance'
import MarkAttendance from './MarkAttendance'
import AttendanceHistory from './AttendanceHistory'
import FacultyDashboard from './FacultyDashboard'
import FacultyReports from './FacultyReports'
import AdminAttendance from './AdminAttendance'
import AIAssistant from './AIAssistant'
import Sidebar from './Sidebar'
import CampusAnalytics from './CampusAnalytics'

function App() { 
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [aiSelectedRoom, setAiSelectedRoom] = useState(null)
  const [rooms, setRooms] = useState([])
  const [activePage, setActivePage] = useState('dashboard')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [students, setStudents] = useState('') 
  const [needsProjector, setNeedsProjector] = useState(false) 
  const [building, setBuilding] = useState('')
  const [bookingVersion, setBookingVersion] = useState(0)
  const [recommendationDate, setRecommendationDate] = useState('')
  const [recommendationStart, setRecommendationStart] = useState('')
  const [recommendationEnd, setRecommendationEnd] = useState('')
  const [availableRooms, setAvailableRooms] = useState([])
  const [availabilityLoading, setAvailabilityLoading] = useState(false)
  const [availabilityError, setAvailabilityError] = useState('')
  const [auth, setAuth] = useState(null)

  useEffect(() => {
  if (!auth?.token || !['admin', 'faculty'].includes(auth?.user?.role)) {
    return
  }

  const controller = new AbortController()
  

  async function loadRooms() {
    try {
      const response = await fetch(
        '/api/rooms',
        {
  signal: controller.signal,
  headers: {
    Authorization: `Bearer ${auth?.token}`,
  },
}
      )

      if (!response.ok) {
        throw new Error('Unable to load classrooms. Please try again.')
      }

      const data = await response.json()
      setRooms(data)
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError('Unable to connect to the server. Please try again.')
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false)
      }
    }
  }

  loadRooms()

  return () => controller.abort()
}, [bookingVersion, auth?.token, auth?.user?.role])

const [availabilitySlot, setAvailabilitySlot] = useState('')

useEffect(() => {
  if (!auth?.token || !['admin', 'faculty'].includes(auth?.user?.role)) {
    setAvailableRooms([])
    setAvailabilitySlot('')
    setAvailabilityError('')
    setAvailabilityLoading(false)
    return
  }

  const controller = new AbortController()

  setAvailableRooms([])
  setAvailabilitySlot('')
  setAvailabilityError('')

  if (
    !recommendationDate ||
    !recommendationStart ||
    !recommendationEnd
  ) {
    setAvailabilityLoading(false)
    return () => controller.abort()
  }

  if (recommendationEnd <= recommendationStart) {
    setAvailabilityError('End time, start time ke baad hona chahiye.')
    setAvailabilityLoading(false)
    return () => controller.abort()
  }

  async function loadAvailableRooms() {
    setAvailabilityLoading(true)

    const params = new URLSearchParams({
      booking_date: recommendationDate,
      start_time: recommendationStart,
      end_time: recommendationEnd
    })

    try {
      const response = await fetch(
        `/api/rooms/available?${params}`,
        {
  signal: controller.signal,
  headers: {
    Authorization: `Bearer ${auth?.token}`,
  },
}
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to check classroom availability. Please try again.')
      }

      setAvailableRooms(data)
      setAvailabilitySlot(
        `${recommendationDate}|${recommendationStart}|${recommendationEnd}|${bookingVersion}`
      )
    } catch (err) {
      if (controller.signal.aborted) return
      setAvailabilityError(err.message || 'Unable to connect to the server. Please try again.')
    } finally {
      if (!controller.signal.aborted) {
        setAvailabilityLoading(false)
      }
    }
  }

  loadAvailableRooms()
  return () => controller.abort()
}, [
  recommendationDate,
  recommendationStart,
  recommendationEnd,
  bookingVersion,
  auth?.token,
  auth?.user?.role
])

const hasRecommendationSlot = Boolean(
  recommendationDate || recommendationStart || recommendationEnd
)

const availabilityReady =
  Boolean(recommendationDate && recommendationStart && recommendationEnd) &&
  recommendationEnd > recommendationStart &&
  !availabilityLoading &&
  !availabilityError &&
  availabilitySlot ===
    `${recommendationDate}|${recommendationStart}|${recommendationEnd}|${bookingVersion}`

const recommendationRooms = hasRecommendationSlot
  ? (availabilityReady ? availableRooms : [])
  : rooms

const filteredRooms = recommendationRooms
  .filter(
    (room) =>
      room.capacity >= Number(students) &&
      (!needsProjector || room.projector) &&
      (!building || room.building === building)
  )
  .sort((a, b) => a.capacity - b.capacity)

const recommendedRoom =
  Number.isInteger(Number(students)) && Number(students) > 0
    ? filteredRooms[0]
    : null
    if (!auth) {
  return (
    <main className="min-h-screen bg-slate-100 p-4 md:p-8">

      <div className="mx-auto grid min-h-[85vh] max-w-7xl overflow-hidden rounded-3xl bg-white shadow-2xl md:grid-cols-2">

        <div
  className="flex flex-col justify-center bg-cover bg-center p-8 text-white md:p-12"
  style={{
    backgroundImage: 'linear-gradient(135deg, rgba(2,6,23,0.94), rgba(29,78,216,0.78)), url("/dav-campus.jpg")'
  }}
>

          
            
          <div className="mb-3 md:mb-8 flex h-16 w-16 md:h-28 md:w-28 items-center justify-center rounded-2xl bg-white p-3 shadow-lg">
  <img
    src="/dav-logo.png"
    alt="DAV University Logo"
    className="h-full w-full object-contain"
  />
</div>

          <h2 className="text-xl font-bold tracking-wide md:text-3xl">
            DAV UNIVERSITY
          </h2>

          <p className="mt-2 tracking-widest text-blue-200">
            JALANDHAR, PUNJAB
          </p>

          <div className="my-8 hidden h-px bg-white/20 md:block" />

          <h1 className="hidden text-4xl font-bold leading-tight md:block md:text-5xl">
            Smarter Campus.
            <br />
            Better Learning.
          </h1>

          <p className="mt-6 hidden text-lg leading-relaxed text-blue-100 md:block">
            AI-Powered Smart Campus Management and
            Classroom Recommendation System
          </p>

          <div className="mt-10 hidden space-y-4 md:block">

            {[
              ['✨', 'Intelligent Classroom Recommendations'],
              ['📅', 'Smart Classroom Booking'],
              ['📊', 'Campus Analytics and Insights'],
              ['🔐', 'Role-Based Campus Access']
            ].map(([icon, label]) => (
              <div
                key={label}
                className="flex items-center gap-4 rounded-xl bg-white/10 p-4"
              >
                <span className="text-xl">{icon}</span>
                <span className="font-medium">{label}</span>
              </div>
            ))}

          </div>

          <p className="mt-10 text-sm text-blue-200">
            Smart Campus Portal • Academic Project 2026
          </p>

        </div>

        <div className="flex flex-col justify-center p-8 md:p-12">

          <div className="mx-auto w-full max-w-md">

            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-3xl">
              🔐
            </div>

            <p className="text-sm font-bold tracking-widest text-blue-600">
              CAMPUS ACCESS PORTAL
            </p>

            <h2 className="mt-3 text-4xl font-bold text-slate-900">
              Welcome Back
            </h2>

            <p className="mt-3 text-slate-500">
              Access your smart campus workspace.
            </p>

            <AuthForm onLogin={setAuth} />

            <p className="mt-8 text-center text-xs text-slate-400">
              DAV University, Jalandhar
              <br />
              Smart Campus Management System
            </p>

          </div>

        </div>

      </div>

    </main>
  )
} 
  return (
    <main className="min-h-screen bg-slate-100 p-4">
      <div className="mb-4 flex items-center justify-between rounded-xl bg-slate-900 p-4 text-white md:hidden">

  <div className="flex items-center gap-3">
    <img
      src="/dav-logo.png"
      alt="DAV University"
      className="h-10 w-10 rounded-lg bg-white p-1"
    />

    <span className="font-bold">
      DAV UNIVERSITY
    </span>
  </div>

  <button
    type="button"
    aria-expanded={mobileMenuOpen}
    onClick={() => setMobileMenuOpen(previous => !previous)}
    className="rounded-lg bg-blue-600 px-4 py-2"
  >
    {mobileMenuOpen ? '✕ Close' : '☰ Menu'}
  </button>

</div>
  <div className="mx-auto flex max-w-[1600px] flex-col gap-6 md:flex-row">

    {auth && (
  <div className={`${mobileMenuOpen ? 'block' : 'hidden'} md:block md:shrink-0`}>
      <Sidebar
        auth={auth}
        activePage={activePage}
        setActivePage={(page) => {
  setAiSelectedRoom(null)
  setActivePage(page)
  setMobileMenuOpen(false)
}}
        onLogout={() => {
          setAiSelectedRoom(null)
          setAuth(null)
          setActivePage('dashboard')
          setMobileMenuOpen(false)
        }}
      />
      </div>
    )}

    <div className="min-w-0 flex-1 flex flex-col w-full rounded-2xl bg-white p-6 md:p-8 shadow-sm">
      
        <p className="mb-3 font-semibold text-blue-600">
          DAV University, Jalandhar
        </p>

        <h1 className="text-xl font-bold text-slate-900 md:text-3xl">
          AI Powered Smart Campus Management
        </h1>

        <h2 className="mt-1 text-xl font-bold text-slate-900 md:mt-4 md:text-3xl">
          and Classroom Recommendation System
        </h2>

        <p className="mt-4 text-slate-600">
          Find suitable classrooms and manage campus spaces.
        </p> 

      {!auth ? (
  <AuthForm onLogin={setAuth} />
) : (
  <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg bg-blue-50 p-4">
    <p className="font-medium text-slate-800">
      Welcome, {auth.user.name}! Role: {auth.user.role}
    </p>

    <button
      type="button"
      onClick={() => {
  setAiSelectedRoom(null)
  setAuth(null)
  setActivePage('dashboard')
}}
      className="rounded-lg bg-slate-800 px-4 py-2 text-white"
    >
      Logout
    </button>
  </div>
)}
        {auth && activePage === 'classrooms' && (
          <>
        <section className="mt-8">
  <h2 className="text-xl font-bold text-slate-900">
    Classrooms
  </h2>

  <p className="mt-1 text-sm text-slate-500">
    Sample data for practice
  </p>

<div className="mt-4">
  <label
    htmlFor="students"
    className="block font-medium text-slate-700"
  >
    Number of students
  </label>

  <input
    id="students"
    type="number"
    min="1"
    step="1"
    value={students}
    onChange={(event) => setStudents(event.target.value)}
    placeholder="Example: 50"
    className="mt-2 w-full rounded-lg border border-slate-300 p-3"
  />
</div>

{loading && (
  <p className="mt-4 text-blue-600">
    Loading classrooms...
  </p>
)}

{error && (
  <p className="mt-4 text-red-600">
    {error}
  </p>
)}
{!loading &&
  !error &&
  (!hasRecommendationSlot || availabilityReady) &&
  filteredRooms.length === 0 && (
  <p className="mt-4 text-slate-600">
    No classroom matches your requirements.
  </p>
)}
</section> <label className="mt-4 flex items-center gap-2 text-slate-700">
  <input
    type="checkbox"
    checked={needsProjector}
    onChange={(event) => setNeedsProjector(event.target.checked)}
    className="h-4 w-4 accent-blue-600"
  />
  Projector required
</label>

  <div className="mt-4">
  <label
    htmlFor="building"
    className="block font-medium text-slate-700"
  >
    Building
  </label>

  <select
    id="building"
    value={building}
    onChange={(event) => setBuilding(event.target.value)}
    className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3"
  >
    <option value="">All buildings</option>
    {[...new Set(rooms.map(room => room.building))].sort().map(item => (
     <option key={item} value={item}>
    {item}
    </option>
))}
  </select>
</div> 

<div className="mt-5 grid gap-4 sm:grid-cols-3">
  <label className="block font-medium text-slate-700">
    Recommendation date
    <input
      type="date"
      value={recommendationDate}
      onChange={event => setRecommendationDate(event.target.value)}
      className="mt-2 w-full rounded-lg border border-slate-300 p-3"
    />
  </label>

  <label className="block font-medium text-slate-700">
    Start time
    <input
      type="time"
      step={60}
      value={recommendationStart}
      onChange={event => setRecommendationStart(event.target.value)}
      className="mt-2 w-full rounded-lg border border-slate-300 p-3"
    />
  </label>

  <label className="block font-medium text-slate-700">
    End time
    <input
      type="time"
      step={60}
      value={recommendationEnd}
      onChange={event => setRecommendationEnd(event.target.value)}
      className="mt-2 w-full rounded-lg border border-slate-300 p-3"
    />
  </label>
</div>

<p className="mt-2 text-sm text-slate-500">
  Select all three fields to check room availability.
  Times are campus local time.
</p>

{!hasRecommendationSlot && (
  <p className="mt-2 text-amber-700">
    Date and time are not selected. Room availability has not been checked.
  </p>
)}

{hasRecommendationSlot &&
  (!recommendationDate || !recommendationStart || !recommendationEnd) && (
    <p className="mt-3 text-amber-700">
      Availability check karne ke liye date, start aur end time bharo.
    </p>
  )}

{availabilityLoading && (
  <p className="mt-3 text-slate-500">
    Available classrooms check ho rahe hain...
  </p>
)}

{availabilityError && (
  <p role="alert" className="mt-3 text-red-600">
    {availabilityError}
  </p>
)}

  <button
  type="button"
  onClick={() => {
    setStudents('')
    setNeedsProjector(false)
    setBuilding('')
    setRecommendationDate('')
    setRecommendationStart('')
    setRecommendationEnd('')
  }}
  className="mt-4 rounded-lg bg-slate-200 px-4 py-2 font-medium text-slate-800 hover:bg-slate-300"
>
  Reset filters
</button>
  {recommendedRoom && (
  <div className="mt-6 rounded-xl border border-green-200 bg-green-50 p-5">
    <h3 className="text-lg font-bold text-green-800">
      Recommended: Room {recommendedRoom.name}
    </h3>

    <p className="mt-2 text-green-700">
      This room meets your requirements and has the fewest extra seats.
    </p>

    <p className="mt-1 text-green-700">
      Extra seats: {recommendedRoom.capacity - Number(students)}
    </p>
  </div>
)}
 <div className="mt-4 grid gap-4">
  {filteredRooms.map((room) => (
    <div
      key={room.id}
      className="rounded-xl border border-slate-200 p-5"
    >
      <h3 className="text-lg font-semibold text-blue-700">
        Room {room.name}
      </h3>
      <p className="mt-2 text-slate-600">
        Building: {room.building}
      </p>
      <p className="text-slate-600">
        Capacity: {room.capacity} students
      </p>
      <p className="text-slate-600">
        Projector: {room.projector ? 'Yes' : 'No'}
      </p>
    </div>
  ))}
</div>
</>
)}
{auth && activePage === 'assistant' && (
  <AIAssistant
  rooms={rooms}
  onBookRoom={(room) => {
    setAiSelectedRoom(room)
    setActivePage('booking')
    window.scrollTo(0, 0)
  }}
/>
)}
{auth?.user.role === 'admin' && activePage === 'dashboard' && (
  <AdminDashboard
    auth={auth}
    bookingVersion={bookingVersion}
    setActivePage={(page) => {
      setAiSelectedRoom(null)
      setActivePage(page)
}}
  />
)}
{auth?.user?.role === 'student' && activePage === 'dashboard' && (
  <StudentDashboard
    auth={auth}
    setActivePage={setActivePage}
  />
)}

{auth?.user?.role === 'faculty' && activePage === 'dashboard' && (
  <FacultyDashboard
    auth={auth}
    setActivePage={setActivePage}
  />
)}

{auth?.user?.role === 'faculty' && activePage === 'faculty-attendance' && (
  <FacultyAttendance auth={auth} />
)}

{auth?.user?.role === 'faculty' && activePage === 'faculty-reports' && (
  <FacultyReports auth={auth} />
)}

{auth?.user?.role === 'admin' && activePage === 'admin-attendance' && (
  <AdminAttendance auth={auth} />
)}

{auth?.user?.role === 'student' && activePage === 'profile' && (
  <StudentProfile auth={auth} />
)}

{auth?.user?.role === 'student' && activePage === 'attendance' && (
  <MarkAttendance auth={auth} />
)}

{auth?.user?.role === 'student' && activePage === 'attendance-history' && (
  <AttendanceHistory auth={auth} />
)}

{auth?.user.role === 'admin' && activePage === 'manage' && (
  <ClassroomManagement
  auth={auth}
  onRoomAdded={() => setBookingVersion(v => v + 1)}
/>
)}
{auth?.user?.role === 'admin' && activePage === 'timetable' && (
  <TimetableManagement
    auth={auth}
    rooms={rooms}
  />
)}


{auth?.user.role === 'admin' && activePage === 'analytics' && (
  <CampusAnalytics
    rooms={rooms}
    auth={auth}
    bookingVersion={bookingVersion}
  />
)}
{auth?.user.role === 'admin' && activePage === 'accounts' && (
  <AccountManagement auth={auth} />
)}

{auth && activePage === 'booking' && (
  <BookingForm
  
    rooms={rooms}
    auth={auth}
    recommendedRoom={aiSelectedRoom || recommendedRoom}
    aiSelectedRoom={aiSelectedRoom}
    recommendationDate={!aiSelectedRoom && availabilityReady ? recommendationDate : ''}
    recommendationStart={!aiSelectedRoom && availabilityReady ? recommendationStart : ''}
    recommendationEnd={!aiSelectedRoom && availabilityReady ? recommendationEnd : ''}
    onBooked={() => {
  setBookingVersion(value => value + 1)
  setAiSelectedRoom(null)
}}
  />
)}

 {auth && activePage === 'history' &&(
  <BookingList
    key={auth.user.id}
    auth={auth}
    bookingVersion={bookingVersion}
    onCancelled={() => setBookingVersion(value => value + 1)}
  />
)}

      </div>
      </div>
    </main>
  )
}

export default App 
