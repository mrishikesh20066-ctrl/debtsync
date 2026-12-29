import { Sidebar } from "@/components/layout/Sidebar";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50">
      <Sidebar />
      <main className="flex-1 min-w-0 pb-20 md:pb-0 p-4 md:p-8">
        {children}
      </main>
      <MobileBottomNav />
    </div>
  );
}
