import type { Metadata } from "next";
import TermsAndConditionsPage from "../../components/TermsAndConditionsPage";

export const metadata: Metadata = {
  title: "Términos y Condiciones de Compra | Nerdybles",
  description:
    "Conoce las condiciones de compra, pagos, envíos, devoluciones y garantías de Nerdybles.",
  alternates: { canonical: "/terminos-y-condiciones" },
};

export default function TermsAndConditionsRoute() {
  return <TermsAndConditionsPage />;
}
