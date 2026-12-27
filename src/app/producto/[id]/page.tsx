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
  let productSchema: Record<string, unknown> | null = null;

  try {
    const catalog = await getFreshCatalog();
    const product = catalog.products.find((item) => item.id === id);

    if (product) {
      const description =
        product.commercialDescription ||
        product.technicalDescription ||
        `Conoce ${product.name} en Nerdybles.`;

      productSchema = {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        description,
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
            product.availability === "Disponible"
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          seller: {
            "@type": "Organization",
            name: "Nerdybles",
            url: "https://nerdybles.vercel.app",
          },
        },
      };
    }
  } catch {
    // El detalle del producto conserva su carga desde el cliente.
  }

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
      <ProductDetailClient id={id} />
    </>
  );
}
