export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-[#EEF0F2] px-4 py-8 sm:px-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="mx-auto max-w-7xl space-y-6 animate-pulse">
        <div className="rounded-2xl border border-[#D7DCE2] bg-white p-6">
          <div className="h-3 w-40 rounded-full bg-[#EEF0F2]" />
          <div className="mt-3 h-8 w-72 rounded-lg bg-[#E2E6EC]" />
          <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
            {[0, 1, 2, 3, 4].map((k) => (
              <div key={k} className="h-20 rounded-xl border border-[#E2E6EC] bg-[#F7F8FA]" />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div className="h-80 rounded-2xl border border-[#D7DCE2] bg-white" />
          <div className="h-80 rounded-2xl border border-[#D7DCE2] bg-white" />
        </div>
        <div className="h-64 rounded-2xl border border-[#D7DCE2] bg-white" />
      </div>
    </div>
  );
}
