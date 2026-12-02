import { PageHeader } from "@/components/app-shell/page-header";
import { PageShell } from "@/components/app-shell/page-shell";
import { Skeleton } from "@/components/ui/skeleton";

export default function SettingsLoading() {
  return (
    <PageShell title="Settings">
      <PageHeader
        title="Settings"
        description="A small set of controls. The rest of Sifty stays out of your way."
      />
      {/* Delayed so fast loads never flash it; inline because `.animate-fade-in` resets the delay. */}
      <div
        role="status"
        aria-label="Loading settings"
        className="animate-fade-in"
        style={{ animationDelay: "300ms" }}
      >
        {[64, 40, 112].map((height, i) => (
          <section key={height} className="mt-6">
            <Skeleton className="mb-2.5 h-3 w-20 rounded" />
            {i === 0 ? <Skeleton className="mb-3 h-3.5 w-64 max-w-full rounded" /> : null}
            <Skeleton className="max-w-2xl rounded-[var(--radius-md)]" style={{ height }} />
          </section>
        ))}
      </div>
    </PageShell>
  );
}
