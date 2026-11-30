export default function Sidebar({
  auth,
  activePage,
  setActivePage,
  onLogout
}) {
const menu = auth?.user?.role === 'student'
  ? [
      { id: 'dashboard', icon: '▦', label: 'Dashboard' },
      { id: 'attendance', icon: '✓', label: 'Mark Attendance' },
      { id: 'attendance-history', icon: '☷', label: 'Attendance History' },
      { id: 'profile', icon: '👤', label: 'My Profile' }
    ]
  : [
      { id: 'dashboard', icon: '▦', label: 'Dashboard' },
      { id: 'assistant', icon: '✦', label: 'AI Campus Assistant' },
      { id: 'classrooms', icon: '⌕', label: 'Find Classrooms' },
      { id: 'booking', icon: '▣', label: 'Book a Classroom' },
      { id: 'history', icon: '☷', label: 'Booking History' },
   ...(auth?.user?.role === 'faculty'
  ? [
      { id: 'faculty-attendance', icon: '✓', label: 'Attendance Management' },
      { id: 'faculty-reports', icon: '▥', label: 'Attendance Reports' }
    ]
  : []),
     ...(auth?.user?.role === 'admin'
  ? [
      { id: 'manage', icon: '⚙', label: 'Manage Classrooms' },
      { id: 'timetable', icon: '▦', label: 'Manage Timetable' },
      { id: 'accounts', icon: '👥', label: 'Account Management' },
      { id: 'analytics', icon: '▥', label: 'Campus Analytics' },
      { id: 'admin-attendance', icon: '✓', label: 'Attendance Reports' }
    ]
  : [])
    ]

  return (
    <aside className="flex w-full flex-col rounded-2xl bg-slate-900 p-5 text-white shadow-xl md:w-64 md:shrink-0">

      <div className="mb-8 border-b border-slate-700 pb-6">
        <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-xl bg-white p-2 shadow-lg">
  <img
    src="/dav-logo.png"
    alt="DAV University Logo"
    className="h-full w-full object-contain"
  />
</div>
          
        

        <h2 className="text-xl font-bold">
          DAV UNIVERSITY
        </h2>

        <p className="mt-1 text-xs tracking-widest text-blue-300">
          SMART CAMPUS PORTAL
        </p>

        <p className="mt-2 text-sm text-slate-400">
          Jalandhar, Punjab
        </p>
      </div>

      <p className="mb-3 text-xs font-semibold tracking-widest text-slate-400">
        WORKSPACE
      </p>

      <nav className="flex flex-col gap-2">
        {menu.map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActivePage(item.id)}
            aria-current={activePage === item.id ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition-all duration-200 ${
              activePage === item.id
                ? 'bg-blue-600 text-white shadow-lg'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <span className="text-xl">{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>

      <div className="mt-auto pt-10">
        <div className="rounded-xl bg-slate-800 p-4">
          <p className="font-semibold">
            {auth?.user?.name}
          </p>

          <p className="mt-1 text-xs uppercase tracking-wider text-blue-300">
            {auth?.user?.role}
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="mt-4 w-full rounded-xl bg-red-500/10 px-4 py-3 text-left font-medium text-red-300 transition hover:bg-red-600 hover:text-white"
        >
          ↪ Logout
        </button>

        <p className="mt-6 text-center text-xs text-slate-500">
          Smart Campus System · 2026
        </p>
      </div>

    </aside>
  )
}