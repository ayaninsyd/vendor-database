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
