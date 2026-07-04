"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrainCircuit } from "lucide-react";
import clsx from "clsx";

const links = [
  { href: "/meetings", label: "Meetings" },
  { href: "/chat", label: "Chat" },
];

export function Navbar() {
  const path = usePathname();

  return (
    <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-sm sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link
          href="/meetings"
          className="flex items-center gap-2 font-bold text-slate-100 hover:text-violet-300 transition-colors"
        >
          <BrainCircuit size={22} className="text-violet-400" />
          Recall
        </Link>

        <div className="flex items-center gap-1">
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={clsx(
                "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
                path.startsWith(href)
                  ? "bg-slate-800 text-slate-100"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
              )}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}
