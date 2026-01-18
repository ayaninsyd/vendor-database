import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

// Order status type
export type OrderStatus = "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";

// List all orders with optional filters
export const listOrders = query({
  args: {
    status: v.optional(
      v.union(
        v.literal("pending"),
        v.literal("confirmed"),
        v.literal("processing"),
        v.literal("shipped"),
        v.literal("delivered"),
        v.literal("cancelled")
      )
    ),
    vendorTable: v.optional(
      v.union(
        v.literal("vendor_a"),
        v.literal("vendor_b"),
        v.literal("vendor_c")
      )
    ),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let ordersQuery;

    if (args.status && args.vendorTable) {
      ordersQuery = ctx.db
        .query("designer_orders")
        .withIndex("by_vendor", (q) =>
          q.eq("vendorTable", args.vendorTable!).eq("status", args.status!)
        );
    } else if (args.status) {
      ordersQuery = ctx.db
        .query("designer_orders")
        .withIndex("by_status", (q) => q.eq("status", args.status!));
    } else {
      ordersQuery = ctx.db
        .query("designer_orders")
        .withIndex("by_orderedAt");
    }

    const orders = await ordersQuery.order("desc").take(args.limit ?? 100);
    return orders;
  },
});

// Get a specific order by orderId
export const getOrder = query({
  args: {
    orderId: v.string(),
  },
  handler: async (ctx, args) => {
    const order = await ctx.db
      .query("designer_orders")
      .withIndex("by_orderId", (q) => q.eq("orderId", args.orderId))
      .first();
    return order;
  },
});

// Get order counts by status
export const getOrderStats = query({
  args: {},
  handler: async (ctx) => {
    const allOrders = await ctx.db.query("designer_orders").collect();
    
    const stats = {
      total: allOrders.length,
      pending: 0,
      confirmed: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };

    for (const order of allOrders) {
      stats[order.status]++;
    }

    return stats;
  },
});

// Create a new order (called by snap-source via HTTP API)
export const createOrder = mutation({
  args: {
    orderId: v.string(),
    designerId: v.string(),
    designerName: v.string(),
    designerEmail: v.optional(v.string()),
    vendorTable: v.union(
      v.literal("vendor_a"),
      v.literal("vendor_b"),
      v.literal("vendor_c")
    ),
    vendorId: v.string(),
    vendorName: v.string(),
    productId: v.string(),
    sku: v.string(),
    productName: v.string(),
    price: v.number(),
    unit: v.string(),
    quantity: v.number(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Check if order already exists
    const existing = await ctx.db
      .query("designer_orders")
      .withIndex("by_orderId", (q) => q.eq("orderId", args.orderId))
      .first();

    if (existing) {
      throw new Error(`Order ${args.orderId} already exists`);
    }

    const now = Date.now();
    const totalAmount = args.price * args.quantity;

    const id = await ctx.db.insert("designer_orders", {
      ...args,
      status: "pending",
      totalAmount,
      orderedAt: now,
      updatedAt: now,
    });

    return { id, orderId: args.orderId };
  },
});

// Update order status
export const updateOrderStatus = mutation({
  args: {
    orderId: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("confirmed"),
      v.literal("processing"),
      v.literal("shipped"),
      v.literal("delivered"),
      v.literal("cancelled")
    ),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const order = await ctx.db
      .query("designer_orders")
      .withIndex("by_orderId", (q) => q.eq("orderId", args.orderId))
      .first();

    if (!order) {
      throw new Error(`Order ${args.orderId} not found`);
    }

    await ctx.db.patch(order._id, {
      status: args.status,
      updatedAt: Date.now(),
      ...(args.notes !== undefined ? { notes: args.notes } : {}),
    });

    return { success: true, orderId: args.orderId, status: args.status };
  },
});

// Delete an order (admin only)
export const deleteOrder = mutation({
  args: {
    orderId: v.string(),
  },
  handler: async (ctx, args) => {
    const order = await ctx.db
      .query("designer_orders")
      .withIndex("by_orderId", (q) => q.eq("orderId", args.orderId))
      .first();

    if (!order) {
      throw new Error(`Order ${args.orderId} not found`);
    }

    await ctx.db.delete(order._id);
    return { success: true, orderId: args.orderId };
  },
});
