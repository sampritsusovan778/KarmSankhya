export default function AuditLoading() {
  return (
    <div className="min-h-screen bg-[#EEF0F2] px-4 py-8 sm:px-6" aria-busy="true" aria-label="Loading audit trail">
      <div className="mx-auto max-w-7xl space-y-5 animate-pulse">
        <div className="space-y-2">
          <div className="h-3 w-40 rounded-full bg-[#D7DCE2]" />
          <div className="h-8 w-64 rounded-lg bg-[#D7DCE2]" />
        </div>
        <div className="h-32 rounded-2xl border border-[#D7DCE2] bg-white" />
        <div className="h-96 rounded-2xl border border-[#D7DCE2] bg-white" />
      </div>
    </div>
  );
}
