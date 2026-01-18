import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type VendorTable = "vendor_a" | "vendor_b" | "vendor_c";

export interface ProductAttributes {
  category: string;
  color: string;
  material: string;
  finish: string;
}

export interface Product {
  _id: string;
  _creationTime?: number;
  vendorId: string;
  vendorName: string;
  vendorContact: string;
  sku: string;
  name: string;
  price: number;
  unit: string;
  stock: number;
  imageUrl: string;
  embedding: number[];
  attributes: ProductAttributes;
}

export interface ProductResult extends Omit<Product, "embedding"> {
  _score: number;
}

export interface Vendor {
  id: string;
  name: string;
  contact: string;
  productCount: number;
}

export interface CSVProduct {
  sku: string;
  name: string;
  price: number;
  unit: string;
  stock: number;
  imageUrl: string;
  category: string;
  color: string;
  material: string;
  finish: string;
}

// Parse CSV string to array of products
export function parseCSV(csvText: string): CSVProduct[] {
  const lines = csvText.trim().split("\n");
  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const products: CSVProduct[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length !== headers.length) continue;

    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      row[header] = values[index]?.trim() ?? "";
    });

    products.push({
      sku: row.sku || "",
      name: row.name || "",
      price: parseFloat(row.price) || 0,
      unit: row.unit || "per sqft",
      stock: parseInt(row.stock) || 0,
      imageUrl: row.imageurl || row.image_url || row.image || row["image link"] || "",
      category: row.category || "",
      color: row.color || "",
      material: row.material || "",
      finish: row.finish || "",
    });
  }

  return products;
}

// Parse a single CSV line handling quoted values
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);

  return result;
}

// Format price for display
export function formatPrice(price: number, unit: string): string {
  return `₹${price.toLocaleString("en-IN")}/${unit}`;
}

// Format time remaining for seeding
export function formatTimeRemaining(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}m ${remainingSeconds}s`;
}

// Get stock status
export function getStockStatus(stock: number): "in-stock" | "low-stock" | "out-of-stock" {
  if (stock === 0) return "out-of-stock";
  if (stock < 10) return "low-stock";
  return "in-stock";
}
