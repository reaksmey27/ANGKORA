function AdminModulePlaceholder({ title }) {
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#059669]">
        Admin module
      </p>
      <h1 className="mt-2 font-display text-2xl font-bold">{title}</h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-stone-600">
        This section is not wired to live data yet. No sample records or
        placeholder metrics are shown.
      </p>
    </section>
  );
}

export { AdminModulePlaceholder };
