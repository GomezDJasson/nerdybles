# Plan de migración de Nerdybles a Next.js

## Objetivo

Migrar la tienda actual de React + Vite a Next.js App Router, utilizando Supabase/PostgreSQL como fuente central de catálogo e inventario, sin interrumpir la tienda publicada.

## Reglas de la migración

- La rama `main` y el despliegue actual se mantienen intactos.
- Todo el trabajo de migración se realiza en `nextjs-migration`.
- Se conservan las rutas públicas actuales, especialmente `/producto/[id]`, para proteger enlaces e indexación.
- Se migran y validan las funcionalidades existentes antes de incorporar nuevas.
- Google Sheets se conserva como fuente temporal de lectura/importación hasta conciliar los datos.
- Las credenciales privadas nunca se exponen al navegador ni se guardan en el repositorio.
- Las migraciones SQL ya aplicadas en Supabase no se vuelven a ejecutar ni se reescriben para representar cambios posteriores. Cada cambio de esquema se agrega en un archivo de migración nuevo.

## Funcionalidades que deben conservarse

- Inicio, destacados, novedades y categorías.
- Catálogo con búsqueda, filtros y disponibilidad.
- Detalle de producto y galería de imágenes.
- Carrito persistido en el navegador.
- Validación de stock y disponibilidad.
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
- Validación de datos en servidor y políticas RLS en las tablas accesibles desde el cliente.
- Las operaciones sensibles de inventario y reservas se ejecutan mediante funciones SQL transaccionales o endpoints de servidor autenticados; nunca se confía en cálculos de disponibilidad enviados por el navegador.
- Mercado Libre queda fuera del alcance inicial, pero el modelo debe permitir incorporar ese canal posteriormente.

## Esquema inicial existente en Supabase

La migración `supabase/migrations/20261230150000_initial_schema.sql` de la rama `nextjs-migration` corresponde al esquema inicial que se inspeccionó en el proyecto Supabase.

Tablas existentes:

- `profiles`: perfiles y rol administrativo.
- `categories`: categorías y visibilidad en web/filtros.
- `products`: catálogo, precio y stock físico.
- `product_images`: imágenes de productos.
- `sales`: ventas administrativas.
- `sale_items`: detalle de ventas.
- `inventory_movements`: historial de entradas, salidas, ajustes y devoluciones.

Protecciones observadas en Supabase:

- RLS habilitado en las siete tablas.
- Políticas de lectura pública limitadas al catálogo visible/publicado.
- Lectura de ventas y movimientos restringida al administrador.
- Funciones administrativas con `SECURITY DEFINER` y `search_path` vacío.
- Trigger `apply_inventory_movement` que bloquea la fila del producto con `FOR UPDATE`, calcula el nuevo stock y rechaza existencias negativas.
- Restricción `products_stock_check` que impide stock negativo.

La comprobación de las definiciones SQL en Supabase mostró que `is_admin`, `confirm_sale`, `register_inventory_movement`, `cancel_sale` y `apply_inventory_movement` coinciden con la migración inicial del repositorio.

**Importante:** esta migración inicial es histórica y no debe editarse ni ejecutarse de nuevo sobre la base existente. Los cambios futuros deben agregarse como nuevas migraciones.

## Modelo actual de inventario

- `products.stock` representa las unidades físicas en inventario.
- `inventory_movements` es el registro auditable de cambios en las existencias.
- El trigger `apply_inventory_movement` es el mecanismo que aplica cada movimiento al stock.
- No existe una tabla independiente de inventario ni debe duplicarse el stock en otra tabla.
- El stock disponible para vender se calculará descontando las unidades comprometidas en reservas activas; las reservas no descuentan el stock físico al crearse.

La función actual `confirm_sale` descuenta stock mediante movimientos, pero todavía no contempla reservas activas. Antes de habilitar reservas en producción, una nueva migración deberá actualizar el flujo de confirmación para impedir que una venta consuma unidades reservadas a otro cliente.

## Reservas de 24 horas (migración preparada, pendiente de ejecutar)

### Comportamiento funcional

- La reserva se crea automáticamente al completar la solicitud del cliente en el servidor.
- Cada reserva tiene una vigencia de 24 horas.
- Una reserva puede contener varios productos y cantidades, siempre dentro de la disponibilidad.
- La reserva se registra en PostgreSQL antes de abrir WhatsApp. El envío del mensaje no determina si la reserva existe.
- Al vencer, cancelar o convertir una reserva en venta, sus cantidades dejan de contarse como reservadas.
- La confirmación de la venta sigue siendo una acción administrativa; crear una reserva no equivale a confirmar una venta.

### Tablas propuestas

#### reservations

- `id`: identificador UUID.
- `reservation_code`: código público no secuencial para identificar la reserva.
- `customer_name` y `whatsapp`: datos necesarios para gestionar la solicitud.
- `status`: `active`, `converted`, `cancelled` o `expired`.
- `expires_at`: vencimiento calculado en el servidor (creación + 24 horas).
- `created_at`, `updated_at` y campos de auditoría necesarios.

#### reservation_items

- `id`: identificador UUID.
- `reservation_id`: relación con la reserva.
- `product_id`: relación con `products`.
- `quantity`: cantidad positiva solicitada.
- `unit_price`: precio registrado al momento de reservar.

Las tablas nuevas deberán tener claves foráneas, restricciones de cantidades, índices para consultas de reservas activas y políticas RLS restrictivas. Los clientes no podrán modificar directamente reservas ni cantidades mediante el cliente Supabase.

### Disponibilidad y concurrencia

- Disponibilidad = `products.stock` menos las cantidades de reservas activas no vencidas.
- Una reserva se considera activa para el cálculo si su estado es `active` y `expires_at > now()`.
- La creación de la reserva debe ejecutarse en una transacción PostgreSQL.
- La transacción bloqueará las filas de los productos involucrados en un orden estable, comprobará la disponibilidad y registrará todos los artículos; si uno no tiene disponibilidad suficiente, se revierte la reserva completa.
- La confirmación de una venta también debe respetar las reservas activas. Para convertir una reserva en venta, la conversión, el registro de la venta, los movimientos de inventario y el cambio de estado deben ser atómicos.
- Las ventas que no provengan de una reserva solo podrán consumir el stock que no esté comprometido en reservas activas.
- El vencimiento se aplica al cálculo de disponibilidad usando `expires_at`; un proceso programado podrá marcar posteriormente como `expired` las reservas vencidas. La liberación lógica no debe depender de que el proceso programado se ejecute puntualmente.

## Migración SQL de reservas preparada

Se creó `supabase/migrations/20270101120000_reservations.sql` en la rama `nextjs-migration`. **El archivo está versionado en GitHub, pero todavía no se ha ejecutado en Supabase.**

Incluye:

- Tablas `reservations` y `reservation_items`, con restricciones, relaciones e índices.
- RLS y lectura administrativa; los clientes no pueden consultar directamente datos personales de reservas.
- RPC pública `create_reservation`, que valida los datos, bloquea los productos en orden estable y crea la reserva completa o revierte la operación.
- Vigencia de 24 horas calculada por PostgreSQL al completar la creación.
- Actualización de `confirm_sale` para que las ventas manuales solo consuman stock no comprometido.
- RPC administrativa `confirm_reservation` para convertir una reserva en venta dentro de una transacción.
- Actualización de `register_inventory_movement` para impedir ajustes de salida que consuman unidades reservadas.
- Trigger `guard_reserved_stock` para impedir que una actualización directa de `products.stock` deje el stock por debajo de las reservas activas.
- RPC administrativa `cancel_reservation`.
- Función `expire_reservations`, ejecutable por `service_role`, para marcar como vencidas las reservas cuya fecha ya pasó.

La disponibilidad deja de contar una reserva en cuanto `expires_at <= clock_timestamp()`, aunque la tarea de limpieza todavía no se haya ejecutado. La función `expire_reservations` debe programarse después de aplicar la migración, mediante un mecanismo de tareas programadas compatible con el proyecto Supabase.

**Antes de producción:** la creación pública de reservas necesita protección contra abuso (por ejemplo, limitación de solicitudes y verificación anti-bot en el endpoint de Next.js). La RPC valida datos y disponibilidad, pero no sustituye esa capa de protección.

La migración debe probarse primero en un proyecto Supabase de prueba o entorno aislado. No ejecutarla todavía en la base conectada a la tienda.

## Decisiones pendientes de validar antes de implementar reservas

- Campos definitivos de identificación del cliente y tratamiento de datos personales.
- Longitud, formato y mecanismo de generación de `reservation_code`.
- Reglas administrativas para cancelar o convertir reservas.
- Estrategia de ejecución del proceso de limpieza de reservas vencidas compatible con el plan de Supabase.
- Pruebas de concurrencia, expiración, cancelación y conversión a venta.
- Revisión de permisos de ejecución y RLS para las nuevas funciones SQL.

## Fases

1. Preparación del entorno Next.js y configuración segura de Supabase.
2. Migración de layout, estilos, componentes y rutas.
3. Migración del catálogo y generación de metadata en servidor.
4. Verificación del esquema inicial existente y conciliación de los datos reales.
5. Importación controlada del catálogo y conciliación contra Google Sheets.
6. Migración de carrito, checkout y servicios.
7. Diseño e implementación de reservas mediante una migración SQL nueva, con pruebas de concurrencia y seguridad.
8. Pruebas funcionales, SEO, accesibilidad, rendimiento y responsive.
9. Despliegue de preview y validación antes de cualquier cambio de producción.

## Criterios para considerar lista la migración

- La tienda actual sigue funcionando mientras se desarrolla la nueva.
- Las rutas y referencias de producto conservan compatibilidad.
- Los datos importados coinciden con la fuente aprobada.
- No hay secretos en el código cliente ni en Git.
- Build, lint y pruebas principales pasan.
- El carrito y checkout funcionan en desktop y móvil.
- Las reservas y ventas no permiten sobreventa ni consumen unidades comprometidas.
- Las expiraciones liberan disponibilidad incluso si la tarea de limpieza se retrasa.
- Metadata, canonical, sitemap, robots y datos estructurados son correctos.
- No se cambia el dominio de producción hasta una aprobación explícita.
