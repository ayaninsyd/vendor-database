# Vendor Database

A separate Convex project that simulates external vendor APIs for the Visual Inventory Search application.

## Overview

This project provides:
- **3 vendor tables** (`vendor_a`, `vendor_b`, `vendor_c`) with the same schema as `vendor_products`
- **HTTP APIs** for fetching vendors and searching products
- **Admin UI** for seeding data and testing APIs

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Set up Convex

```bash
# Create a new Convex project
npx convex dev --once --configure=new
```

This will create a new Convex deployment and generate the required files.

### 3. Configure environment variables

Create a `.env.local` file:

```bash
cp .env.example .env.local
```

Update the values:
- `NEXT_PUBLIC_CONVEX_URL` - Your Convex deployment URL (set automatically by Convex)
- `VOYAGE_API_KEY` - Your Voyage AI API key for generating embeddings

Add `VOYAGE_API_KEY` to your Convex dashboard environment variables as well.

### 4. Run the development server

```bash
npm run dev
```

This starts both Convex and Next.js in development mode.

## API Endpoints

### GET /api/vendors

Returns a list of all vendors with their product counts.

**Response:**
```json
{
  "vendors": [
    {
      "id": "vendor_a",
      "name": "Vendor A",
      "contact": "+91-9876543210",
      "productCount": 33
    }
  ]
}
```

### POST /api/search/:vendorId

Search products by embedding vector.

**Request:**
```json
{
  "embedding": [0.123, -0.456, ...],
  "limit": 10
}
```

**Response:**
```json
{
  "vendorId": "vendor_a",
  "vendorName": "Vendor A",
  "results": [
    {
      "sku": "SKU-001",
      "name": "Product Name",
      "price": 100,
      "unit": "sq.ft",
      "stock": 50,
      "imageUrl": "https://...",
      "attributes": {
        "category": "Tiles",
        "color": "Beige",
        "material": "Ceramic",
        "finish": "Polished"
      },
      "_score": 0.89
    }
  ]
}
```

## Seeding Data

1. Open the admin UI at `http://localhost:3000`
2. Select a vendor from the dropdown
3. Upload a CSV file with the following columns:
   - `sku` - Product SKU
   - `name` - Product name
   - `price` - Price (number)
   - `unit` - Unit of measurement
   - `stock` - Stock quantity (number)
   - `imageUrl` - Product image URL
   - `category` - Product category
   - `color` - Product color
   - `material` - Product material
   - `finish` - Product finish
4. Click "Start Seeding"

**Note:** Seeding includes a 21-second delay between products to handle Voyage AI rate limits.

## CSV Format Example

```csv
sku,name,price,unit,stock,imageUrl,category,color,material,finish
TILE-001,Beige Marble Tile,85,sq.ft,500,https://example.com/tile1.jpg,Tiles,Beige,Ceramic,Polished
TILE-002,Grey Granite Tile,120,sq.ft,300,https://example.com/tile2.jpg,Tiles,Grey,Granite,Matte
```

## Tech Stack

- **Next.js 16** - React framework
- **Tailwind CSS v4** - Styling
- **Convex** - Backend database and functions
- **Voyage AI** - Multimodal embeddings (1024 dimensions)

## Project Structure

```
vendor-database/
├── convex/
│   ├── schema.ts      # Database schema
│   ├── vendors.ts     # Vendor CRUD operations
│   ├── search.ts      # Vector search functions
│   ├── seed.ts        # Seeding with embedding generation
│   └── http.ts        # HTTP API endpoints
├── src/
│   ├── app/
│   │   ├── page.tsx   # Main dashboard
│   │   └── api/seed/  # Seeding API route
│   ├── components/
│   │   ├── VendorSelector.tsx
│   │   ├── SeedPanel.tsx
│   │   ├── DataView.tsx
│   │   └── ApiTester.tsx
│   └── lib/
│       └── utils.ts   # Utilities and types
└── package.json
```
