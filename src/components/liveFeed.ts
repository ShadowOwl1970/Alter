export function timeAgo(value: string, now = Date.now()) {
  const age = Math.max(0, Math.floor((now - Date.parse(value)) / 1000));
  if (age < 60) return "Just now";
  if (age < 3600) return Math.floor(age / 60) + "m ago";
  if (age < 86400) return Math.floor(age / 3600) + "h ago";
  if (age < 604800) return Math.floor(age / 86400) + "d ago";
  return new Date(value).toLocaleDateString();
}
export function appendPosts<T extends { id: string }>(current: T[], page: T[]) {
  const byId = new Map(current.map((p) => [p.id, p]));
  for (const post of page) byId.set(post.id, post);
  return [...byId.values()];
}
