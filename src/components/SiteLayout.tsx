import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { ChevronDown, Menu, MessageCircle, Search, ShoppingCart, X } from "lucide-react";
import SocialIcon, { type SocialNetwork } from "./SocialIcon";
import { useCart } from "../context/useCart";
import { useCatalog } from "../context/useCatalog";
import nerdBot from "../../nerdbot.png";

const navigation = [
  { label: "Inicio", to: "/" },
  { label: "Contacto", to: "/contacto" },
];

const socialLinks: { label: SocialNetwork; href: string }[] = [
  { label: "Instagram", href: "https://www.instagram.com/nerdybles/" },
  { label: "Facebook", href: "https://www.facebook.com/nerdybles" },
  { label: "TikTok", href: "https://www.tiktok.com/@juliethmar8" },
  { label: "X", href: "https://x.com/nerdybles" },
  { label: "YouTube", href: "https://www.youtube.com/@nerdybles" },
  { label: "Threads", href: "https://www.threads.net/@nerdybles" },
];

function CartIndicator() {
  const { totalQuantity } = useCart();

  return (
    <Link
      to="/carrito"
      aria-label={`Carrito de compras, ${totalQuantity} artículos`}
      className="relative flex size-10 items-center justify-center rounded-xl text-white/75 transition-colors hover:bg-white/5 hover:text-[#c4b5fd] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6c945]"
    >
      <ShoppingCart size={21} />
      {totalQuantity > 0 && (
        <span className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[#f6c945] px-1 text-[10px] font-black leading-none text-[#211807]">
          {totalQuantity > 99 ? "99+" : totalQuantity}
        </span>
      )}
    </Link>
  );
}

function SiteLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { catalog } = useCatalog();
  const closeMenu = () => setMenuOpen(false);
  const normalizedSearch = search.trim().toLocaleLowerCase("es");
  const suggestions = normalizedSearch
    ? (catalog?.products ?? []).filter((product) =>
        [
          product.name,
          product.sku,
          product.brand,
          product.line,
          product.category,
          product.number,
          product.variant,
          product.collection,
          product.technicalDescription,
          product.commercialDescription,
        ].some((value) => value.toLocaleLowerCase("es").includes(normalizedSearch)),
      ).slice(0, 6)
    : [];

  useEffect(() => {
    if (!searchOpen) return;
    const visibleInput = Array.from(searchRef.current?.querySelectorAll("input") ?? [])
      .find((input) => input.getClientRects().length > 0);
    visibleInput?.focus();

    const handlePointerDown = (event: PointerEvent) => {
      if (!searchRef.current?.contains(event.target as Node)) {
        setSearchOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSearchOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [searchOpen]);

  const openProduct = (productId: string) => {
    navigate(`/producto/${productId}`);
    setSearchOpen(false);
    setSearch("");
  };

  const showAllResults = () => {
    if (!normalizedSearch) return;
    navigate(`/tienda?q=${encodeURIComponent(search.trim())}`);
    setSearchOpen(false);
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[#100d18] text-white">
      <header ref={searchRef} className="sticky top-0 z-50 border-b border-white/10 bg-[#100d18]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link
            to="/"
            className="flex items-center gap-3"
            aria-label="Nerdybles, ir al inicio"
            onClick={closeMenu}
          >
            <img src={nerdBot} alt="" className="h-11 w-11 rounded-xl object-contain" />
            <span className="brand-name text-xl font-bold tracking-tight">Nerdybles</span>
          </Link>

          <div className="hidden items-center gap-7 md:flex">
            <nav className="flex items-center gap-8" aria-label="Navegación principal">
              {navigation.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  className="text-sm font-medium text-white/65 transition-colors hover:text-white"
                >
                  {item.label}
                </Link>
              ))}
              <details className="group relative">
                <summary className="flex cursor-pointer list-none items-center gap-1 text-sm font-medium text-white/65 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f6c945] [&::-webkit-details-marker]:hidden">
                  Tienda
                  <ChevronDown size={15} className="transition-transform group-open:rotate-180" />
                </summary>
                <div className="absolute left-0 top-full z-50 mt-3 min-w-48 rounded-xl border border-white/10 bg-[#171222] p-2 shadow-2xl">
                  <Link
                    to="/tienda"
                    onClick={(event) => {
                      const dropdown = event.currentTarget.closest("details");
                      if (dropdown) dropdown.open = false;
                    }}
                    className="block rounded-lg px-3 py-2.5 text-sm text-white/75 transition-colors hover:bg-white/5 hover:text-white"
                  >
                    Ver productos
                  </Link>
                  <Link
                    to="/categorias"
                    onClick={(event) => {
                      const dropdown = event.currentTarget.closest("details");
                      if (dropdown) dropdown.open = false;
                    }}
                    className="block rounded-lg px-3 py-2.5 text-sm text-white/75 transition-colors hover:bg-white/5 hover:text-white"
                  >
                    Categorías
                  </Link>
                </div>
              </details>
            </nav>
            <div className="relative">
              <button
                type="button"
                onClick={() => setSearchOpen((open) => !open)}
                aria-label={searchOpen ? "Cerrar búsqueda" : "Abrir búsqueda"}
                aria-expanded={searchOpen}
                className="flex size-10 items-center justify-center rounded-xl text-white/75 transition-colors hover:bg-white/5 hover:text-[#c4b5fd] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6c945]"
              >
                {searchOpen ? <X size={20} /> : <Search size={20} />}
              </button>
              {searchOpen && (
                <div className="absolute right-0 top-12 z-50 w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-[#171222] p-3 shadow-2xl">
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") showAllResults();
                    }}
                    placeholder="Buscar figuras, marcas, referencias..."
                    aria-label="Buscar en el catálogo"
                    className="w-full rounded-xl border border-white/10 bg-[#100d18] px-4 py-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#a78bfa]"
                  />
                  {normalizedSearch && (
                    <div className="mt-2 max-h-80 overflow-y-auto">
                      {suggestions.length > 0 ? suggestions.map((product) => (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => openProduct(product.id)}
                          className="block w-full rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-white/5"
                        >
                          <span className="block font-semibold text-white">{product.name}</span>
                          <span className="mt-0.5 block text-xs text-white/45">{product.brand} · {product.sku}</span>
                        </button>
                      )) : (
                        <p className="px-3 py-3 text-sm text-white/50">No encontramos coincidencias.</p>
                      )}
                      <button
                        type="button"
                        onClick={showAllResults}
                        className="mt-1 w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#c4b5fd] transition-colors hover:bg-white/5"
                      >
                        Ver todos los resultados
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
            <CartIndicator />
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <div ref={searchRef} className="relative">
              <button
                type="button"
                onClick={() => setSearchOpen((open) => !open)}
                aria-label={searchOpen ? "Cerrar búsqueda" : "Abrir búsqueda"}
                aria-expanded={searchOpen}
                className="flex size-10 items-center justify-center rounded-xl text-white/75 transition-colors hover:bg-white/5 hover:text-[#c4b5fd] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6c945]"
              >
                {searchOpen ? <X size={20} /> : <Search size={20} />}
              </button>
            </div>
            <CartIndicator />
            <button
              type="button"
              className="rounded-xl p-2 text-white"
              aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={23} /> : <Menu size={23} />}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="border-t border-white/10 bg-[#171222] px-5 py-3 md:hidden">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") showAllResults();
              }}
              placeholder="Buscar figuras, marcas, referencias..."
              aria-label="Buscar en el catálogo"
              className="w-full rounded-xl border border-white/10 bg-[#100d18] px-4 py-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#a78bfa]"
            />
            {normalizedSearch && (
              <div className="mt-2 max-h-72 overflow-y-auto">
                {suggestions.length > 0 ? suggestions.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => openProduct(product.id)}
                    className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-white/5"
                  >
                    <span className="block font-semibold text-white">{product.name}</span>
                    <span className="mt-0.5 block text-xs text-white/45">{product.brand} · {product.sku}</span>
                  </button>
                )) : (
                  <p className="px-3 py-3 text-sm text-white/50">No encontramos coincidencias.</p>
                )}
                <button
                  type="button"
                  onClick={showAllResults}
                  className="mt-1 w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#c4b5fd] hover:bg-white/5"
                >
                  Ver todos los resultados
                </button>
              </div>
            )}
          </div>
        )}

        {menuOpen && (
          <nav
            id="mobile-navigation"
            className="border-t border-white/10 bg-[#171222] px-5 py-4 md:hidden"
            aria-label="Navegación móvil"
          >
            {navigation.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={closeMenu}
                className="block rounded-lg px-3 py-3 text-sm font-medium text-white/75 transition-colors hover:bg-white/5 hover:text-white"
              >
                {item.label}
              </Link>
            ))}
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg px-3 py-3 text-sm font-medium text-white/75 transition-colors hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6c945] [&::-webkit-details-marker]:hidden">
                Tienda
                <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
              </summary>
              <div className="ml-3 border-l border-white/10 pl-3">
                <Link
                  to="/tienda"
                  onClick={closeMenu}
                  className="block rounded-lg px-3 py-2.5 text-sm text-white/60 transition-colors hover:bg-white/5 hover:text-white"
                >
                  Ver productos
                </Link>
                <Link
                  to="/categorias"
                  onClick={closeMenu}
                  className="block rounded-lg px-3 py-2.5 text-sm text-white/60 transition-colors hover:bg-white/5 hover:text-white"
                >
                  Categorías
                </Link>
              </div>
            </details>
          </nav>
        )}
      </header>

      <Outlet />

      <footer id="contacto" className="scroll-mt-20 border-t border-white/10 bg-[#0b0910]">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-9 sm:px-8 md:flex-row md:items-center md:justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img src={nerdBot} alt="" className="h-10 w-10 object-contain" />
            <span className="brand-name text-lg font-bold tracking-tight">Nerdybles</span>
          </Link>
          <div className="flex flex-col gap-2">
            <p className="text-sm text-white/40">
              Un universo para quienes disfrutan coleccionar.
            </p>
            <div className="flex flex-col items-start gap-2">
              <Link
                to="/terminos-y-condiciones"
                className="w-fit text-xs text-white/45 transition-colors hover:text-[#c4b5fd] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f6c945]"
              >
                Términos y condiciones de compra
              </Link>
              <Link
                to="/politica-de-tratamiento-de-datos"
                className="w-fit text-xs text-white/45 transition-colors hover:text-[#c4b5fd] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f6c945]"
              >
                Tratamiento de datos personales
              </Link>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-white/70">Síguenos en redes</p>
            <div className="flex items-center gap-2 sm:gap-3" aria-label="Redes sociales de Nerdybles">
              {socialLinks.map(({ label, href }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={label}
                  title={label}
                  className="flex size-10 items-center justify-center rounded-lg bg-white/[0.04] transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6c945]"
                >
                  <SocialIcon name={label} className="size-5" />
                </a>
              ))}
            </div>
          </div>
        </div>
        <div className="border-t border-white/[0.06] px-5 py-5 text-center text-xs text-white/30">
          © {new Date().getFullYear()} Nerdybles. Todos los derechos reservados.
        </div>
      </footer>

      <a
        href="https://wa.me/573156679984"
        target="_blank"
        rel="noreferrer"
        aria-label="Contactar a Nerdybles por WhatsApp"
        title="Escríbenos por WhatsApp"
        className="fixed bottom-5 right-5 z-40 flex size-14 items-center justify-center rounded-full border border-white/15 bg-[#25D366] text-[#082b17] shadow-[0_8px_30px_rgba(37,211,102,0.3)] transition-transform hover:-translate-y-1 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f6c945] sm:bottom-7 sm:right-7"
      >
        <MessageCircle size={25} />
      </a>
    </div>
  );
}

export default SiteLayout;
