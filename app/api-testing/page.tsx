"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Sidebar } from "@/components/Sidebar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Search,
  Clock,
  Code2,
  LayoutGrid,
  ImageOff,
  Copy,
  Check,
} from "lucide-react";
import { cn, type VendorTable, type ProductResult } from "@/lib/utils";

export default function ApiTestingPage() {
  const [selectedVendor, setSelectedVendor] = useState<VendorTable>("vendor_a");
  const [searchText, setSearchText] = useState("");
  const [limit, setLimit] = useState(5);
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<ProductResult[] | null>(null);
  const [responseTime, setResponseTime] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"cards" | "json">("cards");
  const [copied, setCopied] = useState(false);

  const vendorsData = useQuery(api.vendors.listVendors);
  const vendors = vendorsData ?? [];

  // Get the Convex site URL for HTTP endpoints
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL?.replace(".cloud", ".site") ?? "";

  const handleSearch = async () => {
    if (!searchText.trim()) return;

    setIsLoading(true);
    setError(null);
    setResults(null);

    try {
      // Generate embedding via Next.js API route
      const embeddingResponse = await fetch("/api/embedding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: searchText }),
      });

      const embeddingResult = await embeddingResponse.json();

      if (!embeddingResult.success || !embeddingResult.embedding) {
        throw new Error(embeddingResult.error || "Failed to generate embedding");
      }

      // Call the HTTP endpoint
      const startTime = performance.now();
      const response = await fetch(`${convexUrl}/api/search/${selectedVendor}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          embedding: embeddingResult.embedding,
          limit,
        }),
      });
      const endTime = performance.now();
      setResponseTime(Math.round(endTime - startTime));

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const data = await response.json();
      setResults(data.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsLoading(false);
    }
  };

  const copyEndpoint = () => {
    navigator.clipboard.writeText(`${convexUrl}/api/search/${selectedVendor}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const apiEndpoint = `${convexUrl}/api/search/${selectedVendor}`;

  return (
    <div className="flex min-h-screen bg-[#fafaf9]">
      <Sidebar />

      <main className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="bg-white border-b border-stone-200 px-6 py-4 sticky top-0 z-30">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-stone-900">API Testing</h2>
              <p className="text-sm text-stone-500">Test vendor search HTTP endpoints</p>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-sm text-stone-500">Vendor:</span>
              <select
                value={selectedVendor}
                onChange={(e) => {
                  setSelectedVendor(e.target.value as VendorTable);
                  setResults(null);
                }}
                className="px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-sm font-medium text-stone-700 focus:outline-none focus:ring-2 focus:ring-[#e86f3a]/20 focus:border-[#e86f3a]"
              >
                {vendors.map((vendor) => (
                  <option key={vendor.id} value={vendor.id}>
                    {vendor.name} ({vendor.productCount} products)
                  </option>
                ))}
              </select>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 p-6">
          <div className="max-w-4xl mx-auto space-y-6">
            {/* Endpoint Info */}
            <Card>
              <CardHeader>
                <CardTitle>Search Endpoint</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-sm bg-stone-100 px-4 py-3 rounded-lg text-stone-600 font-mono truncate">
                    POST {apiEndpoint}
                  </code>
                  <Button variant="ghost" size="icon" onClick={copyEndpoint}>
                    {copied ? (
                      <Check className="w-4 h-4 text-green-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </Button>
                </div>

                <div className="mt-4 p-4 bg-stone-50 rounded-lg">
                  <p className="text-xs font-medium text-stone-500 mb-2">Request Body:</p>
                  <pre className="text-xs text-stone-700 font-mono">
{`{
  "embedding": [1024 floats],
  "limit": 10
}`}
                  </pre>
                </div>
              </CardContent>
            </Card>

            {/* Search Tester */}
            <Card>
              <CardHeader>
                <CardTitle>Test Search</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-[1fr_120px] gap-4">
                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-1.5">
                      Search Text
                    </label>
                    <Input
                      placeholder="e.g., beige marble tiles with polished finish"
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                    />
                    <p className="text-xs text-stone-400 mt-1">
                      Text will be converted to embedding via Voyage AI
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-1.5">
                      Limit
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={50}
                      value={limit}
                      onChange={(e) => setLimit(parseInt(e.target.value) || 5)}
                    />
                  </div>
                </div>

                <Button
                  onClick={handleSearch}
                  disabled={!searchText.trim() || isLoading}
                  isLoading={isLoading}
                  className="w-full"
                >
                  <Search className="w-4 h-4" />
                  Search {selectedVendor}
                </Button>

                {/* Results Section */}
                {(results !== null || error) && (
                  <div className="border-t border-stone-100 pt-4 mt-4">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <h4 className="font-medium text-stone-900">Results</h4>
                        {responseTime && (
                          <div className="flex items-center gap-1 text-xs text-stone-500">
                            <Clock className="w-3 h-3" />
                            {responseTime}ms
                          </div>
                        )}
                        {results && <Badge variant="success">{results.length} found</Badge>}
                      </div>

                      {results && results.length > 0 && (
                        <div className="flex items-center gap-1 bg-stone-100 rounded-lg p-1">
                          <button
                            onClick={() => setViewMode("cards")}
                            className={cn(
                              "p-1.5 rounded transition-colors",
                              viewMode === "cards"
                                ? "bg-white shadow-sm text-stone-900"
                                : "text-stone-500 hover:text-stone-700"
                            )}
                          >
                            <LayoutGrid className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setViewMode("json")}
                            className={cn(
                              "p-1.5 rounded transition-colors",
                              viewMode === "json"
                                ? "bg-white shadow-sm text-stone-900"
                                : "text-stone-500 hover:text-stone-700"
                            )}
                          >
                            <Code2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {error ? (
                      <div className="p-4 bg-red-50 text-red-700 rounded-lg text-sm">{error}</div>
                    ) : results && results.length === 0 ? (
                      <div className="p-8 text-center text-stone-500">No matching products found</div>
                    ) : results && viewMode === "cards" ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {results.map((product) => (
                          <ResultCard key={product._id} product={product} />
                        ))}
                      </div>
                    ) : results && viewMode === "json" ? (
                      <pre className="bg-stone-900 text-stone-100 p-4 rounded-lg overflow-auto max-h-[500px] text-xs">
                        {JSON.stringify(
                          {
                            vendorId: selectedVendor,
                            results: results.map(({ _id, ...rest }) => rest),
                          },
                          null,
                          2
                        )}
                      </pre>
                    ) : null}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Orders API Info */}
            <Card>
              <CardHeader>
                <CardTitle>Orders API</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-stone-600">
                  The Orders API allows snap-source to place and manage orders.
                </p>

                <div className="space-y-3">
                  <div className="p-3 bg-stone-50 rounded-lg">
                    <code className="text-sm font-mono text-stone-700">
                      GET {convexUrl}/api/orders
                    </code>
                    <p className="text-xs text-stone-500 mt-1">List all orders (with optional status/vendor filters)</p>
                  </div>

                  <div className="p-3 bg-stone-50 rounded-lg">
                    <code className="text-sm font-mono text-stone-700">
                      POST {convexUrl}/api/orders
                    </code>
                    <p className="text-xs text-stone-500 mt-1">Create a new order</p>
                  </div>

                  <div className="p-3 bg-stone-50 rounded-lg">
                    <code className="text-sm font-mono text-stone-700">
                      GET {convexUrl}/api/orders/by-id?orderId=xxx
                    </code>
                    <p className="text-xs text-stone-500 mt-1">Get a specific order</p>
                  </div>

                  <div className="p-3 bg-stone-50 rounded-lg">
                    <code className="text-sm font-mono text-stone-700">
                      PATCH {convexUrl}/api/orders/by-id
                    </code>
                    <p className="text-xs text-stone-500 mt-1">Update order status</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}

function ResultCard({ product }: { product: ProductResult }) {
  const [imageError, setImageError] = useState(false);

  return (
    <div className="bg-stone-50 rounded-lg overflow-hidden border border-stone-100">
      <div className="aspect-[3/2] bg-stone-200 relative">
        {!imageError && product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            className="w-full h-full object-cover"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <ImageOff className="w-6 h-6 text-stone-300" />
          </div>
        )}
        <div className="absolute top-2 right-2">
          <Badge variant="primary" className="bg-[#e86f3a] text-white font-semibold">
            {(product._score * 100).toFixed(0)}%
          </Badge>
        </div>
      </div>

      <div className="p-3">
        <h5 className="font-medium text-stone-900 text-sm line-clamp-1">{product.name}</h5>
        <p className="text-xs text-stone-500 mt-0.5">{product.sku}</p>
        <div className="flex items-baseline gap-1 mt-2">
          <span className="font-semibold text-stone-900">
            ${product.price.toLocaleString("en-IN")}
          </span>
          <span className="text-xs text-stone-500">/{product.unit}</span>
        </div>
      </div>
    </div>
  );
}
