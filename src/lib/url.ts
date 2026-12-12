/**
 * Prefix a site-relative path with Astro's base so it works both under the
 * GitHub Pages sub-path (/<repo>/) and at the root of a custom domain.
 *
 *   url('projects/kindred') -> '/<repo>/projects/kindred' on GitHub Pages
 *                           -> '/projects/kindred'        locally / custom domain
 *
 * Use this for every link, asset, model and texture URL. Never hardcode a leading '/'.
 */
export function url(path = ''): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const clean = path.replace(/^\//, '');
  return clean ? `${base}/${clean}` : `${base}/`;
}

/** Strip the base from a pathname, giving the site-relative route ('' for home). */
export function routeOf(pathname: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const rel = pathname.startsWith(base) ? pathname.slice(base.length) : pathname;
  return rel.replace(/^\/|\/$/g, '');
}
