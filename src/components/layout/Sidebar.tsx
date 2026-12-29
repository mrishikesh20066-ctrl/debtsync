"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  ArrowUpRight,
  ArrowDownLeft,
  ShieldCheck,
  MessageSquare,
  Users,
  Bell,
} from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/lending", label: "My Lending", icon: ArrowUpRight },
  { href: "/borrowing", label: "My Borrowing", icon: ArrowDownLeft },
  { href: "/approvals", label: "Approvals", icon: ShieldCheck },
  { href: "/messages", label: "Messages", icon: MessageSquare },
  { href: "/friends", label: "Friends", icon: Users },
  { href: "/notifications", label: "Notifications", icon: Bell },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex md:flex-col w-64 shrink-0 border-r border-emerald-500/15 bg-[#060c09]/95 backdrop-blur-xl px-4 py-6">
      {/* Brand Logo */}
      <Link href="/dashboard" className="flex items-center gap-3 px-2 mb-8 group">
        <img
          src="/debtsync-logo.png"
          alt="DebtSync Logo"
          className="h-9 w-9 rounded-xl object-contain ring-1 ring-emerald-400/25 shadow-md shadow-emerald-950/60 group-hover:scale-105 transition-transform"
        />
        <span className="text-lg font-semibold tracking-tight text-white">
          Debt<span className="text-emerald-400">Sync</span>
        </span>
      </Link>

      {/* Navigation */}
      <nav className="flex-1 space-y-1">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "text-emerald-300"
                  : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/60"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  className="absolute inset-0 rounded-xl bg-emerald-500/12 border border-emerald-500/25 shadow-[inset_0_1px_0_rgba(52,211,153,0.12)]"
                />
              )}
              <Icon
                className={`relative z-10 h-4 w-4 ${
                  isActive ? "text-emerald-400" : "text-zinc-500"
                }`}
              />
              <span className="relative z-10">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Subtle footer badge */}
      <div className="mt-auto rounded-xl border border-emerald-500/15 bg-emerald-950/20 px-3.5 py-3">
        <p className="text-[11px] font-medium text-emerald-400">
          Track • Settle • Stay in Sync
        </p>
        <p className="text-[11px] text-zinc-500 mt-0.5">
          All balances synced in INR
        </p>
      </div>
    </aside>
  );
}
