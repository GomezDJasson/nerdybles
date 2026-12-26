import type { Metadata } from "next";
import CategoriesPageClient from "./CategoriesPageClient";

export const metadata: Metadata = {
  title: "Categorías | Nerdybles",
  description:
    "Explora las categorías y colecciones de Nerdybles. Encuentra figuras y coleccionables de tus universos favoritos.",
};

export default function CategoriesPage() {
  return <CategoriesPageClient />;
}
