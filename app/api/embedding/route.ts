import { NextRequest, NextResponse } from "next/server";

const VOYAGE_API_URL = "https://api.voyageai.com/v1/multimodalembeddings";

// Generate text embedding using Voyage AI
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { text } = body;

    if (!text) {
      return NextResponse.json(
        { success: false, error: "text is required" },
        { status: 400 }
      );
    }

    const voyageApiKey = process.env.VOYAGE_API_KEY;
    if (!voyageApiKey) {
      return NextResponse.json(
        { success: false, error: "VOYAGE_API_KEY environment variable is not set" },
        { status: 500 }
      );
    }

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
        model: "voyage-multimodal-3",
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return NextResponse.json(
        { success: false, error: `Voyage API error: ${response.status} - ${errorText}` },
        { status: 500 }
      );
    }

    const result = await response.json();
    if (result.data && result.data.length > 0) {
      return NextResponse.json({ success: true, embedding: result.data[0].embedding });
    }

    return NextResponse.json(
      { success: false, error: "No embedding returned from Voyage AI" },
      { status: 500 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
