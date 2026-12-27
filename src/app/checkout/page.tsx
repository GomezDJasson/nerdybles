import type { Metadata } from "next";
import CheckoutPageClient from "./CheckoutPageClient";

export const metadata: Metadata = {
  title: "Finalizar pedido | Nerdybles",
  description: "Completa tus datos y envía tu solicitud de pedido a Nerdybles por WhatsApp.",
  robots: { index: false, follow: true },
};

export default function CheckoutPage() {
  return <CheckoutPageClient />;
}
