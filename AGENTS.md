<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project architecture
- Use TanStack Start file-based routing for the web app; keep the initial editorial homepage in the index route.
- Keep the brand palette, typography, responsive layouts, and motion in src/styles.css to maintain a consistent reusable design system.
- Reference generated photography through CDN asset pointer JSON files in src/assets; do not commit binary imagery.
- The hero 3D scene is built on three.js (React Three Fiber) with the `3d-game` skill; read that skill before changing the scene, its rendering or its performance. Why: flicker, freezes and lag in a three.js scene have causes the obvious fix misses.
- Load the 3D scene client-only (ClientOnly + React.lazy) and keep content routes server-rendered. Why: Canvas cannot render on the server and pages must stay crawlable.
- Pages are wrapped in RoastPage with RoastSection children (src/components/roast.tsx); section colours come from the --roast-* tokens, never per-section backgrounds. Why: the scroll colour blend only works when the page owns the background.
- App emails use Lovable managed sending via the server-only email template helper; keep secrets out of client code and authenticate /lovable/email routes in their handlers. Why: managed delivery needs no local queue and preview access must remain private.
- Store contact submissions in Lovable Cloud through validated server functions with no visitor table access; send emails only after saving. Why: a delivery failure must not lose the message.

- Commerce stock accounting stays in service-role-only transactional PostgreSQL functions; test the shipped migrations with isolated PostgreSQL in src/test/commerce-stock.test.ts. Why: retries and concurrent orders must not double-apply stock or expose private order data.
