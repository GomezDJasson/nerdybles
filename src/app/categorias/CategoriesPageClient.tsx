"use client";

import { ArrowRight, ImageOff, Sparkles } from "lucide-react";
import Link from "next/link";
import { useCatalog } from "../../context/useCatalog";
import type { CatalogResponse } from "../../types/product";
import { getOptimizedCloudinaryUrl } from "../../utils/cloudinary";

export default function CategoriesPageClient({
  initialCatalog,
}: {
  initialCatalog: CatalogResponse | null;
}) {
  const context = useCatalog();
  const catalog = initialCatalog ?? context.catalog;
  const loading = !initialCatalog && context.loading;
  const error = initialCatalog ? null : context.error;
  const categories = (catalog?.categories ?? []).filter(
    (category) => category.showInFilters
  );

  return (
    <main className="min-h-[70vh]">
      <section className="border-b border-white/10 bg-[radial-gradient(ellipse_at_75%_20%,rgba(111,58,190,0.24),transparent_45%)]">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20">
          <p className="text-xs font-bold tracking-[0.22em] text-[#a78bfa]">
            EXPLORA NUESTRO UNIVERSO
          </p>
          <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">
            Todas las categorías
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-white/55 sm:text-base">
            Descubre nuestras colecciones y encuentra el universo al que
            pertenece tu próxima pieza favorita.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
        {error ? (
          <div className="rounded-3xl border border-red-400/20 bg-[#171222] px-6 py-14 text-center">
            <h2 className="text-xl font-bold">No pudimos cargar las categorías</h2>
            <p className="mt-2 text-sm text-white/50">
              Estamos teniendo dificultades para conectar con nuestro catálogo.
            </p>
          </div>
        ) : loading ? (
          <div
            className="rounded-3xl border border-white/10 bg-[#171222] px-6 py-14 text-center"
            role="status"
            aria-live="polite"
          >
            <p className="text-sm text-white/50">Cargando categorías...</p>
          </div>
        ) : categories.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#a78bfa]/30 bg-[#171222]/70 px-6 py-14 text-center">
            <Sparkles
              size={30}
              className="mx-auto text-[#a78bfa]"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-xl font-bold">Pronto tendremos colecciones</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-7 text-white/50">
              Estamos preparando las categorías de nuestro catálogo. Vuelve pronto
              para descubrirlas.
            </p>
            <Link
              href="/tienda"
              className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#f6c945] px-6 py-3 text-sm font-bold text-[#211807] transition-colors hover:bg-[#ffda68] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#a78bfa]"
            >
              Explorar tienda
              <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
            {categories.map((category) => (
              <Link
                key={category.name}
                href={`/tienda?categoria=${encodeURIComponent(category.name)}`}
                aria-label={`Ver categoría ${category.name}`}
                className="group overflow-hidden rounded-2xl border border-white/10 bg-[#171222] transition-all duration-300 hover:-translate-y-1 hover:border-[#a78bfa]/45 hover:bg-[#1d172b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f6c945] focus-visible:ring-offset-2 focus-visible:ring-offset-[#100d18]"
              >
                <div className="relative aspect-square overflow-hidden bg-[#211a30]">
                  {category.imageUrl ? (
                    <img
                      src={getOptimizedCloudinaryUrl(category.imageUrl, 640)}
                      alt={category.name}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#a78bfa]/60">
                      <ImageOff
                        size={34}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
