import { Suspense } from "react";
import type { Metadata } from "next";
import ShopPageClient from "./ShopPageClient";
import { getServerCatalog } from "../../services/server-catalog";

export const metadata: Metadata = {
  title: "Tienda | Figuras y coleccionables Nerdybles",
  description:
    "Explora el catálogo de Nerdybles. Busca figuras y coleccionables por categoría, marca y disponibilidad.",
  alternates: {
    canonical: "/tienda",
  },
};

function ShopFallback() {
  return (
    <main className="mx-auto flex min-h-[65vh] max-w-7xl items-center justify-center px-5 py-20">
      <p className="text-sm text-white/55" role="status">
        Preparando la tienda...
      </p>
    </main>
  );
}

export default async function ShopPage() {
  const initialCatalog = await getServerCatalog().catch(() => null);

  return (
    <Suspense fallback={<ShopFallback />}>
      <ShopPageClient initialCatalog={initialCatalog} />
    </Suspense>
  );
}
