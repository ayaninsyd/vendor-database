import { v } from "convex/values";
import { query } from "./_generated/server";

// ============================================================
// SIMILARITY SCORING ALGORITHM
// Same strict algorithm as snap-source/lib/testSimilarity.ts
// Addresses the "anisotropy problem" in high-dimensional embeddings
// ============================================================

/**
 * Standard cosine similarity
 */
function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    console.error(`Vector dimension mismatch: ${a.length} vs ${b.length}`);
    return 0;
  }

  let dot = 0;
  let magA = 0;
  let magB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }

  const magnitude = Math.sqrt(magA) * Math.sqrt(magB);
  return magnitude === 0 ? 0 : dot / magnitude;
}

interface SimilarityStats {
  mean: number;
  stdDev: number;
  min: number;
  max: number;
  sampleSize: number;
}

/**
 * Compute baseline statistics from pairwise similarities
 * This helps understand the "background noise" level of similarity
 */
function computeBaselineStats(embeddings: number[][]): SimilarityStats {
  if (embeddings.length < 2) {
    // Default stats if not enough embeddings
    return {
      mean: 0.7,  // Typical baseline for Voyage embeddings
      stdDev: 0.1,
      min: 0.5,
      max: 0.9,
      sampleSize: 0,
    };
  }

  const pairwiseSimilarities: number[] = [];

  // Sample pairwise similarities (limit for performance)
  const maxPairs = 1000;
  let pairCount = 0;

  for (let i = 0; i < embeddings.length && pairCount < maxPairs; i++) {
    for (let j = i + 1; j < embeddings.length && pairCount < maxPairs; j++) {
      const sim = cosineSimilarity(embeddings[i], embeddings[j]);
      pairwiseSimilarities.push(sim);
      pairCount++;
    }
  }

  if (pairwiseSimilarities.length === 0) {
    return {
      mean: 0.7,
      stdDev: 0.1,
      min: 0.5,
      max: 0.9,
      sampleSize: 0,
    };
  }

  // Calculate statistics
  const mean = pairwiseSimilarities.reduce((a, b) => a + b, 0) / pairwiseSimilarities.length;

  const variance = pairwiseSimilarities.reduce((sum, val) => {
    return sum + Math.pow(val - mean, 2);
  }, 0) / pairwiseSimilarities.length;

  const stdDev = Math.sqrt(variance);
  const min = Math.min(...pairwiseSimilarities);
  const max = Math.max(...pairwiseSimilarities);

  return {
    mean,
    stdDev: Math.max(stdDev, 0.01), // Prevent division by zero
    min,
    max,
    sampleSize: pairwiseSimilarities.length,
  };
}

/**
 * Z-Score Normalization
 * Converts raw similarity to "how many standard deviations above the mean"
 */
function zScoreNormalize(rawScore: number, stats: SimilarityStats): number {
  return (rawScore - stats.mean) / stats.stdDev;
}

/**
 * Convert Z-score to a meaningful percentage (0-100)
 * Uses sigmoid transformation
 */
function zScoreToPercentage(zScore: number): number {
  const sigmoid = 1 / (1 + Math.exp(-zScore));
  return Math.round(sigmoid * 100);
}

/**
 * Get match quality label based on Z-score
 */
function getMatchLabel(zScore: number): string {
  if (zScore >= 3.0) return "Exceptional Match";  // Top 0.1%
  if (zScore >= 2.5) return "Excellent Match";    // Top 0.6%
  if (zScore >= 2.0) return "Very Good Match";    // Top 2.3%
  if (zScore >= 1.5) return "Good Match";         // Top 6.7%
  if (zScore >= 1.0) return "Moderate Match";     // Top 15.9%
  if (zScore >= 0.5) return "Fair Match";         // Top 30.9%
  if (zScore >= 0.0) return "Weak Match";         // Above average
  return "Poor Match";                             // Below average
}

// ============================================================
// RESULT VALIDATORS
// ============================================================

// Product result type with full similarity data
const productResultValidator = v.object({
  _id: v.string(),
  sku: v.string(),
  name: v.string(),
  price: v.number(),
  unit: v.string(),
  stock: v.number(),
  imageUrl: v.string(),
  attributes: v.object({
    category: v.string(),
    color: v.string(),
    material: v.string(),
    finish: v.string(),
  }),
  vendorId: v.string(),
  vendorName: v.string(),
  vendorContact: v.string(),
  _score: v.number(),
  similarity: v.object({
    raw: v.number(),
    zScore: v.number(),
    percentage: v.number(),
    label: v.string(),
  }),
});

// ============================================================
// SEARCH FUNCTIONS
// ============================================================

/**
 * Search vendor products with strict similarity scoring
 * 
 * Algorithm:
 * 1. Calculate cosine similarity for all products
 * 2. Compute baseline stats from pairwise similarities of all products
 * 3. Apply Z-score normalization
 * 4. Filter by Z-score threshold (>= 0.5 for "Fair Match" or better)
 * 5. Return products sorted by Z-score
 */
async function searchVendorProducts(
  ctx: any,
  tableName: "vendor_a" | "vendor_b" | "vendor_c",
  queryEmbedding: number[],
  minZScore: number
) {
  const products = await ctx.db.query(tableName).collect();

  if (products.length === 0) {
    return [];
  }

  // Extract all embeddings for baseline stats computation
  const allEmbeddings = products.map((p: any) => p.embedding);
  const stats = computeBaselineStats(allEmbeddings);

  console.log(`[SEARCH ${tableName}] Baseline stats: mean=${stats.mean.toFixed(4)}, stdDev=${stats.stdDev.toFixed(4)}, samples=${stats.sampleSize}`);

  // Calculate similarity for each product
  const scoredProducts = products.map((product: any) => {
    const rawScore = cosineSimilarity(queryEmbedding, product.embedding);
    const zScore = zScoreNormalize(rawScore, stats);
    const percentage = zScoreToPercentage(zScore);
    const label = getMatchLabel(zScore);

    return {
      _id: product._id as string,
      sku: product.sku,
      name: product.name,
      price: product.price,
      unit: product.unit,
      stock: product.stock,
      imageUrl: product.imageUrl,
      attributes: product.attributes,
      vendorId: product.vendorId,
      vendorName: product.vendorName,
      vendorContact: product.vendorContact,
      _score: rawScore,
      similarity: {
        raw: rawScore,
        zScore: zScore,
        percentage: percentage,
        label: label,
      },
    };
  });

  // Filter by Z-score threshold
  const filtered = scoredProducts.filter((p: any) => p.similarity.zScore >= minZScore);

  // Sort by Z-score descending (statistical significance)
  filtered.sort((a: any, b: any) => b.similarity.zScore - a.similarity.zScore);

  console.log(`[SEARCH ${tableName}] Found ${filtered.length}/${products.length} products with zScore >= ${minZScore}`);
  if (filtered.length > 0) {
    console.log(`[SEARCH ${tableName}] Top result: ${filtered[0].name} (raw=${filtered[0]._score.toFixed(4)}, z=${filtered[0].similarity.zScore.toFixed(2)}, ${filtered[0].similarity.label})`);
  }

  return filtered;
}

// Search Vendor A products
export const searchVendorA = query({
  args: {
    embedding: v.array(v.float64()),
    minZScore: v.optional(v.number()), // Minimum Z-score threshold (default: 0.5 = "Fair Match")
  },
  returns: v.array(productResultValidator),
  handler: async (ctx, args) => {
    const minZScore = args.minZScore ?? 0.5;
    return searchVendorProducts(ctx, "vendor_a", args.embedding, minZScore);
  },
});

// Search Vendor B products
export const searchVendorB = query({
  args: {
    embedding: v.array(v.float64()),
    minZScore: v.optional(v.number()),
  },
  returns: v.array(productResultValidator),
  handler: async (ctx, args) => {
    const minZScore = args.minZScore ?? 0.5;
    return searchVendorProducts(ctx, "vendor_b", args.embedding, minZScore);
  },
});

// Search Vendor C products
export const searchVendorC = query({
  args: {
    embedding: v.array(v.float64()),
    minZScore: v.optional(v.number()),
  },
  returns: v.array(productResultValidator),
  handler: async (ctx, args) => {
    const minZScore = args.minZScore ?? 0.5;
    return searchVendorProducts(ctx, "vendor_c", args.embedding, minZScore);
  },
});

// ============================================================
// NLP FILTER-BASED SEARCH (for text/attribute-based queries)
// Searches across all 3 vendor tables
// ============================================================

// Helper: Check if a string matches any variant (handles plurals, case)
function matchesVariant(value: string | undefined, searchTerm: string): boolean {
  if (!value) return false;
  const valueLower = value.toLowerCase();
  const termLower = searchTerm.toLowerCase();

  // Create variants: original, with 's', without 's'
  const variants = [
    termLower,
    termLower + "s",
    termLower.replace(/s$/, ""),
    termLower.replace(/ies$/, "y"), // e.g., "categories" -> "category"
  ];

  return variants.some(v => valueLower.includes(v) || v.includes(valueLower));
}

// Helper: Build searchable text from product
function getSearchableText(p: {
  name: string;
  description?: string;
  vendorName: string;
  attributes: { category: string; color: string; material: string; finish: string };
  tags?: string[];
  applications?: string[];
  style?: string;
  priceRange?: string;
}): string {
  return [
    p.name,
    p.description || "",
    p.vendorName,
    p.attributes.category,
    p.attributes.color,
    p.attributes.material,
    p.attributes.finish,
    ...(p.tags || []),
    ...(p.applications || []),
    p.style || "",
    p.priceRange || "",
  ].join(" ").toLowerCase();
}

// Helper: Strict match for mandatory filters
function strictMatch(value: string | undefined, searchTerm: string): boolean {
  if (!value) return false;
  const valueLower = value.toLowerCase().trim();
  const termLower = searchTerm.toLowerCase().trim();

  // Exact match
  if (valueLower === termLower) return true;

  // Check if the value contains the term as a whole word
  const wordBoundaryRegex = new RegExp(`\\b${termLower}\\b`, 'i');
  if (wordBoundaryRegex.test(valueLower)) return true;

  // Check if term contains value
  if (termLower.includes(valueLower) || valueLower.includes(termLower)) return true;

  return false;
}

// Search a single vendor table by filters
async function searchVendorByFilters(
  ctx: any,
  tableName: "vendor_a" | "vendor_b" | "vendor_c",
  args: {
    vendorId?: string;
    vendorName?: string;
    color?: string;
    material?: string;
    finish?: string;
    category?: string;
    minPrice?: number;
    maxPrice?: number;
    priceRange?: string;
    style?: string;
    applications?: string[];
    tags?: string[];
    inStockOnly?: boolean;
    searchText?: string;
    mandatoryFilters?: string[];
  }
) {
  const mandatoryFilters = args.mandatoryFilters ?? [];
  const allProducts = await ctx.db.query(tableName).collect();

  if (allProducts.length === 0) {
    return [];
  }

  // First pass: Filter products that MUST match mandatory filters
  const filteredProducts = allProducts.filter((p: any) => {
    // Check each mandatory filter - ALL must match
    for (const filter of mandatoryFilters) {
      switch (filter) {
        case "category":
          if (args.category) {
            const hasMatch = strictMatch(p.attributes.category, args.category);
            if (!hasMatch) return false;
          }
          break;
        case "material":
          if (args.material) {
            const hasMatch = strictMatch(p.attributes.material, args.material);
            if (!hasMatch) return false;
          }
          break;
        case "vendorName":
          if (args.vendorName) {
            const hasMatch = strictMatch(p.vendorName, args.vendorName);
            if (!hasMatch) return false;
          }
          break;
        case "color":
          if (args.color) {
            const hasMatch = strictMatch(p.attributes.color, args.color);
            if (!hasMatch) return false;
          }
          break;
        case "finish":
          if (args.finish) {
            const hasMatch = strictMatch(p.attributes.finish, args.finish);
            if (!hasMatch) return false;
          }
          break;
      }
    }
    return true;
  });

  // If mandatory filters resulted in no matches, return empty
  if (mandatoryFilters.length > 0 && filteredProducts.length === 0) {
    return [];
  }

  // Second pass: Score remaining products based on optional filters
  const scoredProducts = filteredProducts.map((p: any) => {
    let score = 0;
    let matchedFilters = 0;
    let totalFilters = 0;
    const searchableText = getSearchableText(p);

    // Vendor ID (exact match)
    if (args.vendorId) {
      totalFilters++;
      if (p.vendorId === args.vendorId) {
        score += 10;
        matchedFilters++;
      }
    }

    // Vendor name
    if (args.vendorName && !mandatoryFilters.includes("vendorName")) {
      totalFilters++;
      if (matchesVariant(p.vendorName, args.vendorName)) {
        score += 10;
        matchedFilters++;
      }
    } else if (args.vendorName && mandatoryFilters.includes("vendorName")) {
      score += 12;
      matchedFilters++;
      totalFilters++;
    }

    // Color
    if (args.color && !mandatoryFilters.includes("color")) {
      totalFilters++;
      if (matchesVariant(p.attributes.color, args.color) ||
          searchableText.includes(args.color.toLowerCase())) {
        score += 8;
        matchedFilters++;
      }
    } else if (args.color && mandatoryFilters.includes("color")) {
      score += 10;
      matchedFilters++;
      totalFilters++;
    }

    // Material
    if (args.material && !mandatoryFilters.includes("material")) {
      totalFilters++;
      if (matchesVariant(p.attributes.material, args.material) ||
          searchableText.includes(args.material.toLowerCase())) {
        score += 10;
        matchedFilters++;
      }
    } else if (args.material && mandatoryFilters.includes("material")) {
      score += 12;
      matchedFilters++;
      totalFilters++;
    }

    // Finish
    if (args.finish && !mandatoryFilters.includes("finish")) {
      totalFilters++;
      if (matchesVariant(p.attributes.finish, args.finish) ||
          searchableText.includes(args.finish.toLowerCase())) {
        score += 6;
        matchedFilters++;
      }
    } else if (args.finish && mandatoryFilters.includes("finish")) {
      score += 8;
      matchedFilters++;
      totalFilters++;
    }

    // Category
    if (args.category && !mandatoryFilters.includes("category")) {
      totalFilters++;
      if (matchesVariant(p.attributes.category, args.category) ||
          searchableText.includes(args.category.toLowerCase())) {
        score += 10;
        matchedFilters++;
      }
    } else if (args.category && mandatoryFilters.includes("category")) {
      score += 12;
      matchedFilters++;
      totalFilters++;
    }

    // Price range filters
    if (args.minPrice !== undefined) {
      totalFilters++;
      if (p.price >= args.minPrice) {
        score += 5;
        matchedFilters++;
      }
    }

    if (args.maxPrice !== undefined) {
      totalFilters++;
      if (p.price <= args.maxPrice) {
        score += 5;
        matchedFilters++;
      }
    }

    // Price range label
    if (args.priceRange) {
      totalFilters++;
      if (p.priceRange && matchesVariant(p.priceRange, args.priceRange)) {
        score += 6;
        matchedFilters++;
      } else if (searchableText.includes(args.priceRange.toLowerCase())) {
        score += 3;
        matchedFilters++;
      }
    }

    // Style
    if (args.style) {
      totalFilters++;
      if (matchesVariant(p.style, args.style) ||
          searchableText.includes(args.style.toLowerCase())) {
        score += 6;
        matchedFilters++;
      }
    }

    // Applications
    if (args.applications && args.applications.length > 0) {
      totalFilters++;
      const appMatches = args.applications.filter((app: string) =>
        (p.applications && p.applications.some((pApp: string) => matchesVariant(pApp, app))) ||
        searchableText.includes(app.toLowerCase())
      );
      if (appMatches.length > 0) {
        score += 6 * (appMatches.length / args.applications.length);
        matchedFilters++;
      }
    }

    // Tags
    if (args.tags && args.tags.length > 0) {
      totalFilters++;
      const tagMatches = args.tags.filter((tag: string) =>
        (p.tags && p.tags.some((pTag: string) => matchesVariant(pTag, tag))) ||
        searchableText.includes(tag.toLowerCase())
      );
      if (tagMatches.length > 0) {
        score += 5 * (tagMatches.length / args.tags.length);
        matchedFilters++;
      }
    }

    // Stock filter (strict)
    if (args.inStockOnly) {
      totalFilters++;
      if (p.stock > 0) {
        score += 3;
        matchedFilters++;
      } else {
        score -= 100;
      }
    }

    // Free text search
    if (args.searchText) {
      const searchTerms = args.searchText.toLowerCase().split(/\s+/).filter((t: string) => t.length > 2);
      const matchedTerms = searchTerms.filter((term: string) =>
        searchableText.includes(term) ||
        matchesVariant(p.name, term) ||
        matchesVariant(p.attributes.material, term) ||
        matchesVariant(p.attributes.category, term)
      );

      if (matchedTerms.length > 0) {
        const matchRatio = matchedTerms.length / searchTerms.length;
        score += 8 * matchRatio;
        if (matchRatio === 1) {
          score += 10;
        }
        matchedFilters++;
      }
      totalFilters++;
    }

    const matchPercentage = totalFilters > 0 ? matchedFilters / totalFilters : 1;

    return {
      _id: p._id as string,
      sku: p.sku,
      name: p.name,
      price: p.price,
      unit: p.unit,
      stock: p.stock,
      imageUrl: p.imageUrl,
      attributes: p.attributes,
      vendorId: p.vendorId,
      vendorName: p.vendorName,
      vendorContact: p.vendorContact,
      vendorPhone: p.vendorPhone,
      description: p.description,
      tags: p.tags,
      priceRange: p.priceRange,
      applications: p.applications,
      style: p.style,
      vendorTable: tableName,
      _score: score,
      _matchedFilters: matchedFilters,
      _totalFilters: totalFilters,
      _matchPercentage: matchPercentage,
    };
  });

  return scoredProducts;
}

// NLP search across all vendor tables
export const searchByFilters = query({
  args: {
    vendorId: v.optional(v.string()),
    vendorName: v.optional(v.string()),
    color: v.optional(v.string()),
    material: v.optional(v.string()),
    finish: v.optional(v.string()),
    category: v.optional(v.string()),
    minPrice: v.optional(v.number()),
    maxPrice: v.optional(v.number()),
    priceRange: v.optional(v.string()),
    style: v.optional(v.string()),
    applications: v.optional(v.array(v.string())),
    tags: v.optional(v.array(v.string())),
    inStockOnly: v.optional(v.boolean()),
    searchText: v.optional(v.string()),
    mandatoryFilters: v.optional(v.array(v.string())),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 20;

    // Search all 3 vendor tables
    const [resultsA, resultsB, resultsC] = await Promise.all([
      searchVendorByFilters(ctx, "vendor_a", args),
      searchVendorByFilters(ctx, "vendor_b", args),
      searchVendorByFilters(ctx, "vendor_c", args),
    ]);

    // Combine all results
    const allResults = [...resultsA, ...resultsB, ...resultsC];

    // Check if any filters were provided
    const hasFilters = args.vendorId || args.vendorName || args.color ||
                       args.material || args.finish || args.category ||
                       args.minPrice !== undefined || args.maxPrice !== undefined ||
                       args.priceRange || args.style ||
                       (args.applications && args.applications.length > 0) ||
                       (args.tags && args.tags.length > 0) || args.searchText;

    let results = allResults;

    if (hasFilters) {
      // For non-mandatory searches, require minimum score threshold
      const mandatoryFilters = args.mandatoryFilters ?? [];
      const minScore = mandatoryFilters.length > 0 ? 0 : 5;
      results = allResults.filter(p => p._score >= minScore);
    }

    // Sort by score (highest first), then by price
    results.sort((a, b) => {
      if (b._score !== a._score) return b._score - a._score;
      return a.price - b.price;
    });

    return results.slice(0, limit);
  },
});
