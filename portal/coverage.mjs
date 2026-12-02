// Articles are fetched by WordPress tag from published posts only.
export function summarizeCoverage(roster) {
  const rosterPosts = new Map();

  const artists = roster.map(({ artistId, posts }) => {
    const uniquePosts = new Map(posts.map(post => [post.id, post]));
    for (const [postId, post] of uniquePosts) {
      rosterPosts.set(postId, post);
    }

    return {
      artistId,
      articleCount: uniquePosts.size,
      articles: Array.from(uniquePosts.values()),
    };
  });

  return {
    artists,
    articleCount: rosterPosts.size,
  };
}
