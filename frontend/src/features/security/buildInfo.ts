/**
 * Which commit this copy of the site was built from. The build sets it (see vite.config.ts);
 * a local or test build has none, so links fall back to the main branch.
 */
export const REPO_URL = 'https://github.com/srinath-manivannan/Portfolio';

export function readBuildCommit(raw: unknown): string | null {
  return typeof raw === 'string' && /^[0-9a-f]{7,40}$/.test(raw) ? raw : null;
}

export const BUILD_COMMIT = readBuildCommit(import.meta.env.VITE_BUILD_COMMIT);

/** Link to a file in the repository, at the exact commit of this build when it is known. */
export function repoFileUrl(path: string, commit: string | null = BUILD_COMMIT): string {
  return `${REPO_URL}/blob/${commit ?? 'main'}/${path}`;
}
