const SITE_URL = "https://nerdybles.vercel.app";
const CATALOG_API_URL =
  "https://script.google.com/macros/s/AKfycbx7Tpq2ak2Opb2fn_m4q-Mn2u1Hws8voQIKn48P9YoAucXLihUqbZYU-XqiokC8HxVYkg/exec";

type SitemapProduct = {
  id?: unknown;
};

type CatalogPayload = {
  success?: boolean;
  products?: SitemapProduct[];
};

type SitemapResponse = {
  setHeader(name: string, value: string): void;
  status(code: number): SitemapResponse;
  send(body: string): void;
};

const staticPaths = [
  "/",
  "/tienda",
  "/categorias",
  "/contacto",
  "/politica-de-tratamiento-de-datos",
  "/terminos-y-condiciones",
];

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export default async function handler(
  _request: unknown,
  response: SitemapResponse,
) {
  try {
    const catalogResponse = await fetch(CATALOG_API_URL, {
      headers: { Accept: "application/json" },
    });

    if (!catalogResponse.ok) {
      throw new Error(`Catalog API returned ${catalogResponse.status}`);
    }

    const catalog = (await catalogResponse.json()) as CatalogPayload;

    if (!catalog.success || !Array.isArray(catalog.products)) {
      throw new Error("Catalog API returned an invalid payload");
    }

    const productPaths = catalog.products
      .map((product) => product.id)
      .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
      .map((id) => `/producto/${encodeURIComponent(id)}`);

    const urls = [...new Set([...staticPaths, ...productPaths])];

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls.map((path) => `  <url><loc>${escapeXml(`${SITE_URL}${path}`)}</loc></url>`),
      "</urlset>",
    ].join("\n");

    response.setHeader("Content-Type", "application/xml; charset=utf-8");
    response.setHeader(
      "Cache-Control",
      "public, s-maxage=3600, stale-while-revalidate=86400",
    );
    response.status(200).send(xml);
  } catch (error) {
    console.error("Could not generate Nerdybles sitemap:", error);
    response.setHeader("Content-Type", "text/plain; charset=utf-8");
    response.status(500).send("No se pudo generar el sitemap.");
  }
}
