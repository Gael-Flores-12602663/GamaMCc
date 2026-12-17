import config from "./vercel-routes.js";

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function matchRoute(source, path) {
  if (source === "/(.*)") return {};
  const names = [];
  const pattern = source.split(/(:[a-z]+\*?)/).map(part => {
    if (!part.startsWith(":")) return escapeRegex(part);
    names.push(part);
    return part.endsWith("*") ? "(.*)" : "([^/]+)";
  }).join("");
  const match = new RegExp("^" + pattern + "$").exec(path);
  return match && Object.fromEntries(names.map((name, index) => [name, match[index + 1]]));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/$/, "") : "/";
    let response;
    for (const rule of config.rewrites) {
      const match = matchRoute(rule.source, path);
      if (!match) continue;
      let target = rule.destination;
      for (const [name, value] of Object.entries(match)) target = target.replace(name, () => value);
      const destination = new URL(target, url);
      destination.search = url.search;
      if (destination.origin === url.origin) {
        response = await env.ASSETS.fetch(new Request(destination, request));
      } else {
        const upstream = new Request(destination, request);
        upstream.headers.delete("host");
        upstream.headers.set("X-Forwarded-Host", url.host);
        upstream.headers.set("X-Forwarded-Proto", "https");
        response = await fetch(upstream, {redirect: "manual"});
        const location = response.headers.get("Location");
        if (location) {
          const redirected = new URL(location, destination);
          if (redirected.origin === destination.origin) {
            response = new Response(response.body, response);
            redirected.protocol = url.protocol;
            redirected.host = url.host;
            response.headers.set("Location", redirected.href);
          }
        }
      }
      break;
    }
    response ??= await env.ASSETS.fetch(request);
    const outgoing = new Response(response.body, response);
    for (const rule of config.headers) {
      if (matchRoute(rule.source, path)) {
        for (const {key, value} of rule.headers) outgoing.headers.set(key, value);
      }
    }
    return outgoing;
  }
};
