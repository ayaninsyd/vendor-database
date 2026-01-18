import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

// Vendor metadata type
export type VendorTable = "vendor_a" | "vendor_b" | "vendor_c";

// Static vendor information
const VENDOR_METADATA: Record<
  VendorTable,
  { name: string; contact: string; phone: string }
> = {
  vendor_a: {
    name: "Vendor A",
    contact: "+91-9876543210",
    phone: "+919876543210",
  },
  vendor_b: {
    name: "Vendor B",
    contact: "+91-9876543211",
    phone: "+919876543211",
  },
  vendor_c: {
    name: "Vendor C",
    contact: "+91-9876543212",
    phone: "+919876543212",
  },
};

// List all vendors with their product counts
export const listVendors = query({
  args: {},
  returns: v.array(
    v.object({
      id: v.string(),
      name: v.string(),
      contact: v.string(),
      productCount: v.number(),
    })
  ),
  handler: async (ctx) => {
    const vendorACount = (await ctx.db.query("vendor_a").collect()).length;
    const vendorBCount = (await ctx.db.query("vendor_b").collect()).length;
    const vendorCCount = (await ctx.db.query("vendor_c").collect()).length;

    return [
      {
        id: "vendor_a",
        name: VENDOR_METADATA.vendor_a.name,
        contact: VENDOR_METADATA.vendor_a.contact,
        productCount: vendorACount,
      },
      {
        id: "vendor_b",
        name: VENDOR_METADATA.vendor_b.name,
        contact: VENDOR_METADATA.vendor_b.contact,
        productCount: vendorBCount,
      },
      {
        id: "vendor_c",
        name: VENDOR_METADATA.vendor_c.name,
        contact: VENDOR_METADATA.vendor_c.contact,
        productCount: vendorCCount,
      },
    ];
  },
});

// Product type for return values (shared across all vendor tables)
const productValidator = v.object({
  _id: v.string(),
  _creationTime: v.number(),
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
  // NLP fields
  description: v.optional(v.string()),
  tags: v.optional(v.array(v.string())),
  priceRange: v.optional(v.string()),
  applications: v.optional(v.array(v.string())),
  style: v.optional(v.string()),
});

// Get all products for a specific vendor
export const getVendorProducts = query({
  args: {
    vendorTable: v.union(
      v.literal("vendor_a"),
      v.literal("vendor_b"),
      v.literal("vendor_c")
    ),
  },
  returns: v.array(productValidator),
  handler: async (ctx, args) => {
    // Query the appropriate table based on vendorTable
    let products;
    if (args.vendorTable === "vendor_a") {
      products = await ctx.db.query("vendor_a").collect();
    } else if (args.vendorTable === "vendor_b") {
      products = await ctx.db.query("vendor_b").collect();
    } else {
      products = await ctx.db.query("vendor_c").collect();
    }
    
    // Map to normalize _id to string for consistent return type
    return products.map((p) => ({
      ...p,
      _id: p._id as string,
    }));
  },
});

// Get product count for a specific vendor
export const getVendorProductCount = query({
  args: {
    vendorTable: v.union(
      v.literal("vendor_a"),
      v.literal("vendor_b"),
      v.literal("vendor_c")
    ),
  },
  returns: v.number(),
  handler: async (ctx, args) => {
    if (args.vendorTable === "vendor_a") {
      return (await ctx.db.query("vendor_a").collect()).length;
    } else if (args.vendorTable === "vendor_b") {
      return (await ctx.db.query("vendor_b").collect()).length;
    } else {
      return (await ctx.db.query("vendor_c").collect()).length;
    }
  },
});

// Add a product to a vendor table
export const addProduct = mutation({
  args: {
    vendorTable: v.union(
      v.literal("vendor_a"),
      v.literal("vendor_b"),
      v.literal("vendor_c")
    ),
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
    // NLP fields
    description: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
    priceRange: v.optional(v.string()),
    applications: v.optional(v.array(v.string())),
    style: v.optional(v.string()),
  },
  returns: v.string(),
  handler: async (ctx, args) => {
    const { vendorTable, ...productData } = args;

    // Check if product with same SKU exists
    let existing = null;
    if (vendorTable === "vendor_a") {
      existing = await ctx.db
        .query("vendor_a")
        .withIndex("by_sku", (q) => q.eq("sku", args.sku))
        .first();
    } else if (vendorTable === "vendor_b") {
      existing = await ctx.db
        .query("vendor_b")
        .withIndex("by_sku", (q) => q.eq("sku", args.sku))
        .first();
    } else {
      existing = await ctx.db
        .query("vendor_c")
        .withIndex("by_sku", (q) => q.eq("sku", args.sku))
        .first();
    }

    if (existing) {
      // Update existing product
      await ctx.db.patch(existing._id, productData);
      return existing._id;
    }

    // Insert new product
    if (vendorTable === "vendor_a") {
      const id = await ctx.db.insert("vendor_a", productData);
      return id;
    } else if (vendorTable === "vendor_b") {
      const id = await ctx.db.insert("vendor_b", productData);
      return id;
    } else {
      const id = await ctx.db.insert("vendor_c", productData);
      return id;
    }
  },
});

// Clear all products from a vendor table
export const clearVendorTable = mutation({
  args: {
    vendorTable: v.union(
      v.literal("vendor_a"),
      v.literal("vendor_b"),
      v.literal("vendor_c")
    ),
  },
  returns: v.number(),
  handler: async (ctx, args) => {
    let products;
    if (args.vendorTable === "vendor_a") {
      products = await ctx.db.query("vendor_a").collect();
      for (const product of products) {
        await ctx.db.delete(product._id);
      }
    } else if (args.vendorTable === "vendor_b") {
      products = await ctx.db.query("vendor_b").collect();
      for (const product of products) {
        await ctx.db.delete(product._id);
      }
    } else {
      products = await ctx.db.query("vendor_c").collect();
      for (const product of products) {
        await ctx.db.delete(product._id);
      }
    }
    return products.length;
  },
});

// Get vendor metadata
export const getVendorMetadata = query({
  args: {
    vendorTable: v.union(
      v.literal("vendor_a"),
      v.literal("vendor_b"),
      v.literal("vendor_c")
    ),
  },
  returns: v.object({
    id: v.string(),
    name: v.string(),
    contact: v.string(),
  }),
  handler: async (_, args) => {
    return {
      id: args.vendorTable,
      name: VENDOR_METADATA[args.vendorTable].name,
      contact: VENDOR_METADATA[args.vendorTable].contact,
    };
  },
});
