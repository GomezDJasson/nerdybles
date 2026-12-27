import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Página no encontrada | Nerdybles",
  robots: {
    index: false,
    follow: true,
  },
};

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[65vh] max-w-3xl flex-col items-center justify-center px-5 py-20 text-center">
      <p className="text-sm font-bold tracking-[0.2em] text-[#a78bfa]">
        ERROR 404
      </p>
      <h1 className="mt-3 text-3xl font-black sm:text-4xl">
        Esta página no está disponible
      </h1>
      <p className="mt-4 max-w-lg text-sm leading-7 text-white/55">
        Puede que el enlace haya cambiado o que la página ya no exista. Puedes
        continuar explorando Nerdybles desde nuestra tienda.
      </p>
      <Link
        href="/tienda"
        className="mt-7 inline-flex min-h-12 items-center justify-center rounded-full bg-[#f6c945] px-6 py-3 text-sm font-extrabold text-[#211807] transition-colors hover:bg-[#ffda68] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f6c945]"
      >
        Explorar la tienda
      </Link>
    </main>
  );
}
