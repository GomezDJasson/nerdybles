import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useCatalog } from "../context/useCatalog";

const SITE_URL = "https://nerdybles.vercel.app";
const DEFAULT_TITLE = "Nerdybles | Figuras y coleccionables";
const DEFAULT_DESCRIPTION =
  "Descubre figuras, accesorios y artículos coleccionables en Nerdybles. Explora nuestro catálogo y consulta disponibilidad por WhatsApp.";
const DEFAULT_IMAGE = `${SITE_URL}/nerdbot.png`;

function setMeta(attribute: "name" | "property", key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(
    `meta[${attribute}="${key}"]`,
  );

  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }

  element.content = content;
}

function setCanonical(url: string) {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');

  if (!element) {
    element = document.createElement("link");
    element.rel = "canonical";
    document.head.appendChild(element);
  }

  element.href = url;
}

function SeoManager() {
  const { pathname, search } = useLocation();
  const { catalog } = useCatalog();

  useEffect(() => {
    let title = DEFAULT_TITLE;
    let description = DEFAULT_DESCRIPTION;
    let image = DEFAULT_IMAGE;
    let noindex = false;

    if (pathname === "/tienda") {
      title = "Tienda de figuras y coleccionables | Nerdybles";
      description =
        "Explora el catálogo de Nerdybles: figuras, coleccionables y artículos para fans. Consulta productos y disponibilidad.";
      noindex = Boolean(search);
    } else if (pathname === "/categorias") {
      title = "Categorías de coleccionables | Nerdybles";
      description =
        "Explora las categorías de Nerdybles y descubre figuras y coleccionables de tus universos favoritos.";
    } else if (pathname === "/contacto") {
      title = "Contacto y atención al cliente | Nerdybles";
      description =
        "Contacta a Nerdybles por WhatsApp o correo para consultar productos, disponibilidad, compras y pedidos.";
    } else if (pathname === "/politica-de-tratamiento-de-datos") {
      title = "Política de tratamiento de datos | Nerdybles";
      description = "Conoce cómo Nerdybles trata y protege los datos personales de sus usuarios.";
    } else if (pathname === "/terminos-y-condiciones") {
      title = "Términos y condiciones | Nerdybles";
      description = "Consulta los términos y condiciones de uso y compra de la tienda Nerdybles.";
    } else if (pathname === "/carrito" || pathname === "/checkout") {
      title = pathname === "/carrito" ? "Carrito de compras | Nerdybles" : "Finalizar pedido | Nerdybles";
      description = "Gestiona tu solicitud de compra en Nerdybles.";
      noindex = true;
    } else if (pathname.startsWith("/producto/")) {
      const id = pathname.slice("/producto/".length);
      const product = catalog?.products.find((item) => item.id === decodeURIComponent(id));

      if (product) {
        title = `${product.name} | Nerdybles`;
        description =
          product.commercialDescription ||
          `Conoce ${product.name} en Nerdybles. Consulta precio y disponibilidad de este coleccionable.`;
        image = product.images.main
          ? new URL(product.images.main, SITE_URL).href
          : DEFAULT_IMAGE;
      } else {
        title = "Producto | Nerdybles";
        description = "Consulta los productos y coleccionables disponibles en Nerdybles.";
        noindex = true;
      }
    } else if (pathname !== "/") {
      title = "Página no encontrada | Nerdybles";
      description = "La página que buscas no está disponible en Nerdybles.";
      noindex = true;
    }

    const canonicalPath = pathname === "/tienda" ? "/tienda" : pathname;
    const canonical = `${SITE_URL}${canonicalPath === "/" ? "/" : canonicalPath}`;

    document.title = title;
    setMeta("name", "description", description);
    setMeta("name", "robots", noindex ? "noindex, follow" : "index, follow");
    setMeta("property", "og:type", "website");
    setMeta("property", "og:site_name", "Nerdybles");
    setMeta("property", "og:locale", "es_CO");
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    setMeta("property", "og:url", canonical);
    setMeta("property", "og:image", image);
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", description);
    setMeta("name", "twitter:image", image);
    setCanonical(canonical);
  }, [catalog, pathname, search]);

  return null;
}

export default SeoManager;
