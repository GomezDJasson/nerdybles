"use client";

import type { ReactNode } from "react";
import { CatalogProvider } from "../context/CatalogContext";
import { CartProvider } from "../context/CartContext";
import type { CatalogResponse } from "../types/product";

export default function Providers({
  children,
  initialCatalog,
}: {
  children: ReactNode;
  initialCatalog: CatalogResponse | null;
}) {
  return (
    <CatalogProvider initialCatalog={initialCatalog}>
      <CartProvider>{children}</CartProvider>
    </CatalogProvider>
  );
}
