# Vitrina de mudanza V2

Misma interfaz de la V1, pero con backend real:

```
GitHub (solo código) → Cloudflare Pages ─┬─ Functions (API privada) ─── OpenAI (visión)
                                          ├─ D1  (productos, 1 fila por producto)
                                          └─ R2  (fotografías; el producto guarda solo sus claves)
```

| Ruta | Qué es |
|---|---|
| `/` | Vitrina pública (solo lectura, estilo venta de garage) |
| `/admin/` | Panel privado, protegido con clave + cookie de sesión firmada |
| `/api/products` | Público: productos disponibles/vendidos. No expone precio mínimo ni datos de la IA |
| `/api/admin/*` | Privado: productos, subida de fotos, análisis con IA, datos de la vitrina |
| `/img/<clave>` | Fotos servidas desde R2 |

La clave de OpenAI vive solo como *secret* de Cloudflare. No está en el HTML, ni en el JavaScript público, ni en GitHub.

## Puesta en marcha

Requisitos: cuenta de Cloudflare, Node 18+ y una API key de OpenAI.

```bash
npm install
npx wrangler login
npx wrangler r2 bucket create vitrina-fotos
npx wrangler d1 create vitrina
npm run db:remote
npx wrangler pages project create vitrina-mudanza --production-branch main
npx wrangler pages secret put OPENAI_API_KEY --project-name vitrina-mudanza
npx wrangler pages secret put ADMIN_PASSWORD --project-name vitrina-mudanza
npx wrangler pages secret put SESSION_SECRET --project-name vitrina-mudanza
npm run deploy
```

La vitrina queda en `https://vitrina-mudanza.pages.dev` y el panel en `/admin/`.

## Flujo

1. Seleccionas todas las fotos juntas; el navegador las reduce a 1280 px y las sube a R2.
2. La IA analiza tandas de hasta 20 fotos y luego hace un cruce global para detectar fotos del mismo producto entre tandas.
3. La IA devuelve nombre, descripción, cantidad, categoría y rango de precio.
4. Tú confirmas el precio antes de publicar. El servidor rechaza cualquier publicación sin `precio_confirmado = true`.
5. Las fotos se pueden quitar, volver a analizar o unir con otro producto.

## Precios por fecha

Si defines precio mínimo y fecha de viaje, el precio baja linealmente hasta el viaje. Se calcula en el servidor.

## Seguridad

- OpenAI solo se usa desde Functions.
- Sesión HttpOnly + Secure + SameSite=Strict firmada con HMAC.
- Todo `/api/admin/*` exige sesión.
- Las escrituras exigen `X-Requested-With: fetch`.
- Login limitado a 5 intentos fallidos por IP cada 15 minutos.
- Fotos abandonadas se limpian automáticamente después de 24 horas.

## Variables opcionales

- `OPENAI_MODEL`: modelo con visión y salida JSON estricta.
- `AI_IMAGE_DETAIL`: `low`, `high` o `auto`.
- `ANALYZE_WITH_BASE64=1`: envía imágenes en base64 en vez de URL pública.

## Pendientes deliberados

- Migración automática de productos del prototipo.
- Búsqueda de precios en marketplaces.
- Paginación para catálogos muy grandes.
