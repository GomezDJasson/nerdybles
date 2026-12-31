import { unstable_cache } from "next/cache";
import { cache } from "react";
import { getSupabaseCatalog } from "./supabase-catalog";

// El catálogo público de Supabase se mantiene en caché durante 5 minutos.
// La consulta usa únicamente la publishable key y las políticas RLS de lectura.
const getCachedCatalog = unstable_cache(
  () => getSupabaseCatalog(),
  ["nerdybles-supabase-catalog-v1"],
  {
    revalidate: 300,
    tags: ["catalog"],
  },
);

// Deduplica las llamadas realizadas durante el mismo render del servidor.
export const getServerCatalog = cache(() => getCachedCatalog());
