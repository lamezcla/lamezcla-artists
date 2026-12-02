import { summarizeCoverage } from "./coverage.mjs";

export async function loadWordPressCoverage(
  roster,
  { fetchPosts = globalThis.fetch, pageSize = 100, signal } = {},
) {
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new RangeError("WordPress page size must be between 1 and 100.");
  }

  const artists = await Promise.all(
    roster.map(async ({ artistId, wordpressTagId }) => {
      if (!Number.isSafeInteger(wordpressTagId) || wordpressTagId < 1) {
        throw new TypeError("Each artist needs a valid WordPress tag ID.");
      }

      const url = new URL("/wp-json/wp/v2/posts", "https://lamezcla.com");
      url.search = new URLSearchParams({
        tags: String(wordpressTagId),
        status: "publish",
        per_page: String(pageSize),
        _fields: "id,link,title,date_gmt",
      });

      const posts = [];
      let totalPages = 1;
      for (let page = 1; page <= totalPages; page++) {
        url.searchParams.set("page", String(page));
        const response = await fetchPosts(url.href, { signal });
        if (!response.ok) {
          throw new Error(`WordPress coverage request failed (HTTP ${response.status}).`);
        }

        const batch = await response.json();
        if (!Array.isArray(batch)) {
          throw new Error("WordPress returned an unexpected coverage response.");
        }

        const pageHeader = response.headers.get("X-WP-TotalPages");
        totalPages = Number(pageHeader);
        if (pageHeader === null || !Number.isSafeInteger(totalPages) || totalPages < 0 ||
            (totalPages === 0 && batch.length > 0)) {
          throw new Error("WordPress returned invalid coverage pagination.");
        }

        posts.push(...batch);
      }

      return { artistId, posts };
    }),
  );

  return summarizeCoverage(artists);
}
