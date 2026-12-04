export type Municipality = 'none' | 'mangalagiri' | 'tadepalli';

/**
 * Checks if a ward number or Ward object belongs to the given municipality.
 * Mangalagiri: ward_no > 32
 * Tadepalli: ward_no <= 32
 * All Regions ('none'): true for all wards
 */
export const isWardInMunicipality = (
  ward: number | { ward_no?: number; ward_id?: string },
  municipality: Municipality
): boolean => {
  const wardNo = typeof ward === 'number'
    ? ward
    : (ward.ward_no ?? extractWardNoFromId(ward.ward_id) ?? 0);
  if (wardNo === 0) return true;
  if (municipality === 'mangalagiri') return wardNo > 32;
  if (municipality === 'tadepalli') return wardNo <= 32;
  return true; // 'none' -> All Regions
};

/**
 * Helper to extract numeric ward number from ward_id or ward string.
 * e.g., "Ward 26: Bhetapudi" -> 26, "ward_15" -> 15, "32" -> 32
 */
export const extractWardNoFromId = (wardId?: string): number | undefined => {
  if (!wardId) return undefined;
  const match = String(wardId).match(/\d+/);
  return match ? parseInt(match[0], 10) : undefined;
};

/**
 * Robust check if two ward identifiers or numbers refer to the same ward.
 * Handles string variations: "WARD_13", "w13", "13", "Ward 13: Brahmanandapuram"
 */
export const isSameWard = (
  idOrNoA: string | number | null | undefined,
  idOrNoB: string | number | null | undefined
): boolean => {
  if (idOrNoA === null || idOrNoA === undefined || idOrNoB === null || idOrNoB === undefined) return false;
  const strA = String(idOrNoA).trim().toLowerCase();
  const strB = String(idOrNoB).trim().toLowerCase();
  if (strA === strB) return true;

  const numA = typeof idOrNoA === 'number' ? idOrNoA : extractWardNoFromId(strA);
  const numB = typeof idOrNoB === 'number' ? idOrNoB : extractWardNoFromId(strB);
  if (numA !== undefined && numB !== undefined && numA === numB) return true;

  return false;
};

/**
 * Filters an array of items by the active municipality context.
 */
export const filterWardsByMunicipality = <T extends { ward_no?: number; ward_id?: string }>(
  items: T[],
  municipality: Municipality,
  getWardNo?: (item: T) => number | undefined
): T[] => {
  if (municipality === 'none') return items;
  return items.filter(item => {
    const wardNo = getWardNo
      ? getWardNo(item)
      : (item.ward_no ?? extractWardNoFromId(item.ward_id));
    if (wardNo === undefined || wardNo === 0) return true;
    return isWardInMunicipality(wardNo, municipality);
  });
};

/**
 * Returns human-readable label for a municipality.
 */
export const getMunicipalityLabel = (municipality: Municipality): string => {
  switch (municipality) {
    case 'mangalagiri':
      return 'Mangalagiri Zone';
    case 'tadepalli':
      return 'Tadepalli Zone';
    case 'none':
    default:
      return 'All Municipalities';
  }
};
