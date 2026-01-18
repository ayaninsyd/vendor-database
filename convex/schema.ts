import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Shared product validator - same schema as vendor_products in main app
const productValidator = {
  vendorId: v.string(),
  vendorName: v.string(),
  vendorContact: v.string(),
  vendorPhone: v.optional(v.string()),
  sku: v.string(),
  name: v.string(),
  price: v.number(),
  unit: v.string(),
  stock: v.number(),
  imageUrl: v.string(),
  embedding: v.array(v.float64()),
  attributes: v.object({
    category: v.string(),
    color: v.string(),
    material: v.string(),
    finish: v.string(),
  }),
  // NLP fields for enhanced search
  description: v.optional(v.string()),
  tags: v.optional(v.array(v.string())),
  priceRange: v.optional(v.string()),
  applications: v.optional(v.array(v.string())),
  style: v.optional(v.string()),
};

// Order status enum
const orderStatusValidator = v.union(
  v.literal("pending"),
  v.literal("confirmed"),
  v.literal("processing"),
  v.literal("shipped"),
  v.literal("delivered"),
  v.literal("cancelled")
);

// Designer order validator - orders placed by snap-source
const designerOrderValidator = {
  // Order info
  orderId: v.string(), // External order ID from snap-source
  status: orderStatusValidator,
  
  // Designer/customer info
  designerId: v.string(),
  designerName: v.string(),
  designerEmail: v.optional(v.string()),
  
  // Vendor info
  vendorTable: v.union(
    v.literal("vendor_a"),
    v.literal("vendor_b"),
    v.literal("vendor_c")
  ),
  vendorId: v.string(),
  vendorName: v.string(),
  
  // Product info
  productId: v.string(), // Reference to product _id in vendor table
  sku: v.string(),
  productName: v.string(),
  price: v.number(),
  unit: v.string(),
  quantity: v.number(),
  totalAmount: v.number(),
  
  // Timestamps
  orderedAt: v.number(), // Unix timestamp
  updatedAt: v.number(),
  
  // Optional notes
  notes: v.optional(v.string()),
};

export default defineSchema({
  // Vendor A products
  vendor_a: defineTable(productValidator)
    .index("by_vendor", ["vendorId"])
    .index("by_sku", ["sku"])
    .vectorIndex("by_embedding", {
      vectorField: "embedding",
      dimensions: 1024,
    }),

  // Vendor B products
  vendor_b: defineTable(productValidator)
    .index("by_vendor", ["vendorId"])
    .index("by_sku", ["sku"])
    .vectorIndex("by_embedding", {
      vectorField: "embedding",
      dimensions: 1024,
    }),

  // Vendor C products
  vendor_c: defineTable(productValidator)
    .index("by_vendor", ["vendorId"])
    .index("by_sku", ["sku"])
    .vectorIndex("by_embedding", {
      vectorField: "embedding",
      dimensions: 1024,
    }),

  // Designer orders - orders placed by snap-source
  designer_orders: defineTable(designerOrderValidator)
    .index("by_orderId", ["orderId"])
    .index("by_status", ["status"])
    .index("by_vendor", ["vendorTable", "status"])
    .index("by_designer", ["designerId"])
    .index("by_orderedAt", ["orderedAt"]),
});
