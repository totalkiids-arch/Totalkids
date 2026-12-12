# Panel: menú por tareas, grupos plegables y buscador «Ir a…»

Fecha: 2026-12-12 · Estado: aprobado en conversación, pendiente de revisión del documento.

## Problema

Una sola persona opera todo el panel (pedidos, productos, solicitudes y contenido de la tienda) y lo que más le cuesta es **encontrar las cosas**. El menú lateral tiene 20 secciones en grupos que no siguen el trabajo diario: «Tienda» junta 10 secciones muy distintas y «Apariencia» está en «Administración».

## Objetivo

Que llegar a cualquier sección o acción frecuente tome un vistazo o unas pocas teclas, **sin quitar ninguna función**: mismas rutas, mismos permisos por rol y mismas pantallas.

## Fuera de alcance

- Contadores de pendientes en los títulos de grupo.
- Accesos rápidos en el Resumen.
- Fusionar secciones en páginas con pestañas (opción B, descartada).
- Buscar productos o pedidos dentro del buscador (se delega a los buscadores que ya tienen esas páginas).

## 1. Grupos del menú

Las 20 secciones se mantienen con su ruta, `section` y permisos. Cambian el grupo y el orden:

| Grupo | Secciones (en orden) |
|---|---|
| Ventas | Resumen · Pedidos · Pagos y conciliación · Solicitudes |
| Catálogo | Productos · Categorías · Inventario · Catálogo externo |
| Tienda online | Banners · Trabajos realizados · Cupones · Apariencia de la tienda |
| Configuración | Despacho y retiro · Compras en línea · Usuarios y roles |
| Informes | Reportes · Monitoreo · Correos · Suscriptores · Historial de actividad |

Cambios en `apps/web/src/shared/config/routes.ts`:

- `ADMIN_NAV_GROUPS = ["Ventas", "Catálogo", "Tienda online", "Configuración", "Informes"]`.
- `adminNav` reordenado y con el grupo nuevo de cada ítem.
- `AdminNavItem` suma `keywords: readonly string[]`: sinónimos para el buscador (p. ej. Inventario: «stock», «existencias», «bodega»; Despacho y retiro: «envío», «retiro», «comunas», «tarifas»; Solicitudes: «cotización», «garantía», «servicios»).

El layout del panel (`app/admin/(panel)/layout.tsx`) sigue filtrando por rol con `canAccessSection` y agrupando en ese orden; la pantalla de usuarios (`users-screen.tsx`), que lista las secciones por rol, no cambia de lógica.

## 2. Grupos plegables

En `apps/web/src/shared/ui/layout/admin-frame.tsx`:

- El título de cada grupo es un `<button aria-expanded aria-controls>` con una flecha; al pulsarlo muestra u oculta su lista.
- Estado inicial: todos abiertos. Los grupos cerrados se guardan en `localStorage` (clave `tk-panel-grupos-cerrados`, lista de nombres de grupo); nada va al servidor. Si `localStorage` no está disponible, todos quedan abiertos.
- El grupo que contiene la página actual se muestra abierto aunque esté guardado como cerrado.
- Funciona igual en el menú móvil. Respeta `prefers-reduced-motion` (sin animación de altura).
- Para evitar un parpadeo entre el render del servidor y el del navegador, el estado guardado se lee con `useSyncExternalStore` (en el servidor, todos abiertos).

## 3. Buscador «Ir a…»

Nuevo componente cliente `AdminQuickSearch` en `apps/web/src/shared/ui/layout/`, ubicado bajo el logo del menú lateral.

**Entrada:** campo con etiqueta «Ir a…» y la pista «Ctrl+K». `Ctrl+K` / `Cmd+K` enfoca el campo desde cualquier página del panel (y abre el menú en móvil).

**Resultados**, en este orden:

1. **Secciones** del menú visibles para el rol, que coinciden por nombre o sinónimo.
2. **Acciones directas**, definidas en `routes.ts` como `adminQuickActions` (`label`, `href`, `section`, `keywords`), filtradas por el mismo permiso que su sección:
   - Nuevo producto → `/admin/productos/nuevo`
   - Nueva categoría → `/admin/categorias#editor`
   - Nuevo cupón → `/admin/cupones#editor`
   - Nuevo banner → `/admin/banners#editor`
   - Nuevo trabajo realizado → `/admin/trabajos/nuevo`
   - Nuevo usuario → `/admin/usuarios#editor`
   - Nueva zona de despacho → `/admin/despacho#editor`
   - Pausar o reanudar compras → `/admin/compras`
   - Ajustar stock → `/admin/inventario`
   - Exportar ventas → `/admin/reportes`
3. **Buscar en los datos**, siempre al final cuando hay texto y el rol tiene la sección: «Buscar «texto» en pedidos» → `/admin/pedidos?q=texto` y «… en productos» → `/admin/productos?q=texto` (con el parámetro que ya usa cada listado).

**Coincidencia** (función pura `matchAdminTargets(query, targets)` en `routes.ts` o un módulo vecino): sin distinguir mayúsculas ni tildes; cada palabra escrita debe aparecer al inicio de alguna palabra del nombre o de los sinónimos. Las coincidencias en el nombre van antes que las de sinónimos. Con el campo vacío no se muestra la lista.

**Teclado y accesibilidad:** patrón combobox con lista (`role="combobox"`, `aria-expanded`, `aria-activedescendant`, `role="listbox"`/`option`). Flechas para moverse, Enter navega, Escape cierra y limpia. Una región `aria-live` anuncia «N resultados». Clic o toque navega.

**Navegación:** con `router.push` de Next; tras navegar, el campo se limpia y el menú móvil se cierra (ya lo hace `AdminFrame` al cambiar de ruta).

## 4. Documentación

`docs/MANUAL_PANEL.md` suma una sección corta «Moverse por el panel»: los cinco grupos, cómo plegarlos y el buscador «Ir a…» con Ctrl+K y sus ejemplos.

## 5. Pruebas

- `routes.test.ts`: los 5 grupos en orden; las 20 secciones siguen presentes con las mismas rutas y `section`; cada sección tiene al menos un sinónimo; cada acción rápida apunta a una sección existente. Se actualizan las pruebas que hoy fijan el grupo «Tienda» o la posición relativa de Trabajos y Compras.
- `matchAdminTargets`: sinónimos («stock» → Inventario), tildes y mayúsculas («categoria» → Categorías), orden nombre-antes-que-sinónimo, sin resultados de secciones no permitidas.
- Grupos plegables: función pura que decide qué grupos se ven abiertos (guardados cerrados menos el de la página actual), probada sin DOM.
- Verificación manual en el navegador: escritorio y móvil, teclado (Tab, Ctrl+K, flechas, Enter, Escape) y con un rol Operador.
