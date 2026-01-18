"use client";

import { useState, useMemo } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Sidebar } from "@/components/Sidebar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Package, ImageOff } from "lucide-react";
import {
  cn,
  getStockStatus,
  type VendorTable,
  type Product,
} from "@/lib/utils";

export default function ProductsPage() {
  const [selectedVendor, setSelectedVendor] = useState<VendorTable>("vendor_a");
  const [searchQuery, setSearchQuery] = useState("");

  const vendorsData = useQuery(api.vendors.listVendors);
  const vendors = vendorsData ?? [];

  const productsData = useQuery(api.vendors.getVendorProducts, {
    vendorTable: selectedVendor,
  });
  const products: Product[] = (productsData as Product[]) ?? [];

  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return products;

    const query = searchQuery.toLowerCase();
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        p.sku.toLowerCase().includes(query) ||
        p.attributes.category.toLowerCase().includes(query) ||
        p.attributes.color.toLowerCase().includes(query) ||
        p.attributes.material.toLowerCase().includes(query)
    );
  }, [products, searchQuery]);

  const isLoading = productsData === undefined;

  return (
    <div className="flex min-h-screen bg-[#fafaf9]">
      <Sidebar />

      <main className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="bg-white border-b border-stone-200 px-6 py-4 sticky top-0 z-30">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-stone-900">Products</h2>
              <p className="text-sm text-stone-500">View and manage vendor product catalogs</p>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-sm text-stone-500">Vendor:</span>
              <select
                value={selectedVendor}
                onChange={(e) => setSelectedVendor(e.target.value as VendorTable)}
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
          <Card className="h-full flex flex-col">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Product Catalog</CardTitle>
                  <p className="text-sm text-stone-500 mt-1">
                    Viewing <span className="font-medium">{selectedVendor}</span> data
                  </p>
                </div>
                <Badge variant="primary">{products.length} items</Badge>
              </div>

              <div className="relative mt-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                <Input
                  placeholder="Search by name, SKU, category..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </CardHeader>

            <CardContent className="flex-1 overflow-auto">
              {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {[...Array(8)].map((_, i) => (
                    <div key={i} className="h-64 bg-stone-100 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Package className="w-12 h-12 text-stone-300 mb-3" />
                  <p className="text-stone-500 font-medium">
                    {products.length === 0 ? "No products in this vendor" : "No matching products"}
                  </p>
                  <p className="text-sm text-stone-400 mt-1">
                    {products.length === 0
                      ? "Go to Seeding to upload CSV data"
                      : "Try a different search term"}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredProducts.map((product) => (
                    <ProductCard key={product._id} product={product} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

function ProductCard({ product }: { product: Product }) {
  const [imageError, setImageError] = useState(false);
  const stockStatus = getStockStatus(product.stock);

  return (
    <div className="bg-white border border-stone-100 rounded-xl overflow-hidden hover:shadow-md transition-shadow">
      <div className="aspect-[4/3] bg-stone-100 relative">
        {!imageError && product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            className="w-full h-full object-cover"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <ImageOff className="w-8 h-8 text-stone-300" />
          </div>
        )}
        <div className="absolute top-2 left-2">
          <Badge variant="primary">{product.attributes.category}</Badge>
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h4 className="font-semibold text-stone-900 line-clamp-1">{product.name}</h4>
        </div>

        <p className="text-xs text-stone-400 mb-2">SKU: {product.sku}</p>

        <div className="flex items-baseline gap-1 mb-3">
          <span className="text-lg font-semibold text-stone-900">
            ${product.price.toLocaleString("en-IN")}
          </span>
          <span className="text-sm text-stone-500">/{product.unit}</span>
        </div>

        <div className="flex flex-wrap gap-1 mb-3">
          <Badge variant="default">{product.attributes.color}</Badge>
          <Badge variant="default">{product.attributes.material}</Badge>
          <Badge variant="default">{product.attributes.finish}</Badge>
        </div>

        <div
          className={cn(
            "inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium",
            stockStatus === "in-stock" && "bg-green-50 text-green-700",
            stockStatus === "low-stock" && "bg-amber-50 text-amber-700",
            stockStatus === "out-of-stock" && "bg-red-50 text-red-700"
          )}
        >
          <span
            className={cn(
              "w-1.5 h-1.5 rounded-full",
              stockStatus === "in-stock" && "bg-green-500",
              stockStatus === "low-stock" && "bg-amber-500",
              stockStatus === "out-of-stock" && "bg-red-500"
            )}
          />
          {stockStatus === "in-stock" && `${product.stock} in stock`}
          {stockStatus === "low-stock" && `Low stock (${product.stock})`}
          {stockStatus === "out-of-stock" && "Out of stock"}
        </div>
      </div>
    </div>
  );
}
