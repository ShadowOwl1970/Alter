import { useEffect, useState } from "react";
import { getCharacterArtworkUrl } from "../lib/characterArtwork";

// Storage paths are "<owner UUID>/<character UUID>/<filename>".
// Legacy data URLs and external HTTP URLs continue working without migration.
function isPrivatePath(source: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f-]{27,}\/[0-9a-f]{8}-[0-9a-f-]{27,}\/.+/i.test(source);
}

export function useArtworkUrl(source: string): string {
  const [resolved, setResolved] = useState<{source:string;url:string} | null>(null);
  useEffect(() => {
    let active = true;
    if (!isPrivatePath(source)) return;
    const refresh = () => {
      void getCharacterArtworkUrl(source)
        .then((url) => { if (active) setResolved({ source, url }); })
        .catch(() => { if (active) setResolved(null); });
    };
    refresh();
    // Signed URLs expire after 60 minutes; refresh before expiry.
    const interval = window.setInterval(refresh, 50 * 60 * 1000);
    return () => { active = false; window.clearInterval(interval); };
  }, [source]);
  if (!isPrivatePath(source)) return source;
  return resolved?.source === source ? resolved.url : "";
}

