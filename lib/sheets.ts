import "server-only";
import { google } from "googleapis";

export const SHEET_COLUMNS = [
  "id","title","price","priceRaw","location","state",
  "shortDesc","fullDesc","type","status",
  "bedrooms","bathrooms","area","yearBuilt",
  "features","images","featured",
  "agentName","agentPhone","agentWhatsapp",
  "instagramUrl","prices","priceIncreaseDate",
];

export interface PriceOption {
  label: string;
  price: string;
  priceRaw: number;
}

export interface SheetProperty {
  id: string;
  title: string;
  /** Card / sort price — always kept in sync with prices[0]. */
  price: string;
  priceRaw: number;
  /** All price options for this property (e.g. by plot size). Always has at least one entry. */
  prices: PriceOption[];
  location: string;
  state: string;
  shortDesc: string;
  fullDesc: string;
  type: "house" | "apartment" | "land" | "commercial";
  status: "for-sale" | "for-rent" | "sold";
  bedrooms?: string;
  bathrooms?: string;
  area?: string;
  yearBuilt?: string;
  features: string[];
  images: string[];
  featured: boolean;
  agent: { name: string; phone: string; whatsapp: string };
  instagramUrl?: string;
  /** ISO date (YYYY-MM-DD) — when set and in the future, shows a "price increases on" notice. */
  priceIncreaseDate?: string;
}

function getAuth() {
  const credentials = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!credentials) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON env var missing");
  return new google.auth.GoogleAuth({
    credentials: JSON.parse(credentials),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
}

function getSheetId() {
  const id = process.env.GOOGLE_SHEET_ID;
  if (!id) throw new Error("GOOGLE_SHEET_ID env var missing");
  return id;
}

const RANGE_ALL = "Properties!A2:W";
const RANGE_HEADER = "Properties!A1:W1";

function parsePrices(raw: string | undefined, fallbackPrice: string, fallbackPriceRaw: number): PriceOption[] {
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((t: Partial<PriceOption>) => ({
          label: String(t.label ?? ""),
          price: String(t.price ?? ""),
          priceRaw: Number(t.priceRaw ?? 0),
        }));
      }
    } catch {
      // Malformed JSON (e.g. hand-edited in the sheet) — fall through to the single-price fallback below.
    }
  }
  // Legacy rows (created before multi-price support) only have the top-level price columns.
  return [{ label: "", price: fallbackPrice, priceRaw: fallbackPriceRaw }];
}

export function rowToProperty(row: string[]): SheetProperty {
  const [
    id, title, price, priceRaw, location, state,
    shortDesc, fullDesc, type, status,
    bedrooms, bathrooms, area, yearBuilt,
    featuresRaw, imagesRaw, featuredRaw,
    agentName, agentPhone, agentWhatsapp,
    instagramUrl, pricesRaw, priceIncreaseDate,
  ] = row;
  const resolvedPriceRaw = Number(priceRaw ?? 0);
  const prices = parsePrices(pricesRaw, price ?? "", resolvedPriceRaw);
  return {
    id: id ?? "", title: title ?? "",
    // Always mirror prices[0] so the card/sort/admin-table price can never drift from the price list.
    price: prices[0].price, priceRaw: prices[0].priceRaw,
    prices,
    location: location ?? "", state: state ?? "",
    shortDesc: shortDesc ?? "", fullDesc: fullDesc ?? "",
    type: (type ?? "land") as SheetProperty["type"],
    status: (status ?? "for-sale") as SheetProperty["status"],
    bedrooms: bedrooms || undefined,
    bathrooms: bathrooms || undefined,
    area: area || undefined,
    yearBuilt: yearBuilt || undefined,
    features: featuresRaw ? featuresRaw.split("|").map(f => f.trim()).filter(Boolean) : [],
    images: imagesRaw ? imagesRaw.split("|").map(i => i.trim()).filter(Boolean) : [],
    featured: featuredRaw === "TRUE" || featuredRaw === "true",
    agent: { name: agentName ?? "", phone: agentPhone ?? "", whatsapp: agentWhatsapp ?? "" },
    instagramUrl: instagramUrl || undefined,
    priceIncreaseDate: priceIncreaseDate || undefined,
  };
}

export function propertyToRow(p: SheetProperty): string[] {
  const prices = p.prices && p.prices.length > 0 ? p.prices : [{ label: "", price: p.price, priceRaw: p.priceRaw }];
  return [
    p.id, p.title, prices[0].price, String(prices[0].priceRaw),
    p.location, p.state, p.shortDesc, p.fullDesc,
    p.type, p.status,
    p.bedrooms ?? "", p.bathrooms ?? "", p.area ?? "", p.yearBuilt ?? "",
    (p.features ?? []).join("|"),
    (p.images ?? []).join("|"),
    p.featured ? "TRUE" : "FALSE",
    p.agent.name, p.agent.phone, p.agent.whatsapp,
    p.instagramUrl ?? "",
    JSON.stringify(prices),
    p.priceIncreaseDate ?? "",
  ];
}

export async function getAllProperties(): Promise<SheetProperty[]> {
  const auth = getAuth();
  const sheets = google.sheets({ version: "v4", auth });
  const res = await sheets.spreadsheets.values.get({ spreadsheetId: getSheetId(), range: RANGE_ALL });
  return (res.data.values ?? []).filter(row => row[0]).map(row => rowToProperty(row.map(String)));
}

export async function getPropertyById(id: string): Promise<SheetProperty | null> {
  const all = await getAllProperties();
  return all.find(p => p.id === id) ?? null;
}

export async function createProperty(data: SheetProperty): Promise<void> {
  const auth = getAuth();
  const sheets = google.sheets({ version: "v4", auth });
  await sheets.spreadsheets.values.append({
    spreadsheetId: getSheetId(), range: "Properties!A:W",
    valueInputOption: "RAW",
    requestBody: { values: [propertyToRow(data)] },
  });
}

export async function updateProperty(id: string, data: SheetProperty): Promise<void> {
  const auth = getAuth();
  const sheets = google.sheets({ version: "v4", auth });
  const all = await getAllProperties();
  const idx = all.findIndex(p => p.id === id);
  if (idx === -1) throw new Error(`Property ${id} not found`);
  const rowNum = idx + 2;
  await sheets.spreadsheets.values.update({
    spreadsheetId: getSheetId(),
    range: `Properties!A${rowNum}:W${rowNum}`,
    valueInputOption: "RAW",
    requestBody: { values: [propertyToRow(data)] },
  });
}

export async function deleteProperty(id: string): Promise<void> {
  const auth = getAuth();
  const sheets = google.sheets({ version: "v4", auth });
  const meta = await sheets.spreadsheets.get({ spreadsheetId: getSheetId() });
  // The live sheet's tab is actually named lowercase "properties" (verified against
  // the spreadsheet directly) — range strings like "Properties!A2:W" work regardless
  // of case, but this metadata-title comparison is an exact match, so keep it lowercase.
  const sheet = meta.data.sheets?.find(s => s.properties?.title === "properties");


  // if (!sheet?.properties?.sheetId) throw new Error("Properties sheet not found");
  if (sheet?.properties?.sheetId === undefined || sheet?.properties?.sheetId === null) {
  throw new Error("Properties sheet not found");
}
  const all = await getAllProperties();
  const idx = all.findIndex(p => p.id === id);
  if (idx === -1) throw new Error(`Property ${id} not found`);
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: getSheetId(),
    requestBody: {
      requests: [{ deleteDimension: {
        range: { sheetId: sheet.properties.sheetId, dimension: "ROWS", startIndex: idx + 1, endIndex: idx + 2 },
      }}],
    },
  });
}

export async function ensureSheetHeaders(): Promise<void> {
  const auth = getAuth();
  const sheets = google.sheets({ version: "v4", auth });
  await sheets.spreadsheets.values.update({
    spreadsheetId: getSheetId(), range: RANGE_HEADER,
    valueInputOption: "RAW",
    requestBody: { values: [SHEET_COLUMNS] },
  });
}

export async function bulkInsertProperties(properties: SheetProperty[]): Promise<void> {
  const auth = getAuth();
  const sheets = google.sheets({ version: "v4", auth });
  await sheets.spreadsheets.values.append({
    spreadsheetId: getSheetId(), range: "Properties!A:W",
    valueInputOption: "RAW",
    requestBody: { values: properties.map(propertyToRow) },
  });
}