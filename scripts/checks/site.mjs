/*
  Checks a RUNNING copy of the site from the outside, the way a visitor or a
  search engine meets it: the pages answer, the search-engine files exist,
  private pages stay private, sharing tags are present and the security
  headers are sent. Nothing is changed on the site; it only reads.

  Use it on your own computer after a build:

    npm run build
    npm start -- -p 3200          (in a second terminal)
    npm run check:site

  or against the published site:

    npm run check:site -- https://autovera-murex.vercel.app

  It writes "ok" or "FAIL" for each check and exits with an error if any
  failed. It does not sign in, so it cannot see inside /account or /admin.
*/

const base = (process.argv[2] ?? "http://localhost:3200").replace(/\/$/, "");
let failures = 0;
let passes = 0;

function check(name, ok, detail = "") {
  if (ok) {
    passes += 1;
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? `  (${detail})` : ""}`);
  }
}
const section = (title) => console.log(`\n${title}`);

async function get(path) {
  const response = await fetch(base + path, { redirect: "manual" });
  const text = await response.text();
  return { response, text, status: response.status };
}

const tag = (html, pattern) => (html.match(pattern) || [])[1];
const meta = (html, key) => {
  const found = [...html.matchAll(/<meta\s+([^>]*?)\/?>/g)]
    .map((m) => m[1])
    .find((attrs) => new RegExp(`(?:name|property)="${key}"`).test(attrs));
  return found ? (found.match(/content="([^"]*)"/) || [])[1] : undefined;
};

console.log(`Checking ${base}`);

/* ---------- pages that must be public and well described ---------- */
section("Public pages");
const publicPages = [
  "/",
  "/inventory",
  "/inventory/porsche-911-gt3-rs",
  "/inventory/porsche-911-gt3-rs/explore",
  "/configurator",
  "/configurator/porsche-911-gt3-rs",
  "/showroom",
  "/test-drive",
  "/contact",
  "/about",
  "/privacy",
  "/terms",
];
for (const path of publicPages) {
  const { status, text } = await get(path);
  check(`${path} answers 200`, status === 200, `status ${status}`);
  if (status !== 200) continue;
  check(`${path} has a title`, !!tag(text, /<title>([^<]+)<\/title>/));
  check(`${path} has a description`, !!meta(text, "description"));
  check(
    `${path} has exactly one h1`,
    (text.match(/<h1\b/g) || []).length === 1,
    `${(text.match(/<h1\b/g) || []).length} found`,
  );
  check(`${path} declares its language`, /<html[^>]*lang="en"/.test(text));
  check(
    `${path} has a sharing title and picture`,
    !!meta(text, "og:title") && !!meta(text, "og:image"),
  );
  check(`${path} has Twitter/X card tags`, !!meta(text, "twitter:card"));
  check(
    `${path} has no "noindex"`,
    !/noindex/.test(meta(text, "robots") ?? ""),
  );
  const images = text.match(/<img\b[^>]*>/g) || [];
  check(
    `${path} gives every image an alt attribute`,
    images.every((image) => /\balt="/.test(image)),
  );
}

section("Canonical addresses");
for (const path of [
  "/",
  "/inventory",
  "/inventory/porsche-911-gt3-rs",
  "/contact",
]) {
  const { text } = await get(path);
  const canonical = tag(text, /<link rel="canonical" href="([^"]+)"/);
  check(
    `${path} names its own address`,
    !!canonical && new URL(canonical).pathname === path,
    canonical ?? "missing",
  );
}

/* ---------- pages that must stay out of search results ---------- */
section("Pages kept out of search results");
for (const path of [
  "/wishlist",
  "/compare",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
]) {
  const { status, text } = await get(path);
  // A signed-in browser is sent elsewhere; this check is signed out.
  check(`${path} answers 200`, status === 200, `status ${status}`);
  check(
    `${path} has "noindex"`,
    /noindex/.test(meta(text, "robots") ?? ""),
    meta(text, "robots") ?? "no robots tag",
  );
}

section("Private areas");
for (const path of ["/account", "/admin", "/admin/vehicles"]) {
  const { status, response } = await get(path);
  const to = response.headers.get("location") ?? "";
  check(
    `${path} sends a signed-out visitor to the sign-in page`,
    [301, 302, 303, 307, 308].includes(status) && to.includes("/login"),
    `status ${status} ${to}`,
  );
}
for (const path of [
  "/dev/models",
  "/dev/admin/overview",
  "/dev/account/overview",
]) {
  const { status } = await get(path);
  check(
    `${path} (development only) answers 404`,
    status === 404,
    `status ${status}`,
  );
}
{
  const { status, text } = await get("/this-page-does-not-exist");
  check("an unknown address answers 404", status === 404, `status ${status}`);
  check(
    "the not-found page has its own title",
    /Page not found/.test(tag(text, /<title>([^<]+)<\/title>/) ?? ""),
  );
}

/* ---------- search-engine files ---------- */
section("robots.txt and sitemap.xml");
{
  const robots = await get("/robots.txt");
  check(
    "robots.txt answers 200",
    robots.status === 200,
    `status ${robots.status}`,
  );
  check("robots.txt keeps /admin out", /Disallow:\s*\/admin/.test(robots.text));
  check(
    "robots.txt keeps /account out",
    /Disallow:\s*\/account/.test(robots.text),
  );
  check(
    "robots.txt names the sitemap",
    /Sitemap:\s*https?:\/\/\S+\/sitemap\.xml/.test(robots.text),
  );

  const sitemap = await get("/sitemap.xml");
  check(
    "sitemap.xml answers 200",
    sitemap.status === 200,
    `status ${sitemap.status}`,
  );
  const urls = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (m) => new URL(m[1]).pathname,
  );
  check("sitemap lists the home page", urls.includes("/"));
  check(
    "sitemap lists every car page",
    urls.filter((u) => /^\/inventory\/[^/]+$/.test(u)).length >= 44,
    `${urls.filter((u) => /^\/inventory\/[^/]+$/.test(u)).length} car pages`,
  );
  const hidden = urls.filter((u) =>
    /^\/(admin|account|dev|auth|login|signup|forgot-password|reset-password|wishlist|compare)(\/|$)/.test(
      u,
    ),
  );
  check(
    "sitemap lists no private or utility page",
    hidden.length === 0,
    hidden.join(", "),
  );
  check("sitemap has no duplicate address", new Set(urls).size === urls.length);
  check(
    "sitemap lists About, Privacy and Terms",
    ["/about", "/privacy", "/terms"].every((u) => urls.includes(u)),
  );
}

section("About, Privacy and Terms are written, not placeholders");
for (const path of ["/about", "/privacy", "/terms"]) {
  const { status, text } = await get(path);
  const words = text
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  check(
    `${path} has real content (not the "coming soon" page)`,
    status === 200 && !text.includes("In the atelier") && words > 400,
    `${words} words`,
  );
}

/* ---------- structured data ---------- */
section("Structured data");
for (const path of ["/", "/inventory", "/inventory/porsche-911-gt3-rs"]) {
  const { text } = await get(path);
  const blocks = [
    ...text.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
    ),
  ].map((m) => m[1]);
  let parsed = null;
  try {
    parsed = blocks.map((block) => JSON.parse(block));
  } catch {
    parsed = null;
  }
  check(`${path} has valid structured data`, !!parsed && parsed.length > 0);
  if (path.startsWith("/inventory/") && parsed) {
    check(
      "a car page claims no price or offer (its prices are demonstrations)",
      !JSON.stringify(parsed).includes('"offers"'),
    );
  }
}

/* ---------- headers ---------- */
section("Security headers");
{
  const { response } = await get("/");
  const header = (name) => response.headers.get(name);
  check(
    "X-Content-Type-Options: nosniff",
    header("x-content-type-options") === "nosniff",
  );
  check(
    "X-Frame-Options is set",
    /^(DENY|SAMEORIGIN)$/i.test(header("x-frame-options") ?? ""),
  );
  check("Referrer-Policy is set", !!header("referrer-policy"));
  check("Permissions-Policy is set", !!header("permissions-policy"));
  check("X-Powered-By is not sent", header("x-powered-by") === null);
  if (base.startsWith("https://")) {
    check(
      "Strict-Transport-Security is set",
      !!header("strict-transport-security"),
    );
  }
}

console.log(
  `\n${passes} passed, ${failures} failed.${
    failures ? "" : " Every check passed."
  }`,
);
process.exit(failures ? 1 : 0);
