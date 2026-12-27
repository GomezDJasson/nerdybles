import type { Metadata } from "next";
import { getFreshCatalog } from "../../../services/catalog";
import ProductDetailClient from "./ProductDetailClient";

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { id } = await params;

  try {
    const catalog = await getFreshCatalog();
    const product = catalog.products.find((item) => item.id === id);

    if (product) {
      const description =
        product.commercialDescription ||
        product.technicalDescription ||
        `Conoce ${product.name} en Nerdybles. Consulta su precio y disponibilidad.`;

      return {
        title: `${product.name} | Nerdybles`,
        description: description.slice(0, 160),
        alternates: {
          canonical: `/producto/${encodeURIComponent(product.id)}`,
        },
        openGraph: {
          title: `${product.name} | Nerdybles`,
          description: description.slice(0, 160),
          images: product.images.main ? [{ url: product.images.main, alt: product.name }] : [],
          type: "website",
        },
      };
    }
  } catch {
    // La página cliente mostrará el estado de error si el catálogo no responde.
  }

  return {
    title: "Producto | Nerdybles",
    description: "Explora figuras y coleccionables en Nerdybles.",
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { id } = await params;
  return <ProductDetailClient id={id} />;
}
