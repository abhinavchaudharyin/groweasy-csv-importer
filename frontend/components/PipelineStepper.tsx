"use client";

export type Stage = "upload" | "preview" | "processing" | "results";

const STAGES: { key: Stage; label: string; hint: string }[] = [
  { key: "upload", label: "Upload", hint: "Drop a CSV" },
  { key: "preview", label: "Preview", hint: "No AI yet" },
  { key: "processing", label: "Extract", hint: "AI mapping" },
  { key: "results", label: "Import", hint: "Into GrowEasy" },
];

export function PipelineStepper({ stage }: { stage: Stage }) {
  const currentIndex = STAGES.findIndex((s) => s.key === stage);

  return (
    <div className="w-full">
      <div className="flex items-center">
        {STAGES.map((s, i) => {
          const done = i < currentIndex;
          const active = i === currentIndex;
          return (
            <div key={s.key} className="flex flex-1 items-center last:flex-none">
              <div className="flex flex-col items-center gap-2">
                <div
                  className={[
                    "flex h-9 w-9 items-center justify-center rounded-full border font-mono text-xs transition-colors",
                    done
                      ? "border-teal-400 bg-teal-400/10 text-teal-400"
                      : active
                      ? "border-amber-400 bg-amber-400/10 text-amber-400"
                      : "border-base-600 text-base-600",
                  ].join(" ")}
                >
                  {done ? "✓" : i + 1}
                </div>
                <div className="text-center">
                  <div
                    className={[
                      "font-display text-sm",
                      active ? "text-paper" : done ? "text-teal-400/80" : "text-base-600",
                    ].join(" ")}
                  >
                    {s.label}
                  </div>
                  <div className="text-[11px] text-base-600">{s.hint}</div>
                </div>
              </div>
              {i < STAGES.length - 1 && (
                <div className="mx-3 mt-[-22px] h-px flex-1 bg-gradient-to-r from-base-600 via-base-600 to-base-600">
                  <div
                    className={[
                      "h-px transition-all duration-500",
                      i < currentIndex ? "w-full bg-teal-400" : "w-0 bg-amber-400",
                    ].join(" ")}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
