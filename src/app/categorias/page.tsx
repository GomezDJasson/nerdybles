import type { Metadata } from "next";
import CategoriesPageClient from "./CategoriesPageClient";
import { getServerCatalog } from "../../services/server-catalog";

export const metadata: Metadata = {
  title: "Categorías | Nerdybles",
  description:
    "Explora las categorías y colecciones de Nerdybles. Encuentra figuras y coleccionables de tus universos favoritos.",
  alternates: {
    canonical: "/categorias",
  },
};

export default async function CategoriesPage() {
  const initialCatalog = await getServerCatalog().catch(() => null);

  return <CategoriesPageClient initialCatalog={initialCatalog} />;
}
