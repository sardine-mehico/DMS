import { TopBar } from "./TopBar";

export function AppShell({
  children,
  stats,
}: {
  children: React.ReactNode;
  stats?: { total: number; expiring: number; inbox?: number };
}) {
  return (
    <div className="flex flex-col h-screen overflow-hidden text-[var(--ink)] text-sm">
      <TopBar stats={stats} />
      <main className="flex-1 overflow-hidden flex flex-col">{children}</main>
    </div>
  );
}
