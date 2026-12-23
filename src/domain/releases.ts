const repository = "AnirudhRao-24/Fibrune-Fitness";
export const latestReleaseApi = "https://api.github.com/repos/" + repository + "/releases/latest";

export type AppRelease = { tag: string; android: boolean };

function versionParts(tag: string) {
  const match = /^v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/.exec(tag);
  return match?.slice(1).map(Number);
}

export function newerTag(tag: string, installed: string) {
  const next = versionParts(tag);
  const current = versionParts(installed);
  if (!next || !current) return false;
  const firstDifference = next.findIndex((part, index) => part !== current[index]);
  return firstDifference >= 0 && next[firstDifference] > current[firstDifference];
}

export function parseRelease(data: unknown, installed: string): AppRelease | null {
  if (!data || typeof data !== "object") return null;
  const { tag_name: tag, draft, prerelease, assets } = data as Record<string, unknown>;
  if (typeof tag !== "string" || draft !== false || prerelease !== false || !newerTag(tag, installed)) return null;
  const name = "Fibrune-" + tag.replace(/^v/, "") + ".apk";
  return {
    tag,
    android: Array.isArray(assets) && assets.some((asset) => asset?.name === name && asset?.state === "uploaded"),
  };
}

export function releaseLink(release: AppRelease, android: boolean) {
  const base = "https://github.com/" + repository + "/releases/";
  return android && release.android
    ? base + "download/" + release.tag + "/Fibrune-" + release.tag.replace(/^v/, "") + ".apk"
    : base + "tag/" + release.tag;
}
