import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";

const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

/**
 * Search vendor products by NLP filters
 * Calls the Convex searchByFilters query which searches across all 3 vendor tables
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    const {
      vendorId,
      vendorName,
      color,
      material,
      finish,
      category,
      minPrice,
      maxPrice,
      priceRange,
      style,
      applications,
      tags,
      inStockOnly,
      searchText,
      mandatoryFilters,
      limit = 20,
    } = body;

    const startTime = Date.now();

    // Call the Convex searchByFilters query
    const results = await convex.query(api.search.searchByFilters, {
      vendorId,
      vendorName,
      color,
      material,
      finish,
      category,
      minPrice,
      maxPrice,
      priceRange,
      style,
      applications,
      tags,
      inStockOnly,
      searchText,
      mandatoryFilters,
      limit,
    });

    const searchTime = Date.now() - startTime;

    return NextResponse.json({
      success: true,
      results,
      count: results.length,
      timing: {
        searchMs: searchTime,
      },
    });
  } catch (error) {
    console.error("Vendor search error:", error);
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : "Search failed",
        results: [],
      },
      { status: 500 }
    );
  }
}

// GET endpoint for API info
export async function GET() {
  return NextResponse.json({
    description: "Vendor Product Search API",
    version: "1.0",
    usage: {
      method: "POST",
      body: {
        vendorId: "optional - filter by vendor ID",
        vendorName: "optional - filter by vendor name (e.g., 'kajaria', 'somany', 'orient')",
        color: "optional - filter by color",
        material: "optional - filter by material (e.g., 'ceramic', 'marble', 'porcelain')",
        finish: "optional - filter by finish (e.g., 'glossy', 'matte', 'polished')",
        category: "optional - filter by category (e.g., 'tile', 'flooring', 'slab')",
        minPrice: "optional - minimum price",
        maxPrice: "optional - maximum price",
        priceRange: "optional - price range label ('budget', 'mid-range', 'premium')",
        style: "optional - style filter ('modern', 'traditional', 'rustic')",
        applications: "optional - array of applications (['bathroom', 'kitchen', 'exterior'])",
        tags: "optional - array of tags (['waterproof', 'anti-skid', 'imported'])",
        inStockOnly: "optional - boolean to filter only in-stock items",
        searchText: "optional - free text search",
        mandatoryFilters: "optional - array of filter names that MUST match exactly",
        limit: "optional - max results (default: 20)",
      },
    },
    examples: [
      {
        description: "Search for white marble tiles",
        body: { color: "white", material: "marble", category: "tile" },
      },
      {
        description: "Search Kajaria products under Rs. 100",
        body: { vendorName: "kajaria", maxPrice: 100 },
      },
      {
        description: "Search for premium bathroom tiles in stock",
        body: { 
          applications: ["bathroom"], 
          priceRange: "premium", 
          inStockOnly: true 
        },
      },
    ],
  });
}
