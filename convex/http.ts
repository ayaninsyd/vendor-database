import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { api } from "./_generated/api";

const http = httpRouter();

// CORS headers for cross-origin requests
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

// Helper to create JSON response
function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function errorResponse(message: string, status = 500) {
  return jsonResponse({ error: message }, status);
}

// ============================================================
// VENDORS API
// ============================================================

// OPTIONS handler for CORS preflight - vendors endpoint
http.route({
  path: "/api/vendors",
  method: "OPTIONS",
  handler: httpAction(async () => {
    return new Response(null, { status: 204, headers: corsHeaders });
  }),
});

// GET /api/vendors - List all vendors with product counts
http.route({
  path: "/api/vendors",
  method: "GET",
  handler: httpAction(async (ctx) => {
    const vendors = await ctx.runQuery(api.vendors.listVendors);
    return jsonResponse({ vendors });
  }),
});

// ============================================================
// SEARCH API
// ============================================================

// OPTIONS handler for CORS preflight - vendor_a search
http.route({
  path: "/api/search/vendor_a",
  method: "OPTIONS",
  handler: httpAction(async () => {
    return new Response(null, { status: 204, headers: corsHeaders });
  }),
});

// POST /api/search/vendor_a - Search vendor A products
http.route({
  path: "/api/search/vendor_a",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    try {
      const body = await req.json();
      const { embedding, minZScore = 0.5 } = body;

      console.log(`[HTTP SEARCH vendor_a] Received search request (embedding: ${embedding?.length}D, minZScore: ${minZScore})`);

      if (!embedding || !Array.isArray(embedding)) {
        console.error("[HTTP SEARCH vendor_a] Missing or invalid embedding");
        return errorResponse("embedding array is required", 400);
      }

      console.log("[HTTP SEARCH vendor_a] Running vector search with strict scoring...");
      const results = await ctx.runQuery(api.search.searchVendorA, {
        embedding,
        minZScore,
      });
      console.log(`[HTTP SEARCH vendor_a] Vector search returned ${results?.length || 0} results with zScore >= ${minZScore}`);
      
      if (results && results.length > 0) {
        console.log(`[HTTP SEARCH vendor_a] Top result: ${results[0].name} (raw=${results[0]._score?.toFixed(4)}, z=${results[0].similarity?.zScore?.toFixed(2)}, ${results[0].similarity?.label})`);
      }

      const metadata = await ctx.runQuery(api.vendors.getVendorMetadata, {
        vendorTable: "vendor_a",
      });

      return jsonResponse({
        vendorId: metadata.id,
        vendorName: metadata.name,
        results,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error("[HTTP SEARCH vendor_a] Error:", message);
      return errorResponse(message);
    }
  }),
});

// OPTIONS handler for CORS preflight - vendor_b search
http.route({
  path: "/api/search/vendor_b",
  method: "OPTIONS",
  handler: httpAction(async () => {
    return new Response(null, { status: 204, headers: corsHeaders });
  }),
});

// POST /api/search/vendor_b - Search vendor B products
http.route({
  path: "/api/search/vendor_b",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    try {
      const body = await req.json();
      const { embedding, minZScore = 0.5 } = body;

      console.log(`[HTTP SEARCH vendor_b] Received search request (embedding: ${embedding?.length}D, minZScore: ${minZScore})`);

      if (!embedding || !Array.isArray(embedding)) {
        console.error("[HTTP SEARCH vendor_b] Missing or invalid embedding");
        return errorResponse("embedding array is required", 400);
      }

      console.log("[HTTP SEARCH vendor_b] Running vector search with strict scoring...");
      const results = await ctx.runQuery(api.search.searchVendorB, {
        embedding,
        minZScore,
      });
      console.log(`[HTTP SEARCH vendor_b] Vector search returned ${results?.length || 0} results with zScore >= ${minZScore}`);
      
      if (results && results.length > 0) {
        console.log(`[HTTP SEARCH vendor_b] Top result: ${results[0].name} (raw=${results[0]._score?.toFixed(4)}, z=${results[0].similarity?.zScore?.toFixed(2)}, ${results[0].similarity?.label})`);
      }

      const metadata = await ctx.runQuery(api.vendors.getVendorMetadata, {
        vendorTable: "vendor_b",
      });

      return jsonResponse({
        vendorId: metadata.id,
        vendorName: metadata.name,
        results,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error("[HTTP SEARCH vendor_b] Error:", message);
      return errorResponse(message);
    }
  }),
});

// OPTIONS handler for CORS preflight - vendor_c search
http.route({
  path: "/api/search/vendor_c",
  method: "OPTIONS",
  handler: httpAction(async () => {
    return new Response(null, { status: 204, headers: corsHeaders });
  }),
});

// POST /api/search/vendor_c - Search vendor C products
http.route({
  path: "/api/search/vendor_c",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    try {
      const body = await req.json();
      const { embedding, minZScore = 0.5 } = body;

      console.log(`[HTTP SEARCH vendor_c] Received search request (embedding: ${embedding?.length}D, minZScore: ${minZScore})`);

      if (!embedding || !Array.isArray(embedding)) {
        console.error("[HTTP SEARCH vendor_c] Missing or invalid embedding");
        return errorResponse("embedding array is required", 400);
      }

      console.log("[HTTP SEARCH vendor_c] Running vector search with strict scoring...");
      const results = await ctx.runQuery(api.search.searchVendorC, {
        embedding,
        minZScore,
      });
      console.log(`[HTTP SEARCH vendor_c] Vector search returned ${results?.length || 0} results with zScore >= ${minZScore}`);
      
      if (results && results.length > 0) {
        console.log(`[HTTP SEARCH vendor_c] Top result: ${results[0].name} (raw=${results[0]._score?.toFixed(4)}, z=${results[0].similarity?.zScore?.toFixed(2)}, ${results[0].similarity?.label})`);
      }

      const metadata = await ctx.runQuery(api.vendors.getVendorMetadata, {
        vendorTable: "vendor_c",
      });

      return jsonResponse({
        vendorId: metadata.id,
        vendorName: metadata.name,
        results,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error("[HTTP SEARCH vendor_c] Error:", message);
      return errorResponse(message);
    }
  }),
});

// ============================================================
// ORDERS API - For snap-source integration
// ============================================================

// OPTIONS handler for CORS preflight - orders endpoint
http.route({
  path: "/api/orders",
  method: "OPTIONS",
  handler: httpAction(async () => {
    return new Response(null, { status: 204, headers: corsHeaders });
  }),
});

// GET /api/orders - List all orders
http.route({
  path: "/api/orders",
  method: "GET",
  handler: httpAction(async (ctx, req) => {
    try {
      const url = new URL(req.url);
      const status = url.searchParams.get("status") as "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled" | null;
      const vendorTable = url.searchParams.get("vendorTable") as "vendor_a" | "vendor_b" | "vendor_c" | null;
      const limitParam = url.searchParams.get("limit");
      const limit = limitParam ? parseInt(limitParam) : undefined;

      const orders = await ctx.runQuery(api.orders.listOrders, {
        status: status || undefined,
        vendorTable: vendorTable || undefined,
        limit,
      });

      return jsonResponse({ orders });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      return errorResponse(message);
    }
  }),
});

// POST /api/orders - Create a new order (from snap-source)
http.route({
  path: "/api/orders",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    try {
      const body = await req.json();

      // Validate required fields
      const required = ["orderId", "designerId", "designerName", "vendorTable", "vendorId", "vendorName", "productId", "sku", "productName", "price", "unit", "quantity"];
      for (const field of required) {
        if (body[field] === undefined || body[field] === null) {
          return errorResponse(`Missing required field: ${field}`, 400);
        }
      }

      const result = await ctx.runMutation(api.orders.createOrder, {
        orderId: body.orderId,
        designerId: body.designerId,
        designerName: body.designerName,
        designerEmail: body.designerEmail,
        vendorTable: body.vendorTable,
        vendorId: body.vendorId,
        vendorName: body.vendorName,
        productId: body.productId,
        sku: body.sku,
        productName: body.productName,
        price: body.price,
        unit: body.unit,
        quantity: body.quantity,
        notes: body.notes,
      });

      return jsonResponse({ success: true, ...result }, 201);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      const status = message.includes("already exists") ? 409 : 500;
      return errorResponse(message, status);
    }
  }),
});

// OPTIONS handler for order by ID
http.route({
  path: "/api/orders/by-id",
  method: "OPTIONS",
  handler: httpAction(async () => {
    return new Response(null, { status: 204, headers: corsHeaders });
  }),
});

// GET /api/orders/by-id?orderId=xxx - Get a specific order
http.route({
  path: "/api/orders/by-id",
  method: "GET",
  handler: httpAction(async (ctx, req) => {
    try {
      const url = new URL(req.url);
      const orderId = url.searchParams.get("orderId");

      if (!orderId) {
        return errorResponse("orderId query parameter is required", 400);
      }

      const order = await ctx.runQuery(api.orders.getOrder, { orderId });

      if (!order) {
        return errorResponse(`Order ${orderId} not found`, 404);
      }

      return jsonResponse({ order });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      return errorResponse(message);
    }
  }),
});

// PATCH /api/orders/by-id - Update order status
http.route({
  path: "/api/orders/by-id",
  method: "PATCH",
  handler: httpAction(async (ctx, req) => {
    try {
      const body = await req.json();

      if (!body.orderId) {
        return errorResponse("orderId is required", 400);
      }

      if (!body.status) {
        return errorResponse("status is required", 400);
      }

      const validStatuses = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
      if (!validStatuses.includes(body.status)) {
        return errorResponse(`Invalid status. Must be one of: ${validStatuses.join(", ")}`, 400);
      }

      const result = await ctx.runMutation(api.orders.updateOrderStatus, {
        orderId: body.orderId,
        status: body.status,
        notes: body.notes,
      });

      return jsonResponse(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      const status = message.includes("not found") ? 404 : 500;
      return errorResponse(message, status);
    }
  }),
});

// DELETE /api/orders/by-id - Delete an order
http.route({
  path: "/api/orders/by-id",
  method: "DELETE",
  handler: httpAction(async (ctx, req) => {
    try {
      const url = new URL(req.url);
      const orderId = url.searchParams.get("orderId");

      if (!orderId) {
        return errorResponse("orderId query parameter is required", 400);
      }

      const result = await ctx.runMutation(api.orders.deleteOrder, { orderId });

      return jsonResponse(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      const status = message.includes("not found") ? 404 : 500;
      return errorResponse(message, status);
    }
  }),
});

// GET /api/orders/stats - Get order statistics
http.route({
  path: "/api/orders/stats",
  method: "OPTIONS",
  handler: httpAction(async () => {
    return new Response(null, { status: 204, headers: corsHeaders });
  }),
});

http.route({
  path: "/api/orders/stats",
  method: "GET",
  handler: httpAction(async (ctx) => {
    const stats = await ctx.runQuery(api.orders.getOrderStats);
    return jsonResponse({ stats });
  }),
});

export default http;
