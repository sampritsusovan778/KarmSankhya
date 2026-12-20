export default function CatalogLoading() {
  return (
    <div className="min-h-screen bg-[#EEF0F2] px-4 py-8 sm:px-6" aria-busy="true" aria-label="Loading learning library">
      <div className="mx-auto max-w-7xl space-y-6 animate-pulse">
        <div className="space-y-2">
          <div className="h-3 w-48 rounded-full bg-[#D7DCE2]" />
          <div className="h-8 w-96 max-w-full rounded-lg bg-[#D7DCE2]" />
        </div>
        <div className="h-14 rounded-2xl border border-[#D7DCE2] bg-white" />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <div key={k} className="h-72 rounded-2xl border border-[#D7DCE2] bg-white" />
          ))}
        </div>
      </div>
    </div>
  );
}
