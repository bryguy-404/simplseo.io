// True when the page's reported searches mostly show it far down Google's results
// (weighted by how often each search appeared). Used to set honest expectations:
// page edits help, but pages this far back usually also need reviews and local links.
export const FAR_BACK_POSITION = 30;
const MIN_APPEARANCES = 50;

export function isFarBackPage(queries) {
  const rows = (Array.isArray(queries) ? queries : []).filter(row => Number.isFinite(row?.position) && row.position >= 1 && Number.isFinite(row?.impressions) && row.impressions > 0);
  const appearances = rows.reduce((sum, row) => sum + row.impressions, 0);
  if (appearances < MIN_APPEARANCES) return false;
  return rows.reduce((sum, row) => sum + row.position * row.impressions, 0) / appearances >= FAR_BACK_POSITION;
}
