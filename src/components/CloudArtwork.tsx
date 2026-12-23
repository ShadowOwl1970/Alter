import { useArtworkUrl } from "./useArtworkUrl";

export function ArtworkImage({ source, alt }: { source: string; alt: string }) {
  const url = useArtworkUrl(source);
  return url ? <img src={url} alt={alt} /> : <span aria-label={alt || "Artwork loading"}>✦</span>;
}
