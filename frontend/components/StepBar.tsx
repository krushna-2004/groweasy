import { Step } from "@/lib/types";

const STEPS: { key: Step; letter: string; label: string }[] = [
  { key: "upload", letter: "A", label: "Upload" },
  { key: "preview", letter: "B", label: "Preview" },
  { key: "processing", letter: "C", label: "Import" },
  { key: "result", letter: "D", label: "Result" },
];

export default function StepBar({ current }: { current: Step }) {
  const currentIndex = STEPS.findIndex((s) => s.key === current);

  return (
    <div className="flex items-center gap-0 font-mono text-xs">
      {STEPS.map((s, i) => {
        const active = i === currentIndex;
        const done = i < currentIndex;
        return (
          <div key={s.key} className="flex items-center">
            <div
              className={[
                "flex items-center gap-2 rounded-md px-3 py-1.5 border transition-colors",
                active
                  ? "border-brand-600 bg-brand-500/10 text-brand-700 dark:text-brand-100"
                  : done
                  ? "border-brand-600/40 text-brand-700/70 dark:text-brand-200/70"
                  : "border-black/10 dark:border-white/10 text-black/40 dark:text-white/30",
              ].join(" ")}
            >
              <span
                className={[
                  "flex h-5 w-5 items-center justify-center rounded-sm text-[11px] font-bold",
                  active || done
                    ? "bg-brand-600 text-white"
                    : "bg-black/10 dark:bg-white/10",
                ].join(" ")}
              >
                {s.letter}
              </span>
              <span className="hidden sm:inline">{s.label}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={[
                  "h-px w-4 sm:w-8",
                  done ? "bg-brand-600/60" : "bg-black/10 dark:bg-white/10",
                ].join(" ")}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
