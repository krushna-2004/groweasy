interface Props {
  columns: string[];
  rows: Record<string, string>[];
  maxHeight?: string;
  emptyLabel?: string;
}

export default function DataTable({
  columns,
  rows,
  maxHeight = "60vh",
  emptyLabel = "No rows to display",
}: Props) {
  if (!rows.length) {
    return (
      <div className="rounded-lg border border-black/10 dark:border-white/10 p-8 text-center text-sm text-black/50 dark:text-white/40">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div
      className="overflow-auto rounded-lg border border-black/10 dark:border-white/10"
      style={{ maxHeight }}
    >
      <table className="min-w-full border-collapse text-left text-xs font-mono">
        <thead className="sticky top-0 z-10 bg-[#EEF2EE] dark:bg-[#101815]">
          <tr>
            <th className="border-b border-black/10 dark:border-white/10 px-3 py-2 text-black/40 dark:text-white/30 font-semibold w-10">
              #
            </th>
            {columns.map((col) => (
              <th
                key={col}
                className="whitespace-nowrap border-b border-black/10 dark:border-white/10 px-3 py-2 font-semibold text-brand-700 dark:text-brand-100"
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={i}
              className="odd:bg-black/[0.015] dark:odd:bg-white/[0.02] hover:bg-brand-500/5"
            >
              <td className="border-b border-black/5 dark:border-white/5 px-3 py-1.5 text-black/30 dark:text-white/25">
                {i + 1}
              </td>
              {columns.map((col) => (
                <td
                  key={col}
                  className="whitespace-nowrap border-b border-black/5 dark:border-white/5 px-3 py-1.5"
                >
                  {row[col] ?? ""}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
