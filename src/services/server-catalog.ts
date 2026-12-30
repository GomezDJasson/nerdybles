import { unstable_cache } from "next/cache";
import { cache } from "react";
import { getFreshCatalog } from "./catalog";

// Persiste el catálogo en la Data Cache de Next.js durante 5 minutos.
// Si la consulta falla, Next.js no guarda el error como un resultado válido.
const getCachedCatalog = unstable_cache(
  () => getFreshCatalog(),
  ["nerdybles-catalog-v1"],
  {
    revalidate: 300,
    tags: ["catalog"],
  },
);

// React cache deduplicates calls made during the same server render request,
// including generateMetadata and the page component.
export const getServerCatalog = cache(() => getCachedCatalog());
