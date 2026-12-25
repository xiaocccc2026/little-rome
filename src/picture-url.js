// The address of a picture, with the version of this page (#77): new code
// never meets an old picture, and the offline copy finds it. The version is
// the one this module was loaded with, from the import map in index.html.
const version = new URL(import.meta.url).searchParams.get('v');
export const pictureUrl = (path) => (version ? `${path}?v=${version}` : path);
