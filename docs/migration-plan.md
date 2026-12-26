# Plan de migración de Nerdybles a Next.js

## Objetivo

Migrar la tienda actual de React + Vite a Next.js App Router, incorporando Supabase/PostgreSQL como fuente central de datos desde el inicio, sin interrumpir la tienda publicada.

## Reglas de la migración

- La rama `main` y el despliegue actual se mantienen intactos.
- Todo el trabajo inicial se realiza en `nextjs-migration`.
- Se conservan las rutas públicas actuales, especialmente `/producto/[id]`, para proteger enlaces e indexación.
- Se migran las funcionalidades existentes antes de incorporar nuevas.
- No se elimina Google Sheets durante la primera etapa: se utiliza como fuente de lectura/importación temporal hasta validar la migración de datos.
- Las credenciales privadas nunca se exponen al navegador ni se guardan en el repositorio.

## Funcionalidades que deben conservarse

- Inicio, destacados, novedades y categorías.
- Catálogo con búsqueda, filtros y disponibilidad.
- Detalle de producto y galería de imágenes.
- Carrito persistido en el navegador.
- Validación de stock.
- Checkout como solicitud de pedido por WhatsApp.
- Contacto, política de tratamiento de datos y términos y condiciones.
- Feed de Instagram.
- Sitemap y robots.txt.

## Arquitectura objetivo

- Next.js App Router y TypeScript.
- Supabase PostgreSQL como fuente central de productos e inventario.
- Supabase Storage para imágenes solo si el análisis de las imágenes actuales justifica migrarlas; inicialmente se pueden conservar sus URLs.
- Capa de servicios/repositorios para desacoplar las páginas de la base de datos.
- Route Handlers para endpoints propios y futuras integraciones.
- Validación de datos en servidor y políticas RLS en las tablas que puedan ser accesibles desde el cliente.
- Mercado Libre queda fuera del alcance inicial, pero el modelo de datos debe permitir incorporar ese canal posteriormente.

## Modelo de datos inicial propuesto

### products
- id: identificador interno.
- sku: referencia comercial única.
- name, brand, line, category, number, variant, collection.
- price: precio vigente en COP.
- technical_description, commercial_description.
- main_image_url y otras imágenes.
- status: active, draft o archived.
- created_at, updated_at.

### inventory
- product_id: relación con products.
- quantity_on_hand: unidades físicas disponibles.
- quantity_reserved: unidades reservadas, cuando exista un flujo real de reservas.
- updated_at.

La disponibilidad se calculará desde las cantidades y el estado del producto; no se mantendrá como un dato independiente que pueda contradecir al inventario.

### inventory_movements
- id.
- product_id.
- movement_type: opening, purchase, sale, adjustment o return.
- quantity_delta: cambio positivo o negativo.
- source: manual, nerdybles, mercado_libre u otro canal.
- reference: identificador externo opcional.
- notes y created_at.

Los movimientos serán el historial auditable de cambios de existencias.

### product_channels
- id.
- product_id.
- channel: nerdybles o mercado_libre.
- external_id: identificador de publicación en el canal.
- status y metadata necesaria para sincronización.
- created_at, updated_at.

### orders (fase posterior)
Se incorporará cuando Nerdybles empiece a registrar solicitudes/pedidos en servidor. El checkout actual seguirá preparando el mensaje de WhatsApp durante la migración inicial.

## Decisiones pendientes de validar con los datos reales

- Si `id` y `sku` son siempre únicos y estables.
- Si existen productos con variantes que deban tener stock independiente.
- Cómo se representan actualmente productos agotados, ocultos y destacados.
- Qué categorías deben mostrarse en la tienda y cuáles solo en filtros.
- Calidad y consistencia de precios, cantidades e imágenes del catálogo.
- Qué datos históricos de compras y ventas se desean conservar.

## Fases

1. Preparación del entorno Next.js y configuración segura de Supabase.
2. Migración de layout, estilos, componentes y rutas.
3. Migración del catálogo y generación de metadata en servidor.
4. Diseño y creación de tablas, restricciones, índices y políticas de seguridad.
5. Importación controlada del catálogo y conciliación contra Google Sheets.
6. Migración de carrito, checkout y servicios.
7. Pruebas funcionales, SEO, accesibilidad, rendimiento y responsive.
8. Despliegue de preview y validación antes de cualquier cambio de producción.

## Criterios para considerar lista la migración

- La tienda actual sigue funcionando mientras se desarrolla la nueva.
- Las rutas y referencias de producto conservan compatibilidad.
- Los datos importados coinciden con la fuente aprobada.
- No hay secretos en el código cliente ni en Git.
- Build, lint y pruebas principales pasan.
- El carrito y checkout funcionan en desktop y móvil.
- Metadata, canonical, sitemap, robots y datos estructurados son correctos.
- No se cambia el dominio de producción hasta una aprobación explícita.
