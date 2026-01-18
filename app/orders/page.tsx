"use client";

import { useState, useMemo } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Sidebar } from "@/components/Sidebar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Search,
  Package,
  Clock,
  CheckCircle,
  Truck,
  XCircle,
  RefreshCw,
  ChevronDown,
} from "lucide-react";
import { cn, type VendorTable } from "@/lib/utils";
import { toast } from "sonner";

type OrderStatus = "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";

interface Order {
  _id: string;
  _creationTime: number;
  orderId: string;
  status: OrderStatus;
  designerId: string;
  designerName: string;
  designerEmail?: string;
  vendorTable: VendorTable;
  vendorId: string;
  vendorName: string;
  productId: string;
  sku: string;
  productName: string;
  price: number;
  unit: string;
  quantity: number;
  totalAmount: number;
  orderedAt: number;
  updatedAt: number;
  notes?: string;
}

const statusConfig: Record<OrderStatus, { label: string; icon: React.ElementType; color: string }> = {
  pending: { label: "Pending", icon: Clock, color: "bg-amber-100 text-amber-700" },
  confirmed: { label: "Confirmed", icon: CheckCircle, color: "bg-blue-100 text-blue-700" },
  processing: { label: "Processing", icon: RefreshCw, color: "bg-purple-100 text-purple-700" },
  shipped: { label: "Shipped", icon: Truck, color: "bg-indigo-100 text-indigo-700" },
  delivered: { label: "Delivered", icon: CheckCircle, color: "bg-green-100 text-green-700" },
  cancelled: { label: "Cancelled", icon: XCircle, color: "bg-red-100 text-red-700" },
};

const statusOptions: OrderStatus[] = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

export default function OrdersPage() {
  const [filterStatus, setFilterStatus] = useState<OrderStatus | "all">("all");
  const [filterVendor, setFilterVendor] = useState<VendorTable | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const ordersData = useQuery(api.orders.listOrders, {
    status: filterStatus === "all" ? undefined : filterStatus,
    vendorTable: filterVendor === "all" ? undefined : filterVendor,
    limit: 100,
  });
  const orders = (ordersData as Order[]) ?? [];

  const orderStats = useQuery(api.orders.getOrderStats);
  const vendors = useQuery(api.vendors.listVendors);

  const updateStatus = useMutation(api.orders.updateOrderStatus);

  const filteredOrders = useMemo(() => {
    if (!searchQuery.trim()) return orders;
    const query = searchQuery.toLowerCase();
    return orders.filter(
      (o) =>
        o.orderId.toLowerCase().includes(query) ||
        o.designerName.toLowerCase().includes(query) ||
        o.productName.toLowerCase().includes(query) ||
        o.sku.toLowerCase().includes(query)
    );
  }, [orders, searchQuery]);

  const handleStatusChange = async (orderId: string, newStatus: OrderStatus) => {
    try {
      await updateStatus({ orderId, status: newStatus });
      toast.success(`Order ${orderId} updated to ${newStatus}`);
    } catch (error) {
      toast.error("Failed to update order status");
    }
  };

  return (
    <div className="flex min-h-screen bg-[#fafaf9]">
      <Sidebar />

      <main className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="bg-white border-b border-stone-200 px-6 py-4 sticky top-0 z-30">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-stone-900">Orders</h2>
              <p className="text-sm text-stone-500">Manage designer orders from snap-source</p>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 p-6 space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {statusOptions.map((status) => {
              const config = statusConfig[status];
              const Icon = config.icon;
              const count = orderStats?.[status] ?? 0;

              return (
                <button
                  key={status}
                  onClick={() => setFilterStatus(filterStatus === status ? "all" : status)}
                  className={cn(
                    "p-4 rounded-xl border transition-all",
                    filterStatus === status
                      ? "border-[#e86f3a] bg-[#fef7f4] ring-1 ring-[#e86f3a]"
                      : "border-stone-200 bg-white hover:border-stone-300"
                  )}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Icon className={cn("w-4 h-4", config.color.split(" ")[1])} />
                    <span className="text-xs font-medium text-stone-500 capitalize">{config.label}</span>
                  </div>
                  <p className="text-2xl font-semibold text-stone-900">{count}</p>
                </button>
              );
            })}
          </div>

          {/* Filters */}
          <Card>
            <CardContent className="p-4">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex-1 min-w-[200px]">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                    <Input
                      placeholder="Search orders..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>

                <select
                  value={filterVendor}
                  onChange={(e) => setFilterVendor(e.target.value as VendorTable | "all")}
                  className="px-3 py-2 bg-white border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#e86f3a]/20"
                >
                  <option value="all">All Vendors</option>
                  {vendors?.map((v) => (
                    <option key={v.id} value={v.id}>{v.name}</option>
                  ))}
                </select>

                {(filterStatus !== "all" || filterVendor !== "all") && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setFilterStatus("all");
                      setFilterVendor("all");
                    }}
                  >
                    Clear filters
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Orders List */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Orders</CardTitle>
                <Badge variant="default">{filteredOrders.length} orders</Badge>
              </div>
            </CardHeader>

            <CardContent>
              {ordersData === undefined ? (
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="h-20 bg-stone-100 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Package className="w-12 h-12 text-stone-300 mb-3" />
                  <p className="text-stone-500 font-medium">No orders found</p>
                  <p className="text-sm text-stone-400 mt-1">
                    Orders will appear here when placed via snap-source
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((order) => (
                    <OrderRow
                      key={order._id}
                      order={order}
                      onStatusChange={handleStatusChange}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

function OrderRow({
  order,
  onStatusChange,
}: {
  order: Order;
  onStatusChange: (orderId: string, status: OrderStatus) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const config = statusConfig[order.status];
  const Icon = config.icon;

  return (
    <div className="border border-stone-200 rounded-lg overflow-hidden">
      {/* Main row */}
      <div
        className="flex items-center gap-4 p-4 cursor-pointer hover:bg-stone-50"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-stone-900">{order.orderId}</span>
            <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium", config.color)}>
              <Icon className="w-3 h-3" />
              {config.label}
            </span>
          </div>
          <p className="text-sm text-stone-500 truncate">
            {order.productName} - {order.designerName}
          </p>
        </div>

        <div className="text-right shrink-0">
          <p className="font-medium text-stone-900">
            ${order.totalAmount.toLocaleString("en-IN")}
          </p>
          <p className="text-xs text-stone-400">
            {new Date(order.orderedAt).toLocaleDateString()}
          </p>
        </div>

        <ChevronDown
          className={cn(
            "w-5 h-5 text-stone-400 transition-transform",
            isExpanded && "rotate-180"
          )}
        />
      </div>

      {/* Expanded details */}
      {isExpanded && (
        <div className="border-t border-stone-100 p-4 bg-stone-50">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div>
              <p className="text-xs text-stone-400 mb-1">Designer</p>
              <p className="text-sm font-medium text-stone-900">{order.designerName}</p>
              {order.designerEmail && (
                <p className="text-xs text-stone-500">{order.designerEmail}</p>
              )}
            </div>
            <div>
              <p className="text-xs text-stone-400 mb-1">Product</p>
              <p className="text-sm font-medium text-stone-900">{order.productName}</p>
              <p className="text-xs text-stone-500">SKU: {order.sku}</p>
            </div>
            <div>
              <p className="text-xs text-stone-400 mb-1">Quantity</p>
              <p className="text-sm font-medium text-stone-900">
                {order.quantity} {order.unit}
              </p>
              <p className="text-xs text-stone-500">@ ${order.price}/{order.unit}</p>
            </div>
            <div>
              <p className="text-xs text-stone-400 mb-1">Vendor</p>
              <p className="text-sm font-medium text-stone-900">{order.vendorName}</p>
              <p className="text-xs text-stone-500">{order.vendorTable}</p>
            </div>
          </div>

          {order.notes && (
            <div className="mb-4 p-3 bg-white rounded border border-stone-200">
              <p className="text-xs text-stone-400 mb-1">Notes</p>
              <p className="text-sm text-stone-700">{order.notes}</p>
            </div>
          )}

          {/* Status update */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-stone-500">Update status:</span>
            <div className="flex flex-wrap gap-2">
              {statusOptions.map((status) => (
                <button
                  key={status}
                  onClick={(e) => {
                    e.stopPropagation();
                    onStatusChange(order.orderId, status);
                  }}
                  disabled={status === order.status}
                  className={cn(
                    "px-3 py-1 rounded text-xs font-medium transition-colors",
                    status === order.status
                      ? "bg-stone-200 text-stone-400 cursor-not-allowed"
                      : "bg-white border border-stone-200 text-stone-700 hover:border-[#e86f3a] hover:text-[#e86f3a]"
                  )}
                >
                  {statusConfig[status].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
