import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getServerCatalog } from "../../../services/server-catalog";
import ProductDetailClient from "./ProductDetailClient";

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { id } = await params;

  try {
    const catalog = await getServerCatalog();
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
  let product: Awaited<ReturnType<typeof getServerCatalog>>["products"][number] | undefined;
  let catalogLoaded = false;

  try {
    const catalog = await getServerCatalog();

    if (catalog.success && Array.isArray(catalog.products)) {
      catalogLoaded = true;
      product = catalog.products.find((item) => item.id === id);
    }
  } catch {
    // Si el catálogo no responde, el componente cliente conserva su estado de error.
  }

  if (catalogLoaded && !product) {
    notFound();
  }

  const productSchema = product
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        description:
          product.commercialDescription ||
          product.technicalDescription ||
          `Conoce ${product.name} en Nerdybles.`,
        sku: product.sku,
        ...(product.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}),
        ...(product.category ? { category: product.category } : {}),
        ...(product.images.main ? { image: [product.images.main] } : {}),
        offers: {
          "@type": "Offer",
          url: `https://nerdybles.vercel.app/producto/${encodeURIComponent(product.id)}`,
          priceCurrency: "COP",
          price: product.price,
          availability:
            product.availability === "Disponible" && product.stock > 0
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          seller: {
            "@type": "Organization",
            name: "Nerdybles",
            url: "https://nerdybles.vercel.app",
          },
        },
      }
    : null;

  const serializedSchema = productSchema
    ? JSON.stringify(productSchema).replace(/</g, "\\u003c")
    : null;

  return (
    <>
      {serializedSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializedSchema }}
        />
      )}
      <ProductDetailClient id={id} initialProduct={product ?? null} />
    </>
  );
}
