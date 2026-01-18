"use client";

import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Sidebar } from "@/components/Sidebar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Upload,
  FileText,
  Trash2,
  Play,
  Square,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import {
  cn,
  parseCSV,
  formatTimeRemaining,
  type VendorTable,
  type CSVProduct,
} from "@/lib/utils";
import { toast } from "sonner";

type SeedingStatus = "idle" | "parsing" | "seeding" | "complete" | "error" | "cancelled";

interface SeedingState {
  status: SeedingStatus;
  totalProducts: number;
  completedProducts: number;
  currentProduct: string;
  error: string | null;
  csvProducts: CSVProduct[];
}

export default function SeedingPage() {
  const [selectedVendor, setSelectedVendor] = useState<VendorTable>("vendor_a");
  const [state, setState] = useState<SeedingState>({
    status: "idle",
    totalProducts: 0,
    completedProducts: 0,
    currentProduct: "",
    error: null,
    csvProducts: [],
  });
  const [shouldCancel, setShouldCancel] = useState(false);

  const vendorsData = useQuery(api.vendors.listVendors);
  const vendors = vendorsData ?? [];
  const productCount = vendors.find((v) => v.id === selectedVendor)?.productCount ?? 0;

  const clearTable = useMutation(api.vendors.clearVendorTable);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setState((s) => ({ ...s, status: "parsing", error: null }));

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const products = parseCSV(text);

        if (products.length === 0) {
          setState((s) => ({
            ...s,
            status: "error",
            error: "No valid products found in CSV",
          }));
          return;
        }

        setState((s) => ({
          ...s,
          status: "idle",
          csvProducts: products,
          totalProducts: products.length,
        }));
        toast.success(`Parsed ${products.length} products from CSV`);
      } catch {
        setState((s) => ({
          ...s,
          status: "error",
          error: "Failed to parse CSV file",
        }));
      }
    };
    reader.readAsText(file);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "text/csv": [".csv"] },
    maxFiles: 1,
    disabled: state.status === "seeding",
  });

  const startSeeding = async () => {
    if (state.csvProducts.length === 0) return;

    setShouldCancel(false);
    setState((s) => ({
      ...s,
      status: "seeding",
      completedProducts: 0,
      error: null,
    }));

    for (let i = 0; i < state.csvProducts.length; i++) {
      if (shouldCancel) {
        setState((s) => ({ ...s, status: "cancelled" }));
        return;
      }

      const product = state.csvProducts[i];
      setState((s) => ({
        ...s,
        currentProduct: product.name,
        completedProducts: i,
      }));

      try {
        const response = await fetch("/api/seed", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            vendorTable: selectedVendor,
            sku: product.sku,
            name: product.name,
            price: product.price,
            unit: product.unit,
            stock: product.stock,
            imageUrl: product.imageUrl,
            attributes: {
              category: product.category,
              color: product.color,
              material: product.material,
              finish: product.finish,
            },
          }),
        });

        const result = await response.json();
        if (!result.success) {
          console.error("Seed error:", result.error);
          toast.error(`Failed: ${product.name}`);
        }

        // Wait 21 seconds for rate limiting (except for the last product)
        if (i < state.csvProducts.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 21000));
        }
      } catch (error) {
        console.error("Seeding error:", error);
        setState((s) => ({
          ...s,
          status: "error",
          error: `Failed to seed product: ${product.name}`,
        }));
        return;
      }
    }

    setState((s) => ({
      ...s,
      status: "complete",
      completedProducts: s.totalProducts,
      currentProduct: "",
    }));
    toast.success(`Successfully seeded ${state.csvProducts.length} products`);
  };

  const cancelSeeding = () => {
    setShouldCancel(true);
  };

  const handleClearTable = async () => {
    if (!confirm(`Are you sure you want to clear all products from ${selectedVendor}?`)) {
      return;
    }

    try {
      const count = await clearTable({ vendorTable: selectedVendor });
      setState({
        status: "idle",
        totalProducts: 0,
        completedProducts: 0,
        currentProduct: "",
        error: null,
        csvProducts: [],
      });
      toast.success(`Cleared ${count} products from ${selectedVendor}`);
    } catch (error) {
      toast.error("Failed to clear table");
    }
  };

  const resetState = () => {
    setState({
      status: "idle",
      totalProducts: 0,
      completedProducts: 0,
      currentProduct: "",
      error: null,
      csvProducts: [],
    });
  };

  const progress =
    state.totalProducts > 0
      ? Math.round((state.completedProducts / state.totalProducts) * 100)
      : 0;

  const remainingProducts = state.totalProducts - state.completedProducts;
  const estimatedTimeRemaining = remainingProducts * 21;

  return (
    <div className="flex min-h-screen bg-[#fafaf9]">
      <Sidebar />

      <main className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="bg-white border-b border-stone-200 px-6 py-4 sticky top-0 z-30">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-stone-900">Seeding</h2>
              <p className="text-sm text-stone-500">Upload CSV data to populate vendor products</p>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-sm text-stone-500">Vendor:</span>
              <select
                value={selectedVendor}
                onChange={(e) => setSelectedVendor(e.target.value as VendorTable)}
                disabled={state.status === "seeding"}
                className="px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-sm font-medium text-stone-700 focus:outline-none focus:ring-2 focus:ring-[#e86f3a]/20 focus:border-[#e86f3a] disabled:opacity-50"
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
          <div className="max-w-2xl mx-auto">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Seed Data</CardTitle>
                  <p className="text-sm text-stone-500 mt-1">
                    Upload CSV for <span className="font-medium">{selectedVendor}</span>
                  </p>
                </div>
                <Badge variant={productCount > 0 ? "success" : "default"}>
                  {productCount} products
                </Badge>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* CSV Format info */}
                <div className="p-4 bg-stone-50 rounded-lg border border-stone-200">
                  <p className="text-sm font-medium text-stone-700 mb-2">Expected CSV columns:</p>
                  <code className="text-xs text-stone-600 block">
                    sku, name, price, unit, stock, imageUrl, category, color, material, finish
                  </code>
                </div>

                {/* Dropzone */}
                {state.status !== "seeding" && (
                  <div
                    {...getRootProps()}
                    className={cn(
                      "border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors",
                      isDragActive
                        ? "border-[#e86f3a] bg-[#fef7f4]"
                        : "border-stone-200 hover:border-stone-300 hover:bg-stone-50",
                      state.csvProducts.length > 0 && "border-green-300 bg-green-50"
                    )}
                  >
                    <input {...getInputProps()} />
                    {state.csvProducts.length > 0 ? (
                      <div className="flex flex-col items-center gap-2">
                        <FileText className="w-10 h-10 text-green-600" />
                        <p className="text-sm font-medium text-green-700">
                          {state.csvProducts.length} products ready to seed
                        </p>
                        <p className="text-xs text-stone-500">
                          Drop another file to replace
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2">
                        <Upload className="w-10 h-10 text-stone-400" />
                        <p className="text-sm text-stone-600">
                          {isDragActive
                            ? "Drop the CSV file here"
                            : "Drag & drop CSV file, or click to browse"}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Progress */}
                {state.status === "seeding" && (
                  <div className="space-y-3 p-4 bg-stone-50 rounded-lg">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-stone-600">
                        Seeding: <span className="font-medium">{state.currentProduct}</span>
                      </span>
                      <span className="text-stone-500">
                        {state.completedProducts} / {state.totalProducts}
                      </span>
                    </div>

                    <div className="h-2 bg-stone-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#e86f3a] transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-stone-500">
                      <span>{progress}% complete</span>
                      <span>~{formatTimeRemaining(estimatedTimeRemaining)} remaining</span>
                    </div>
                  </div>
                )}

                {/* Status Messages */}
                {state.status === "complete" && (
                  <div className="flex items-center gap-2 p-4 bg-green-50 text-green-700 rounded-lg">
                    <CheckCircle2 className="w-5 h-5" />
                    <span className="text-sm font-medium">
                      Successfully seeded {state.totalProducts} products
                    </span>
                  </div>
                )}

                {state.status === "error" && (
                  <div className="flex items-center gap-2 p-4 bg-red-50 text-red-700 rounded-lg">
                    <AlertCircle className="w-5 h-5" />
                    <span className="text-sm">{state.error}</span>
                  </div>
                )}

                {state.status === "cancelled" && (
                  <div className="flex items-center gap-2 p-4 bg-amber-50 text-amber-700 rounded-lg">
                    <AlertCircle className="w-5 h-5" />
                    <span className="text-sm font-medium">
                      Seeding cancelled at {state.completedProducts} / {state.totalProducts}
                    </span>
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-2">
                  {state.status === "seeding" ? (
                    <Button variant="danger" onClick={cancelSeeding} className="flex-1">
                      <Square className="w-4 h-4" />
                      Cancel
                    </Button>
                  ) : (
                    <>
                      <Button
                        onClick={startSeeding}
                        disabled={state.csvProducts.length === 0}
                        className="flex-1"
                      >
                        <Play className="w-4 h-4" />
                        Start Seeding
                      </Button>
                      {(state.status === "complete" ||
                        state.status === "error" ||
                        state.status === "cancelled") && (
                        <Button variant="secondary" onClick={resetState}>
                          Reset
                        </Button>
                      )}
                    </>
                  )}
                </div>

                {/* Clear Table */}
                {productCount > 0 && state.status !== "seeding" && (
                  <Button
                    variant="ghost"
                    onClick={handleClearTable}
                    className="w-full text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                    Clear {selectedVendor} table ({productCount} products)
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
