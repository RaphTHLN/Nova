export interface Update {
  version: string;
  url: string;
}

/** Vrai si a est plus récent que b. Accepte « v2.1.0 » comme « 2.1 ». */
export function isNewer(a: string, b: string): boolean {
  const parts = (version: string) => version.replace(/^v/, '').split('.').map(Number);
  const [left, right] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference) return difference > 0;
  }
  return false;
}

/** Dernière release GitHub si elle est plus récente et contient un APK, sinon null. */
export async function findUpdate(current: string): Promise<Update | null> {
  const response = await fetch('https://api.github.com/repos/RaphTHLN/Nova/releases/latest');
  if (!response.ok) throw new Error(`GitHub a répondu ${response.status}`);
  const release: { tag_name: string; assets: { name: string; browser_download_url: string }[] } = await response.json();
  const apk = release.assets.find(asset => asset.name.endsWith('.apk'));
  return apk && isNewer(release.tag_name, current)
    ? { version: release.tag_name.replace(/^v/, ''), url: apk.browser_download_url }
    : null;
}
