import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";

const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

// Rate limiting configuration
const RATE_LIMIT_DELAY_MS = 21000; // 21 seconds between Voyage API calls to avoid rate limits (3 RPM)

// Global in-memory tracker for last API call timestamp
let lastVoyageApiCallTimestamp = 0;

// Vendor metadata - derived from vendorTable
const VENDOR_INFO: Record<string, { id: string; name: string; contact: string }> = {
  vendor_a: { id: "vendor_a", name: "Vendor A", contact: "+91-9876543210" },
  vendor_b: { id: "vendor_b", name: "Vendor B", contact: "+91-9876543211" },
  vendor_c: { id: "vendor_c", name: "Vendor C", contact: "+91-9876543212" },
};

const VOYAGE_API_URL = "https://api.voyageai.com/v1/multimodalembeddings";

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

  // Wait for rate limit before making API call
  await waitForRateLimit();

  const response = await fetch(VOYAGE_API_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${voyageApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      inputs: [
        {
          content: [
            {
              type: "text",
              text: text,
            },
          ],
        },
      ],
      model: "voyage-multimodal-3.5",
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

  // Wait for rate limit before making API call
  await waitForRateLimit();

  const response = await fetch(VOYAGE_API_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${voyageApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      inputs: [
        {
          content: [
            {
              type: "image_url",
              image_url: imageUrl,
            },
          ],
        },
      ],
      model: "voyage-multimodal-3.5",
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

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate required fields
    const required = ["vendorTable", "name", "price", "stock", "attributes"];
    for (const field of required) {
      if (body[field] === undefined) {
        return NextResponse.json(
          { success: false, error: `Missing required field: ${field}` },
          { status: 400 }
        );
      }
    }

    // Get vendor info from vendorTable
    const vendorInfo = VENDOR_INFO[body.vendorTable];
    if (!vendorInfo) {
      return NextResponse.json(
        { success: false, error: `Invalid vendorTable: ${body.vendorTable}` },
        { status: 400 }
      );
    }

    // Create text description for embedding
    const textDescription = `${body.name} ${body.attributes.category} ${body.attributes.color} ${body.attributes.material} ${body.attributes.finish} tile flooring`;

    let embedding: number[];
    let embeddingType = "text";

    // Try image URL embedding first, fallback to text
    if (body.imageUrl && body.imageUrl.trim() !== "") {
      try {
        console.log(`[IMAGE] Trying URL: ${body.imageUrl}`);
        embedding = await getImageUrlEmbedding(body.imageUrl);
        embeddingType = "image";
        console.log(`[IMAGE] Success - ${embedding.length} dimensions`);
      } catch (imageError) {
        console.log(`[IMAGE] Failed: ${imageError instanceof Error ? imageError.message : "Unknown"}`);
        console.log(`[TEXT] Falling back to text embedding...`);
        embedding = await getTextEmbedding(textDescription);
        console.log(`[TEXT] Success - ${embedding.length} dimensions`);
      }
    } else {
      // No image URL, use text embedding
      console.log(`[TEXT] No image URL, using text embedding...`);
      embedding = await getTextEmbedding(textDescription);
      console.log(`[TEXT] Success - ${embedding.length} dimensions`);
    }

    // Insert product into Convex
    const productId = await convex.mutation(api.vendors.addProduct, {
      vendorTable: body.vendorTable,
      vendorId: vendorInfo.id,
      vendorName: vendorInfo.name,
      vendorContact: vendorInfo.contact,
      sku: body.sku || `SKU-${Date.now()}`,
      name: body.name,
      price: body.price,
      unit: body.unit || "per sqft",
      stock: body.stock,
      imageUrl: body.imageUrl || "",
      embedding,
      attributes: {
        category: body.attributes.category || "",
        color: body.attributes.color || "",
        material: body.attributes.material || "",
        finish: body.attributes.finish || "",
      },
    });

    return NextResponse.json({ success: true, productId, embeddingType });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Seed error:", message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
