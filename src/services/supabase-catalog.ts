import { createClient } from "@supabase/supabase-js";
import type {
  CatalogCategory,
  CatalogResponse,
  Product,
} from "../types/product";

interface SupabaseCategory {
  name: string;
  display_order: number | null;
  image_url: string | null;
  show_in_web: boolean;
  show_in_filters: boolean;
}

interface SupabaseProductImage {
  image_url: string;
  display_order: number | null;
  is_primary: boolean;
}

interface SupabaseProduct {
  id: string;
  sku: string;
  name: string;
  date_added: string | null;
  brand: string | null;
  line: string | null;
  product_number: string | null;
  variant: string | null;
  collection: string | null;
  stock: number;
  price: number | string;
  technical_description: string | null;
  commercial_description: string | null;
  is_featured: boolean;
  category_data: { name: string } | null;
  product_images: SupabaseProductImage[] | null;
}

function getPublicSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !publishableKey) {
    throw new Error("Faltan las variables públicas de entorno de Supabase.");
  }

  // Este cliente no conserva sesiones ni depende de cookies administrativas.
  return createClient(supabaseUrl, publishableKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

function mapProduct(row: SupabaseProduct): Product {
  const orderedImages = [...(row.product_images ?? [])].sort((a, b) => {
    if (a.is_primary !== b.is_primary) {
      return a.is_primary ? -1 : 1;
    }

    return (a.display_order ?? 0) - (b.display_order ?? 0);
  });

  const imageUrls = orderedImages.map((image) => image.image_url);
  const stock = Number(row.stock) || 0;

  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    dateAdded: row.date_added ?? "",
    brand: row.brand ?? "",
    line: row.line ?? "",
    category: row.category_data?.name ?? "",
    number: row.product_number ?? "",
    variant: row.variant ?? "",
    collection: row.collection ?? "",
    stock,
    price: Number(row.price) || 0,
    technicalDescription: row.technical_description ?? "",
    commercialDescription: row.commercial_description ?? "",
    images: {
      main: imageUrls[0] ?? "",
      additional1: imageUrls[1] ?? "",
      additional2: imageUrls[2] ?? "",
    },
    availability: stock > 0 ? "Disponible" : "Agotado",
  };
}

function mapCategory(row: SupabaseCategory): CatalogCategory {
  return {
    name: row.name,
    order: row.display_order ?? 0,
    imageUrl: row.image_url ?? "",
    showInWeb: row.show_in_web,
    showInFilters: row.show_in_filters,
  };
}

export async function getSupabaseCatalog(): Promise<CatalogResponse> {
  const supabase = getPublicSupabaseClient();

  const [productsResult, categoriesResult] = await Promise.all([
    supabase
      .from("products")
      .select(
        `
          id,
          sku,
          name,
          date_added,
          brand,
          line,
          product_number,
          variant,
          collection,
          stock,
          price,
          technical_description,
          commercial_description,
          is_featured,
          category_data:categories(name),
          product_images(image_url, display_order, is_primary)
        `,
      )
      .eq("is_published", true)
      .order("name", { ascending: true }),
    supabase
      .from("categories")
      .select(
        "name, display_order, image_url, show_in_web, show_in_filters",
      )
      .order("display_order", { ascending: true }),
  ]);

  if (productsResult.error) {
    throw new Error(
      `Error al consultar los productos de Supabase: ${productsResult.error.message}`,
    );
  }

  if (categoriesResult.error) {
    throw new Error(
      `Error al consultar las categorías de Supabase: ${categoriesResult.error.message}`,
    );
  }

  const products = (productsResult.data as unknown as SupabaseProduct[]).map(
    mapProduct,
  );
  const categories = (
    categoriesResult.data as unknown as SupabaseCategory[]
  ).map(mapCategory);

  return {
    success: true,
    generatedAt: new Date().toISOString(),
    products,
    featured: products.filter((product, index) => {
      const row = productsResult.data[index] as unknown as SupabaseProduct;
      return row.is_featured;
    }),
    categories,
  };
}
