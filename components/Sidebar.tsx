"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
  Database,
  Package,
  ShoppingCart,
  Upload,
  TestTube,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  {
    name: "Products",
    href: "/products",
    icon: Package,
    description: "View vendor products",
  },
  {
    name: "Orders",
    href: "/orders",
    icon: ShoppingCart,
    description: "Manage designer orders",
  },
  {
    name: "Seeding",
    href: "/seeding",
    icon: Upload,
    description: "Upload CSV data",
  },
  {
    name: "API Testing",
    href: "/api-testing",
    icon: TestTube,
    description: "Test search endpoints",
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const orderStats = useQuery(api.orders.getOrderStats);
  const pendingOrders = orderStats?.pending ?? 0;

  return (
    <aside className="w-64 bg-white border-r border-stone-200 flex flex-col h-screen sticky top-0">
      {/* Logo */}
      <div className="p-4 border-b border-stone-100">
        <Link href="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#e86f3a] flex items-center justify-center">
            <Database className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-semibold text-stone-900">
              Vendor <span className="text-[#e86f3a]">Database</span>
            </h1>
            <p className="text-xs text-stone-500">Admin Panel</p>
          </div>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors group relative",
                isActive
                  ? "bg-[#fef7f4] text-[#e86f3a]"
                  : "text-stone-600 hover:bg-stone-50 hover:text-stone-900"
              )}
            >
              <Icon
                className={cn(
                  "w-5 h-5 shrink-0",
                  isActive ? "text-[#e86f3a]" : "text-stone-400 group-hover:text-stone-600"
                )}
              />
              <div className="flex-1 min-w-0">
                <span className="font-medium text-sm">{item.name}</span>
                <p
                  className={cn(
                    "text-xs truncate",
                    isActive ? "text-[#e86f3a]/70" : "text-stone-400"
                  )}
                >
                  {item.description}
                </p>
              </div>
              
              {/* Badge for pending orders */}
              {item.name === "Orders" && pendingOrders > 0 && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 min-w-5 h-5 flex items-center justify-center rounded-full bg-[#e86f3a] text-white text-xs font-medium">
                  {pendingOrders}
                </span>
              )}
              
              {isActive && (
                <ChevronRight className="w-4 h-4 text-[#e86f3a] shrink-0" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-stone-100">
        <p className="text-xs text-stone-400 text-center">
          Vendor Database v1.0
        </p>
      </div>
    </aside>
  );
}
