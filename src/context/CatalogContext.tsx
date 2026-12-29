import {
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { getCatalog } from "../services/catalog";
import type { CatalogResponse } from "../types/product";
import { CatalogContext } from "./catalog-context";

interface CatalogProviderProps {
  children: ReactNode;
  initialCatalog?: CatalogResponse | null;
}

export function CatalogProvider({
  children,
  initialCatalog = null,
}: CatalogProviderProps) {
  const [catalog, setCatalog] = useState<CatalogResponse | null>(initialCatalog);
  const [loading, setLoading] = useState(!initialCatalog);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialCatalog) return;

    let active = true;

    getCatalog()
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error ? reason.message : "Error desconocido"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialCatalog]);

  return (
    <CatalogContext.Provider value={{ catalog, loading, error }}>
      {children}
    </CatalogContext.Provider>
  );
}
