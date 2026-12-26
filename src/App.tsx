import { useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import SiteLayout from "./components/SiteLayout";
import { CartProvider } from "./context/CartContext";
import { CatalogProvider } from "./context/CatalogContext";
import Cart from "./legacy-pages/Cart";
import Checkout from "./legacy-pages/Checkout";
import Contact from "./legacy-pages/Contact";
import Categories from "./legacy-pages/Categories";
import Home from "./legacy-pages/Home";
import ProductDetail from "./legacy-pages/ProductDetail";
import PrivacyPolicy from "./legacy-pages/PrivacyPolicy";
import TermsAndConditions from "./legacy-pages/TermsAndConditions";
import Shop from "./legacy-pages/Shop";
import SeoManager from "./components/SeoManager";
import NotFound from "./legacy-pages/NotFound";

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <CatalogProvider>
        <SeoManager />
        <CartProvider>
          <Routes>
            <Route element={<SiteLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/tienda" element={<Shop />} />
              <Route path="/categorias" element={<Categories />} />
              <Route path="/contacto" element={<Contact />} />
              <Route path="/politica-de-tratamiento-de-datos" element={<PrivacyPolicy />} />
              <Route path="/terminos-y-condiciones" element={<TermsAndConditions />} />
              <Route path="/producto/:id" element={<ProductDetail />} />
              <Route path="/carrito" element={<Cart />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </CartProvider>
      </CatalogProvider>
    </BrowserRouter>
  );
}

export default App;
