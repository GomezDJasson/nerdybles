import type { Metadata } from "next";
import CartPageClient from "./CartPageClient";

export const metadata: Metadata = {
  title: "Carrito de compras | Nerdybles",
  description: "Revisa los productos seleccionados y prepara tu pedido en Nerdybles.",
  robots: { index: false, follow: true },
};

export default function CartPage() {
  return <CartPageClient />;
}
