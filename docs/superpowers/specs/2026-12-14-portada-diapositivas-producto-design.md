# Portada: diapositivas de producto

Fecha: 2026-12-14

## Objetivo

El cliente quiere mostrar productos nuevos en el carrusel principal de la portada,
junto a las diapositivas de eslogan que ya existen. Una diapositiva de producto se
vincula a un producto del catálogo y toma de él la foto, el nombre y el precio, de
modo que no hay que reescribir ni mantener esos datos a mano.

## Decisiones tomadas

- **Diapositiva vinculada a un producto**, no un texto libre: si el producto cambia
  de precio o de foto, la diapositiva lo refleja sola; si deja de estar visible en la
  tienda, la diapositiva no se muestra.
- **Una sola lista con orden libre**: productos y esloganes se mezclan en el orden que
  elija el administrador (campo `sortOrder` actual).
- **Máximo 3 diapositivas de producto visibles** (activas) a la vez. Puede haber más
  guardadas pero ocultas.
- El total de diapositivas sigue limitado por `HOME_SLIDES_MAX` (10).

## Enfoque

Se agrega una columna opcional `product_id` a `home_slides`. Una diapositiva con
producto es «de producto»; sin producto, «de eslogan». Se descartaron una tabla
aparte (complica el orden mezclado y duplica rutas y formularios) y guardar solo el
enlace `/producto/<slug>` (frágil y sin validación).

## Datos

Migración nueva:

- `product_id uuid NULL` con clave foránea a `products(id)` `ON DELETE RESTRICT` e
  índice. Los productos no se eliminan desde la API (se desactivan), así que
  `RESTRICT` solo protege contra un borrado manual en la base.
- `title`, `highlight`, `body`, `primary_label` y `primary_href` pasan a admitir
  `NULL`.
- Restricción `CHECK`: si `product_id IS NULL`, esas cinco columnas deben tener
  valor. Las diapositivas de eslogan quedan exactamente como hoy.
- `eyebrow` sigue siendo obligatorio; en las de producto el formulario propone
  «Nuevo».

Significado de cada campo en una diapositiva de producto:

| Campo                    | Vacío (`NULL`)                                                | Con valor                    |
| ------------------------ | ------------------------------------------------------------- | ---------------------------- |
| `title`                  | Nombre del producto                                           | Reemplaza al nombre          |
| `body`                   | Resumen del producto (`summary`); sin resumen, no hay párrafo | Reemplaza al resumen         |
| `highlight`              | No se usa: la tarjeta blanca inclinada muestra el precio      | Se ignora                    |
| `primaryLabel`           | «Ver producto»                                                | Reemplaza al texto del botón |
| `primaryHref`            | Se ignora: el botón siempre lleva a la ficha del producto     | Se ignora                    |
| Foto propia (`imageUrl`) | Foto principal del producto                                   | Reemplaza a la del producto  |

`tint`, `bubble`, el botón secundario y `illustration` funcionan igual que en las de
eslogan (la ilustración solo se usa si no hay foto propia ni foto del producto).

## API

`apps/api/src/services/home/` y `apps/api/src/routes/home.ts`.

- **Esquemas (`schemas.ts`)**: `createSlideBody` y `updateSlideBody` aceptan
  `productId: uuid | null`. Con `productId`, `title`, `highlight`, `body`,
  `primaryLabel` y `primaryHref` son opcionales; sin él, siguen siendo obligatorios
  (mismos mensajes de hoy). En un `PATCH` la regla se evalúa sobre el estado final
  de la fila (valores guardados + cambios).
- **Validación del producto**: `productId` debe existir (422 «Ese producto no
  existe.» en `productId`). Se puede vincular un producto en borrador: la
  diapositiva queda guardada, pero no se ve hasta que el producto se publique.
- **Límite de 3**: al crear, editar o activar una diapositiva con producto, dentro
  de la transacción y con la fila bloqueada (mismo patrón que `lockSlide`), se
  cuentan las diapositivas activas con `product_id` distintas de la actual. Si ya
  hay 3, 422 con «La portada admite hasta 3 diapositivas de producto visibles.
  Oculta una antes de mostrar otra.» Para que dos peticiones simultáneas no pasen
  el límite, la transacción toma un bloqueo consultivo
  (`pg_advisory_xact_lock`) propio de la portada antes de contar.
- **`SlideDto`** suma `product`: `null` en las de eslogan; en las de producto,
  `{ id, slug, name, summary, price, priceVaries, compareAtPrice, onSale, image,
visible }`, armado con el mismo `toSummary` del catálogo (se exporta desde
  `services/catalog.ts`). `visible` usa
  `visibleProduct()`.
- **`GET /home-content`** (público): las diapositivas de producto cuyo producto no
  está visible se omiten. Las que quedan llevan `product` sin el campo `visible`.
- **`GET /admin/home-slides`** devuelve todas, con `product.visible` para que el
  panel avise.
- **Auditoría**: el `writeAudit` que ya registra crear y editar diapositiva
  incluye el nombre del producto vinculado.
- **OpenAPI** (`openapi.yaml`): `productId` en los cuerpos, `product` en las
  respuestas y el nuevo 422.

## Panel (sección Portada)

`apps/web/src/features/home/ui/admin/`.

- Encima de la lista, dos botones: «+ Diapositiva de eslogan» (el formulario de
  hoy) y «+ Diapositiva de producto».
- El contador pasa de «5 de 5 diapositivas visibles» a algo como «5 de 10
  diapositivas visibles · 2 de 3 de producto».
- Cada tarjeta lleva una etiqueta «Producto» o «Eslogan» junto a «Visible».
- **Formulario de producto**:
  - Buscador de productos en el alta, con la lista de productos del panel y su
    filtro `q` (`GET /admin/products?q=`, hasta 8 resultados). Todo va en la URL
    (`?buscar=` y `?producto=`), así que funciona sin JavaScript. Cada resultado
    muestra nombre, categoría, precio y si no está publicado; al elegir uno aparece
    el formulario de la diapositiva.
  - Campos: etiqueta superior (propone «Nuevo»), título, texto y texto del botón.
    Los tres últimos están vacíos, con el dato del producto como texto de ayuda
    (`placeholder`) y la nota «Vacío = se usa el del producto».
  - Color de fondo, globo, botón secundario y orden como en las de eslogan.
  - La foto propia es opcional; el cuadro de ayuda dice «Sin foto: se usa la foto
    del producto».
- Si el producto no está visible: aviso amarillo «Oculta en la tienda: el producto
  no está publicado o está desactivado».
- Al intentar mostrar una 4.ª de producto, el error de la API aparece en la
  tarjeta, como los demás errores del formulario.

## Tienda (carrusel)

`apps/web/src/features/home/domain/home-slide.ts`,
`apps/web/src/features/home/ui/sections/hero.tsx`.

- `HomeSlide` suma `product` y `heroSlideFrom` resuelve los valores efectivos
  según la tabla de la sección Datos.
- En la tarjeta blanca inclinada va el precio: «Desde $129.990» si
  `priceVaries`, «$129.990» si no, y el precio anterior tachado si está en oferta.
  Con precio sin definir (`null`) va «Consultar precio».
- El botón principal lleva a la ficha del producto con la ruta que ya usa el
  catálogo.
- Foto: la propia de la diapositiva o, si no tiene, la principal del producto, con
  el mismo `next/image` de hoy.
- Si la API de la portada no responde, se siguen usando las diapositivas por
  defecto, sin cambios.

## Pruebas

- **API, base real (`home.db.test.ts`)**:
  - crear una diapositiva de producto con textos vacíos y leerla en
    `/home-content` con los datos del producto;
  - la 4.ª de producto activa se rechaza (422); oculta se acepta; activarla con 3
    visibles se rechaza;
  - un producto desactivado o en borrador oculta su diapositiva en
    `/home-content`, pero aparece en `/admin/home-slides` con `visible: false`;
  - una diapositiva de eslogan sin título sigue dando 422;
  - un `productId` inexistente da 422.
- **API, contrato**: `openapi.test.ts` cubre los campos nuevos.
- **Web**:
  - `heroSlideFrom` con producto (textos propios y vacíos, foto propia y del
    producto, precio «Desde», oferta y precio sin definir);
  - la capa de la API del panel y de `/home-content` con `product`;
  - acciones del panel con `productId`.

## Fuera de alcance

- Marcar productos como «nuevos» en el catálogo o una sección aparte de novedades.
- Diapositivas con varios productos a la vez.
- Cambiar el límite de 3 desde el panel.
- Cambiar el producto de una diapositiva ya creada (para otro producto se crea otra).
