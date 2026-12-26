
"use client";

import type { ReactNode } from "react";
import { CatalogProvider } from "../context/CatalogContext";
import { CartProvider } from "../context/CartContext";

export default function Providers({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <CatalogProvider>
      <CartProvider>{children}</CartProvider>
    </CatalogProvider>
  );
}
