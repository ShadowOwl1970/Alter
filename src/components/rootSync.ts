import { importId, readRootCharacters } from "./rootImport.ts";
import type { Source } from "./rootImport.ts";
import type { CloudCharacter } from "./CharacterCloudSync";
export type Patch = {
  owner: string;
  currentName: string;
  syncSeed: string;
  name: string;
  syncPortrait?: string;
};
type Writer = (patch: Patch) => Promise<void>;
let writer: Writer | undefined;
export function registerProxyWriter(write: Writer) {
  writer = write;
}
function safeUrl(value: string) {
  try {
    const url = new URL(value);
    let signed = false;
    url.searchParams.forEach((_, key) => {
      if (/token|signature|credential/i.test(key)) signed = true;
    });
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.pathname.includes("/object/sign/") &&
      !signed
    );
  } catch {
    return false;
  }
}
function value(c: CloudCharacter, key: string) {
  const field = c.fields[key];
  return typeof field === "string" ? field.trim() : "";
}
export async function planProxy(
  user: string,
  source: Source,
  after: CloudCharacter,
  before?: CloudCharacter,
) {
  if (!user || !source.owner) return;
  for (const proxy of source.characters) {
    const syncSeed = proxy.studioSeed || proxy.name;
    if ((await importId(user, source.owner, syncSeed)) !== after.id) continue;
    const name = value(after, "name");
    const avatar = value(after, "avatarUrl");
    const rename =
      (!before || name !== value(before, "name")) && name !== proxy.name;
    const picture =
      (!before || avatar !== value(before, "avatarUrl")) &&
      avatar !== proxy.avatar;
    const blocked = picture && !!avatar && !safeUrl(avatar);
    const patch: Patch = {
      owner: source.owner,
      syncSeed,
      currentName: proxy.name,
      name: rename ? name : "",
    };
    if (
      picture &&
      !blocked &&
      (avatar || (before && safeUrl(value(before, "avatarUrl"))))
    )
      patch.syncPortrait = avatar;
    return {
      patch,
      blocked,
      changed: !!patch.name || patch.syncPortrait !== undefined,
    };
  }
}
export async function syncProxy(
  user: string,
  after: CloudCharacter,
  before?: CloudCharacter,
) {
  if (!writer || !readRootCharacters) return "";
  if (
    before &&
    value(before, "name") === value(after, "name") &&
    value(before, "avatarUrl") === value(after, "avatarUrl")
  )
    return "";
  try {
    const plan = await planProxy(
      user,
      await readRootCharacters(),
      after,
      before,
    );
    if (!plan) return before ? "" : "No linked Root proxy found.";
    if (plan.changed) await writer(plan.patch);
    if (plan.blocked)
      return (
        (plan.patch.name ? "Root name updated. " : "") +
        "Root portrait kept. Use a public HTTPS image link."
      );
    return plan.changed ? "Root proxy updated." : "Root proxy unchanged.";
  } catch {
    return "Root sync failed. Check your connection and duplicate names, then retry from Characters.";
  }
}
