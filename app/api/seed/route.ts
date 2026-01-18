import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import * as fs from "fs";
import * as path from "path";

const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

// Rate limiting configuration
const RATE_LIMIT_DELAY_MS = 1000; // 21 seconds between Voyage API calls to avoid rate limits (3 RPM)

// Global in-memory tracker for last API call timestamp
let lastVoyageApiCallTimestamp = 0;

// CSV file to vendor table mapping
const CSV_VENDOR_MAPPING: {
  filename: string;
  vendorTable: "vendor_a" | "vendor_b" | "vendor_c";
  vendorId: string;
  vendorName: string;
  vendorContact: string;
  vendorPhone: string;
}[] = [
  {
    filename: "Catalogs - Vendor 1.csv",
    vendorTable: "vendor_a",
    vendorId: "kajaria",
    vendorName: "Kajaria Tiles",
    vendorContact: "kajaria@tiles.com",
    vendorPhone: "+919876543210",
  },
  {
    filename: "Catalogs - Vendor 2 .csv",
    vendorTable: "vendor_b",
    vendorId: "somany",
    vendorName: "Somany Tiles",
    vendorContact: "somany@tiles.com",
    vendorPhone: "+919876543211",
  },
  {
    filename: "Catalogs - Vendor 3.csv",
    vendorTable: "vendor_c",
    vendorId: "orient",
    vendorName: "Orient Tiles",
    vendorContact: "orient@tiles.com",
    vendorPhone: "+919876543212",
  },
];

const VOYAGE_API_URL = "https://api.voyageai.com/v1/multimodalembeddings";
const VOYAGE_MODEL = "voyage-multimodal-3.5";

// Parse CSV line handling quoted fields
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

// Parse CSV file and return array of products
function parseCSV(csvContent: string): {
  sku: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  color: string;
  material: string;
  finish: string;
  imageUrl: string;
}[] {
  const lines = csvContent.split("\n").filter((line) => line.trim());
  const products: {
    sku: string;
    name: string;
    category: string;
    price: number;
    stock: number;
    color: string;
    material: string;
    finish: string;
    imageUrl: string;
  }[] = [];

  // Skip header row
  for (let i = 1; i < lines.length; i++) {
    const fields = parseCSVLine(lines[i]);
    if (fields.length >= 10) {
      products.push({
        sku: fields[0].trim(),
        name: fields[1].trim(),
        category: fields[2].trim(),
        price: parseFloat(fields[3]) || 0,
        stock: parseInt(fields[4]) || 0,
        color: fields[5].trim(),
        material: fields[6].trim(),
        finish: fields[7].trim(),
        // Skip Google Link (field 8), use Image Link (field 9)
        imageUrl: fields[9].trim(),
      });
    }
  }

  return products;
}

// Auto-generate NLP fields from product attributes
function generateNLPData(product: {
  name: string;
  category: string;
  color: string;
  material: string;
  finish: string;
  price: number;
}): {
  description: string;
  tags: string[];
  priceRange: string;
  applications: string[];
  style: string;
} {
  const { name, category, color, material, finish, price } = product;

  // Generate description
  const description = `${name} with ${color.toLowerCase()} color and ${finish.toLowerCase()} finish. Made from ${material.toLowerCase()}.`;

  // Generate tags
  const tags = [
    category.toLowerCase(),
    color.toLowerCase(),
    material.toLowerCase(),
    finish.toLowerCase(),
  ].filter((tag) => tag && tag !== "");

  // Add additional contextual tags
  if (material.toLowerCase().includes("marble")) {
    tags.push("premium", "natural-stone");
  }
  if (material.toLowerCase().includes("ceramic")) {
    tags.push("durable", "easy-clean");
  }
  if (material.toLowerCase().includes("stone") || material.toLowerCase().includes("mosaic")) {
    tags.push("textured", "accent");
  }
  if (material.toLowerCase().includes("laminate")) {
    tags.push("furniture", "cabinet");
  }

  // Generate price range
  let priceRange: string;
  if (price < 50) {
    priceRange = "budget";
  } else if (price < 80) {
    priceRange = "mid-range";
  } else {
    priceRange = "premium";
  }

  // Generate applications based on category and material
  const applications: string[] = [];
  const lowerCategory = category.toLowerCase();
  const lowerMaterial = material.toLowerCase();

  if (lowerCategory.includes("tile")) {
    if (lowerMaterial.includes("marble")) {
      applications.push("living room", "foyer", "bathroom");
    } else if (lowerMaterial.includes("ceramic") || lowerMaterial.includes("porcelain")) {
      applications.push("bathroom", "kitchen", "utility");
    } else if (lowerMaterial.includes("stone") || lowerMaterial.includes("mosaic")) {
      applications.push("feature wall", "backsplash", "accent");
    } else if (lowerMaterial.includes("glass")) {
      applications.push("backsplash", "bathroom", "accent wall");
    }
  }
  if (lowerCategory.includes("laminate")) {
    applications.push("wardrobe", "kitchen cabinet", "furniture");
  }

  // Generate style based on material and finish
  let style: string;
  const lowerFinish = finish.toLowerCase();

  if (lowerMaterial.includes("marble")) {
    style = lowerFinish.includes("polished") ? "classic" : "contemporary";
  } else if (lowerMaterial.includes("ceramic")) {
    style = lowerFinish.includes("matte") ? "modern" : "contemporary";
  } else if (lowerMaterial.includes("mosaic") || lowerMaterial.includes("stone")) {
    style = "rustic";
  } else if (lowerMaterial.includes("glass")) {
    style = "modern";
  } else if (lowerMaterial.includes("laminate")) {
    if (color.toLowerCase().includes("oak") || color.toLowerCase().includes("wood")) {
      style = "scandinavian";
    } else if (color.toLowerCase().includes("walnut") || color.toLowerCase().includes("dark")) {
      style = "classic";
    } else {
      style = "modern";
    }
  } else {
    style = "contemporary";
  }

  return { description, tags, priceRange, applications, style };
}

// Wait for rate limit if needed before making Voyage API call
async function waitForRateLimit(): Promise<void> {
  const now = Date.now();
  const timeSinceLastCall = now - lastVoyageApiCallTimestamp;

  if (timeSinceLastCall < RATE_LIMIT_DELAY_MS && lastVoyageApiCallTimestamp > 0) {
    const waitTime = RATE_LIMIT_DELAY_MS - timeSinceLastCall;
    console.log(`[RATE LIMIT] Waiting ${Math.round(waitTime / 1000)}s before next Voyage API call...`);
    await new Promise((resolve) => setTimeout(resolve, waitTime));
  }

  lastVoyageApiCallTimestamp = Date.now();
}

// Generate text embedding using Voyage AI
async function getTextEmbedding(text: string): Promise<number[]> {
  const voyageApiKey = process.env.VOYAGE_API_KEY;
  if (!voyageApiKey) {
    throw new Error("VOYAGE_API_KEY environment variable is not set");
  }

  await waitForRateLimit();

  const response = await fetch(VOYAGE_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${voyageApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      inputs: [{ content: [{ type: "text", text }] }],
      model: VOYAGE_MODEL,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Voyage AI API error: ${response.status} - ${error}`);
  }

  const result = await response.json();
  if (result.data && result.data.length > 0) {
    return result.data[0].embedding as number[];
  }
  throw new Error("No embedding returned from Voyage AI");
}

// Generate image URL embedding using Voyage AI
async function getImageUrlEmbedding(imageUrl: string): Promise<number[]> {
  const voyageApiKey = process.env.VOYAGE_API_KEY;
  if (!voyageApiKey) {
    throw new Error("VOYAGE_API_KEY environment variable is not set");
  }

  await waitForRateLimit();

  const response = await fetch(VOYAGE_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${voyageApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      inputs: [{ content: [{ type: "image_url", image_url: imageUrl }] }],
      model: VOYAGE_MODEL,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Voyage AI API error: ${response.status} - ${error}`);
  }

  const result = await response.json();
  if (result.data && result.data.length > 0) {
    return result.data[0].embedding as number[];
  }
  throw new Error("No embedding returned from Voyage AI");
}

// Handle duplicate SKUs by appending suffix
function deduplicateProducts(
  products: { sku: string; name: string; category: string; price: number; stock: number; color: string; material: string; finish: string; imageUrl: string }[]
): { sku: string; name: string; category: string; price: number; stock: number; color: string; material: string; finish: string; imageUrl: string }[] {
  const skuCount: Record<string, number> = {};
  const result: typeof products = [];

  for (const product of products) {
    const baseSku = product.sku;
    if (skuCount[baseSku] === undefined) {
      skuCount[baseSku] = 0;
    }
    skuCount[baseSku]++;

    // If this is a duplicate, append suffix
    const newSku = skuCount[baseSku] > 1 ? `${baseSku}-${skuCount[baseSku]}` : baseSku;
    result.push({ ...product, sku: newSku });
  }

  return result;
}

// POST: Batch seed all products from CSV files
export async function POST(request: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (message: string) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ message })}\n\n`));
      };

      try {
        send("========== VENDOR DATABASE SEED STARTING ==========");
        send(`Model: ${VOYAGE_MODEL}`);
        send(`Rate limit: ${RATE_LIMIT_DELAY_MS / 1000}s between Voyage API calls`);
        send(`CSV files to process: ${CSV_VENDOR_MAPPING.length}`);
        send("");

        // Clear existing products
        send("Clearing existing vendor products...");
        for (const table of ["vendor_a", "vendor_b", "vendor_c"] as const) {
          const cleared = await convex.mutation(api.vendors.clearVendorTable, { vendorTable: table });
          send(`  Cleared ${cleared} products from ${table}`);
        }
        send("");

        let totalSuccess = 0;
        let totalErrors = 0;
        let totalProducts = 0;

        // Process each CSV file
        for (const vendorConfig of CSV_VENDOR_MAPPING) {
          send(`========== Processing: ${vendorConfig.filename} ==========`);
          send(`  Vendor: ${vendorConfig.vendorName} (${vendorConfig.vendorTable})`);

          // Read CSV file
          const csvPath = path.join(process.cwd(), "vendor_csv", vendorConfig.filename);
          let csvContent: string;
          try {
            csvContent = fs.readFileSync(csvPath, "utf-8");
          } catch (err) {
            send(`  ERROR: Could not read file: ${err instanceof Error ? err.message : "Unknown"}`);
            continue;
          }

          // Parse CSV and deduplicate
          const rawProducts = parseCSV(csvContent);
          const products = deduplicateProducts(rawProducts);
          send(`  Found ${rawProducts.length} rows, ${products.length} after deduplication`);
          send("");

          totalProducts += products.length;

          for (let i = 0; i < products.length; i++) {
            const product = products[i];
            send(`[${i + 1}/${products.length}] ${product.name} (${product.sku})`);

            try {
              // Generate NLP data
              const nlpData = generateNLPData(product);

              // Generate embedding
              let embedding: number[];
              let embeddingType = "text";

              const textDescription = `${product.name} ${product.category} ${product.color} ${product.material} ${product.finish}`;

              if (product.imageUrl) {
                try {
                  send(`  [IMAGE] Generating embedding...`);
                  embedding = await getImageUrlEmbedding(product.imageUrl);
                  embeddingType = "image";
                  send(`  [IMAGE] Success (${embedding.length} dimensions)`);
                } catch {
                  send(`  [IMAGE] Failed, falling back to text`);
                  embedding = await getTextEmbedding(textDescription);
                  send(`  [TEXT] Success (${embedding.length} dimensions)`);
                }
              } else {
                embedding = await getTextEmbedding(textDescription);
                send(`  [TEXT] Success (${embedding.length} dimensions)`);
              }

              // Insert product
              await convex.mutation(api.vendors.addProduct, {
                vendorTable: vendorConfig.vendorTable,
                vendorId: vendorConfig.vendorId,
                vendorName: vendorConfig.vendorName,
                vendorContact: vendorConfig.vendorContact,
                vendorPhone: vendorConfig.vendorPhone,
                sku: product.sku,
                name: product.name,
                price: product.price,
                unit: "per sqft",
                stock: product.stock,
                imageUrl: product.imageUrl,
                embedding,
                attributes: {
                  category: product.category,
                  color: product.color,
                  material: product.material,
                  finish: product.finish,
                },
                // NLP fields
                description: nlpData.description,
                tags: nlpData.tags,
                priceRange: nlpData.priceRange,
                applications: nlpData.applications,
                style: nlpData.style,
              });

              totalSuccess++;
              send(`  Stored in ${vendorConfig.vendorTable} (${embeddingType})`);
              send(`    Style: ${nlpData.style} | Price: ${nlpData.priceRange}`);
            } catch (error) {
              totalErrors++;
              send(`  FAILED: ${error instanceof Error ? error.message : "Unknown"}`);
            }

            send("");
          }
        }

        send("========== SEED COMPLETE ==========");
        send(`Total products processed: ${totalProducts}`);
        send(`Successful: ${totalSuccess}`);
        send(`Failed: ${totalErrors}`);
        send("====================================");

        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ done: true, success: totalSuccess, errors: totalErrors })}\n\n`)
        );
        controller.close();
      } catch (error) {
        send(`FATAL ERROR: ${error instanceof Error ? error.message : "Unknown"}`);
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

// GET: Check current product counts
export async function GET() {
  try {
    const vendors = await convex.query(api.vendors.listVendors, {});
    return NextResponse.json({
      vendors,
      total: vendors.reduce((acc, v) => acc + v.productCount, 0),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to get counts" },
      { status: 500 }
    );
  }
}
