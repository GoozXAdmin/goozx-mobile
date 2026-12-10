// Copied unchanged from the website: src/app/onboarding/page.tsx (constants, payload builders and form helpers).
// Only "export" was added so the app screens can use them.


export const documentTypes = [
  { value: "passport", label: "Passport", group: "id" },
  { value: "national_id", label: "National ID card", group: "id" },
  { value: "drivers_license", label: "Driver's license", group: "id" },
  { value: "residence_permit", label: "Residence permit", group: "id" },
  { value: "other", label: "Other legal government-issued ID", group: "id" },
  { value: "utility_bill", label: "Utility bill (proof of address)", group: "address" },
  { value: "bank_statement", label: "Bank statement", group: "address" },
  { value: "business_license", label: "Business license", group: "business" },
  { value: "tax_certificate", label: "Tax certificate", group: "business" },
] as const;

export const governmentIdDocumentTypes = [
  "passport",
  "national_id",
  "drivers_license",
  "residence_permit",
  "other",
] as const;

export function isGovernmentIdDocumentType(documentType: string) {
  return governmentIdDocumentTypes.some((type) => type === documentType);
}

export const twoSidedDocumentTypes = [
  "national_id",
  "drivers_license",
  "residence_permit",
] as const;

export function isTwoSidedDocumentType(documentType: string) {
  return twoSidedDocumentTypes.includes(
    documentType as typeof twoSidedDocumentTypes[number],
  );
}

export function getDocumentSideOptions(documentType: string) {
  if (isTwoSidedDocumentType(documentType)) {
    return [
      { value: "front", label: "Front" },
      { value: "back", label: "Back" },
    ];
  }
  if (documentType === "passport") {
    return [
      { value: "front", label: "Information page" },
      { value: "none", label: "Not applicable" },
    ];
  }
  return [
    { value: "front", label: "Front" },
    { value: "none", label: "Not applicable" },
  ];
}

export const monthlyVolumeOptions = [
  { value: "", label: "Select expected volume" },
  { value: "0_999", label: "Under $1,000" },
  { value: "1000_4999", label: "$1,000 – $4,999" },
  { value: "5000_9999", label: "$5,000 – $9,999" },
  { value: "10000_24999", label: "$10,000 – $24,999" },
  { value: "25000_plus", label: "$25,000+" },
] as const;

export const sourceOfFundsOptions = [
  { value: "", label: "Select source of funds" },
  { value: "employment", label: "Employment / Salary" },
  { value: "business", label: "Business income" },
  { value: "savings", label: "Personal savings" },
  { value: "investments", label: "Investments / Dividends" },
  { value: "pension", label: "Pension / Retirement income" },
  { value: "family_support", label: "Family support" },
  { value: "other", label: "Other" },
] as const;

export const expectedPaymentMethods = [
  { value: "debit_card", label: "Debit card" },
  { value: "credit_card", label: "Credit card" },
  { value: "ach", label: "ACH / bank transfer" },
  { value: "cash", label: "Cash collection" },
] as const;

// Common countries first for the diaspora audience, then alphabetical.
// `code` is ISO-3166 alpha-2 — stored exactly as before, but the user picks
// a label instead of typing the code.
export const COUNTRIES: { code: string; name: string }[] = [
  { code: "US", name: "United States" },
  { code: "ET", name: "Ethiopia" },
  { code: "CA", name: "Canada" },
  { code: "GB", name: "United Kingdom" },
  { code: "AU", name: "Australia" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "IT", name: "Italy" },
  { code: "NL", name: "Netherlands" },
  { code: "SE", name: "Sweden" },
  { code: "NO", name: "Norway" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "SA", name: "Saudi Arabia" },
  { code: "KE", name: "Kenya" },
  { code: "DJ", name: "Djibouti" },
  { code: "SO", name: "Somalia" },
  { code: "SD", name: "Sudan" },
  { code: "ZA", name: "South Africa" },
  { code: "NG", name: "Nigeria" },
  { code: "GH", name: "Ghana" },
  { code: "EG", name: "Egypt" },
  { code: "IN", name: "India" },
  { code: "JP", name: "Japan" },
  { code: "CN", name: "China" },
  { code: "MX", name: "Mexico" },
  { code: "BR", name: "Brazil" },
];

export const US_STATES: { code: string; name: string }[] = [
  { code: "AL", name: "Alabama" }, { code: "AK", name: "Alaska" },
  { code: "AZ", name: "Arizona" }, { code: "AR", name: "Arkansas" },
  { code: "CA", name: "California" }, { code: "CO", name: "Colorado" },
  { code: "CT", name: "Connecticut" }, { code: "DE", name: "Delaware" },
  { code: "DC", name: "Washington D.C." }, { code: "FL", name: "Florida" },
  { code: "GA", name: "Georgia" }, { code: "HI", name: "Hawaii" },
  { code: "ID", name: "Idaho" }, { code: "IL", name: "Illinois" },
  { code: "IN", name: "Indiana" }, { code: "IA", name: "Iowa" },
  { code: "KS", name: "Kansas" }, { code: "KY", name: "Kentucky" },
  { code: "LA", name: "Louisiana" }, { code: "ME", name: "Maine" },
  { code: "MD", name: "Maryland" }, { code: "MA", name: "Massachusetts" },
  { code: "MI", name: "Michigan" }, { code: "MN", name: "Minnesota" },
  { code: "MS", name: "Mississippi" }, { code: "MO", name: "Missouri" },
  { code: "MT", name: "Montana" }, { code: "NE", name: "Nebraska" },
  { code: "NV", name: "Nevada" }, { code: "NH", name: "New Hampshire" },
  { code: "NJ", name: "New Jersey" }, { code: "NM", name: "New Mexico" },
  { code: "NY", name: "New York" }, { code: "NC", name: "North Carolina" },
  { code: "ND", name: "North Dakota" }, { code: "OH", name: "Ohio" },
  { code: "OK", name: "Oklahoma" }, { code: "OR", name: "Oregon" },
  { code: "PA", name: "Pennsylvania" }, { code: "RI", name: "Rhode Island" },
  { code: "SC", name: "South Carolina" }, { code: "SD", name: "South Dakota" },
  { code: "TN", name: "Tennessee" }, { code: "TX", name: "Texas" },
  { code: "UT", name: "Utah" }, { code: "VT", name: "Vermont" },
  { code: "VA", name: "Virginia" }, { code: "WA", name: "Washington" },
  { code: "WV", name: "West Virginia" }, { code: "WI", name: "Wisconsin" },
  { code: "WY", name: "Wyoming" },
];

export const US_CITIES_BY_STATE: Record<string, string[]> = {
  AL: ["Birmingham", "Montgomery", "Huntsville", "Mobile", "Tuscaloosa", "Hoover", "Dothan", "Auburn"],
  AK: ["Anchorage", "Fairbanks", "Juneau", "Sitka", "Ketchikan"],
  AZ: ["Phoenix", "Tucson", "Mesa", "Chandler", "Scottsdale", "Glendale", "Gilbert", "Tempe", "Peoria"],
  AR: ["Little Rock", "Fort Smith", "Fayetteville", "Springdale", "Jonesboro"],
  CA: ["Los Angeles", "San Diego", "San Jose", "San Francisco", "Fresno", "Sacramento", "Long Beach", "Oakland", "Bakersfield", "Anaheim", "Santa Ana", "Riverside", "Stockton", "Irvine", "Chula Vista"],
  CO: ["Denver", "Colorado Springs", "Aurora", "Fort Collins", "Lakewood", "Thornton", "Arvada", "Westminster", "Pueblo"],
  CT: ["Bridgeport", "New Haven", "Hartford", "Stamford", "Waterbury", "Norwalk", "Danbury"],
  DE: ["Wilmington", "Dover", "Newark"],
  DC: ["Washington"],
  FL: ["Jacksonville", "Miami", "Tampa", "Orlando", "St. Petersburg", "Hialeah", "Tallahassee", "Fort Lauderdale", "Port St. Lucie", "Cape Coral", "Pembroke Pines", "Hollywood", "Gainesville"],
  GA: ["Atlanta", "Augusta", "Columbus", "Macon", "Savannah", "Athens", "Sandy Springs", "Roswell", "Albany", "Decatur", "Lawrenceville", "Stone Mountain", "South Fulton"],
  HI: ["Honolulu", "Pearl City", "Hilo", "Kailua", "Waipahu"],
  ID: ["Boise", "Meridian", "Nampa", "Idaho Falls", "Pocatello", "Caldwell"],
  IL: ["Chicago", "Aurora", "Joliet", "Naperville", "Rockford", "Springfield", "Elgin", "Peoria", "Champaign", "Waukegan", "Evanston"],
  IN: ["Indianapolis", "Fort Wayne", "Evansville", "South Bend", "Carmel", "Fishers", "Bloomington", "Hammond"],
  IA: ["Des Moines", "Cedar Rapids", "Davenport", "Sioux City", "Iowa City", "Waterloo"],
  KS: ["Wichita", "Overland Park", "Kansas City", "Olathe", "Topeka", "Lawrence"],
  KY: ["Louisville", "Lexington", "Bowling Green", "Owensboro", "Covington"],
  LA: ["New Orleans", "Baton Rouge", "Shreveport", "Metairie", "Lafayette", "Lake Charles"],
  ME: ["Portland", "Lewiston", "Bangor", "South Portland", "Auburn"],
  MD: ["Baltimore", "Silver Spring", "Rockville", "College Park", "Germantown", "Gaithersburg", "Bethesda", "Frederick", "Columbia", "Hyattsville", "Bowie", "Greenbelt", "Takoma Park"],
  MA: ["Boston", "Worcester", "Springfield", "Cambridge", "Lowell", "Brockton", "Quincy", "Lynn", "Fall River", "Newton", "Somerville"],
  MI: ["Detroit", "Grand Rapids", "Warren", "Sterling Heights", "Ann Arbor", "Lansing", "Flint", "Dearborn", "Livonia", "Westland"],
  MN: ["Minneapolis", "Saint Paul", "Rochester", "Duluth", "Bloomington", "Brooklyn Park", "Plymouth", "Maple Grove", "Woodbury", "Eden Prairie", "Minnetonka", "Burnsville"],
  MS: ["Jackson", "Gulfport", "Southaven", "Hattiesburg", "Biloxi"],
  MO: ["Kansas City", "Saint Louis", "Springfield", "Columbia", "Independence", "Lee's Summit", "O'Fallon"],
  MT: ["Billings", "Missoula", "Great Falls", "Bozeman", "Butte"],
  NE: ["Omaha", "Lincoln", "Bellevue", "Grand Island", "Kearney"],
  NV: ["Las Vegas", "Henderson", "Reno", "North Las Vegas", "Sparks", "Carson City"],
  NH: ["Manchester", "Nashua", "Concord", "Dover", "Rochester"],
  NJ: ["Newark", "Jersey City", "Paterson", "Elizabeth", "Edison", "Woodbridge", "Lakewood", "Toms River", "Hamilton", "Trenton"],
  NM: ["Albuquerque", "Las Cruces", "Rio Rancho", "Santa Fe", "Roswell"],
  NY: ["New York City", "Buffalo", "Rochester", "Yonkers", "Syracuse", "Albany", "New Rochelle", "Mount Vernon", "Schenectady", "Utica"],
  NC: ["Charlotte", "Raleigh", "Greensboro", "Durham", "Winston-Salem", "Fayetteville", "Cary", "Wilmington", "High Point"],
  ND: ["Fargo", "Bismarck", "Grand Forks", "Minot"],
  OH: ["Columbus", "Cleveland", "Cincinnati", "Toledo", "Akron", "Dayton", "Parma", "Canton", "Youngstown", "Lorain"],
  OK: ["Oklahoma City", "Tulsa", "Norman", "Broken Arrow", "Lawton", "Edmond"],
  OR: ["Portland", "Eugene", "Salem", "Gresham", "Hillsboro", "Beaverton", "Bend", "Medford"],
  PA: ["Philadelphia", "Pittsburgh", "Allentown", "Erie", "Reading", "Scranton", "Bethlehem", "Lancaster", "Harrisburg", "York"],
  RI: ["Providence", "Cranston", "Warwick", "Pawtucket", "East Providence"],
  SC: ["Columbia", "Charleston", "North Charleston", "Mount Pleasant", "Rock Hill", "Greenville"],
  SD: ["Sioux Falls", "Rapid City", "Aberdeen", "Brookings"],
  TN: ["Memphis", "Nashville", "Knoxville", "Chattanooga", "Clarksville", "Murfreesboro", "Franklin"],
  TX: ["Houston", "San Antonio", "Dallas", "Austin", "Fort Worth", "El Paso", "Arlington", "Corpus Christi", "Plano", "Lubbock", "Laredo", "Irving", "Garland", "Frisco", "McKinney", "Mesquite", "Grand Prairie"],
  UT: ["Salt Lake City", "West Valley City", "Provo", "West Jordan", "Orem", "Sandy", "Ogden", "St. George"],
  VT: ["Burlington", "South Burlington", "Rutland", "Barre", "Montpelier"],
  VA: ["Virginia Beach", "Norfolk", "Chesapeake", "Richmond", "Newport News", "Alexandria", "Hampton", "Roanoke", "Portsmouth", "Suffolk", "Lynchburg", "Arlington", "Fairfax", "Annandale", "Falls Church", "Herndon", "Reston"],
  WA: ["Seattle", "Spokane", "Tacoma", "Vancouver", "Bellevue", "Kirkland", "Renton", "Redmond", "Everett", "Tukwila", "Kent", "Federal Way", "Shoreline"],
  WV: ["Charleston", "Huntington", "Morgantown", "Parkersburg", "Wheeling"],
  WI: ["Milwaukee", "Madison", "Green Bay", "Kenosha", "Racine", "Appleton", "Waukesha", "Eau Claire"],
  WY: ["Cheyenne", "Casper", "Laramie", "Gillette", "Rock Springs"],
};

export const KYC_SOURCE_PLATFORM = "remittance_app";

export const defaultKycForm = {
  first_name: "",
  last_name: "",
  middle_name: "",
  business_name: "",
  date_of_birth: "",
  phone_number: "",
  national_id: "",
  passport_number: "",
  ssn: "",
  ssn_last4: "",
  occupation: "",
  nationality: "",
  country_of_residence: "",
  city_of_residence: "",
  state_of_residence: "",
  business_license_number: "",
  business_tax_id: "",
  incorporation_country: "",
  source_of_funds: "",
  purpose_of_relationship: "Family support remittance",
  expected_monthly_volume: "",
  expected_monthly_transactions: "",
  primary_origin_country: "US",
  primary_destination_country: "ET",
  payment_methods_expected: "",
};

export const defaultAddressForm = {
  line1: "",
  line2: "",
  city: "",
  state: "",
  country: "US",
  postal_code: "",
  address_type: "primary",
  is_primary: true,
};

export type KycForm = typeof defaultKycForm;
export type AddressForm = typeof defaultAddressForm;

export function hasGovernmentId(form: KycForm): boolean {
  return !!(
    form.national_id?.trim() ||
    form.passport_number?.trim() ||
    form.ssn?.trim() ||
    form.ssn_last4?.trim()
  );
}

export function hasAnyGovernmentId(form: KycForm): boolean {
  return !!(
    form.national_id?.trim() ||
    form.passport_number?.trim() ||
    form.ssn?.trim()
  );
}

export const kycFormAliases: Record<keyof KycForm, string[]> = {
  first_name: ["first_name", "firstName"],
  last_name: ["last_name", "lastName"],
  middle_name: ["middle_name", "middleName"],
  business_name: ["business_name", "businessName"],
  date_of_birth: ["date_of_birth", "dateOfBirth", "dob"],
  phone_number: ["phone_number", "phoneNumber", "phone"],
  national_id: ["national_id", "nationalId"],
  passport_number: ["passport_number", "passportNumber"],
  ssn: ["ssn"],
  ssn_last4: ["ssn_last4", "ssnLast4"],
  occupation: ["occupation"],
  nationality: ["nationality"],
  country_of_residence: ["country_of_residence", "countryOfResidence", "country"],
  city_of_residence: ["city_of_residence", "cityOfResidence", "city"],
  state_of_residence: ["state_of_residence", "stateOfResidence", "state", "province", "region"],
  business_license_number: ["business_license_number", "businessLicenseNumber"],
  business_tax_id: ["business_tax_id", "businessTaxId"],
  incorporation_country: ["incorporation_country", "incorporationCountry"],
  source_of_funds: ["source_of_funds", "sourceOfFunds"],
  purpose_of_relationship: ["purpose_of_relationship", "purposeOfRelationship"],
  expected_monthly_volume: ["expected_monthly_volume", "expectedMonthlyVolume"],
  expected_monthly_transactions: [
    "expected_monthly_transactions",
    "expectedMonthlyTransactions",
  ],
  primary_origin_country: ["primary_origin_country", "primaryOriginCountry"],
  primary_destination_country: ["primary_destination_country", "primaryDestinationCountry"],
  payment_methods_expected: ["payment_methods_expected", "paymentMethodsExpected"],
};

export const addressFormAliases: Record<keyof AddressForm, string[]> = {
  line1: ["line1", "address_line1", "addressLine1", "street"],
  line2: ["line2", "address_line2", "addressLine2"],
  city: ["city"],
  state: ["state", "province", "region"],
  country: ["country"],
  postal_code: ["postal_code", "postalCode", "zip", "zipCode"],
  address_type: ["address_type", "addressType"],
  is_primary: ["is_primary", "isPrimary"],
};


export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}
export function minBirthdayISO() {
  // 100 years ago — sane lower bound
  const d = new Date();
  d.setFullYear(d.getFullYear() - 100);
  return d.toISOString().slice(0, 10);
}
export function maxBirthdayISO() {
  // Must be at least 18
  const d = new Date();
  d.setFullYear(d.getFullYear() - 18);
  return d.toISOString().slice(0, 10);
}


export function isImageDocument(mimeType: string) {
  return mimeType.toLowerCase().startsWith("image/");
}

export function isPdfDocument(mimeType: string) {
  return mimeType.toLowerCase().includes("pdf");
}

// ─── helpers ──────────────────────────────────────────────────────────────────

export function getToken() {
  if (typeof window === "undefined") return undefined;
  return localStorage.getItem("auth_token") || undefined;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function collectRecords(source: unknown, nestedKeys: string[]): Record<string, unknown>[] {
  if (!isRecord(source)) return [];
  const records: Record<string, unknown>[] = [];
  const queue: Record<string, unknown>[] = [source];
  const seen = new Set<Record<string, unknown>>();

  while (queue.length > 0) {
    const record = queue.shift();
    if (!record || seen.has(record)) continue;
    seen.add(record);
    records.push(record);

    for (const key of nestedKeys) {
      const nested = record[key];
      if (isRecord(nested)) queue.push(nested);
      if (Array.isArray(nested)) {
        const primary = nested.find(
          (item) => isRecord(item) && (item.is_primary === true || item.address_type === "primary")
        );
        if (isRecord(primary)) queue.push(primary);
        for (const item of nested) {
          if (isRecord(item)) queue.push(item);
        }
      }
    }
  }

  return records;
}

export function extractDocuments(source: unknown): any[] | null {
  if (Array.isArray(source)) return source.filter(isRecord);
  if (!isRecord(source)) return null;

  const queue: Record<string, unknown>[] = [source];
  const seen = new Set<Record<string, unknown>>();
  const keys = [
    "documents",
    "uploaded_documents",
    "uploadedDocuments",
    "items",
    "results",
    "data",
  ];

  while (queue.length > 0) {
    const record = queue.shift();
    if (!record || seen.has(record)) continue;
    seen.add(record);

    for (const key of keys) {
      const nested = record[key];
      if (Array.isArray(nested)) return nested.filter(isRecord);
      if (isRecord(nested)) queue.push(nested);
    }
  }

  return null;
}

export function findSubmittedValue(
  source: unknown,
  aliases: string[],
  nestedKeys = ["data", "progress", "email", "customer"]
) {
  return collectRecords(source, nestedKeys)
    .flatMap((record) => aliases.map((alias) => record[alias]))
    .find((value) => value !== undefined && value !== null && value !== "");
}

export function normalizeBoolean(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "boolean") return value;
  const normalized = String(value).trim().toLowerCase();
  if (["true", "1", "yes", "verified"].includes(normalized)) return true;
  if (["false", "0", "no", "unverified"].includes(normalized)) return false;
  return undefined;
}

export function normalizeFormValues<T extends Record<string, string | boolean>>(
  defaults: T,
  aliases: Record<keyof T, string[]>,
  sources: unknown[],
  nestedKeys: string[]
): Partial<T> {
  const nextValues: Partial<T> = {};
  const records = sources.flatMap((source) => collectRecords(source, nestedKeys));

  for (const key of Object.keys(defaults) as (keyof T)[]) {
    const value = records
      .flatMap((record) => aliases[key].map((alias) => record[alias]))
      .find((candidate) => candidate !== undefined && candidate !== null && candidate !== "");

    if (value === undefined || value === null || value === "") continue;

    if (typeof defaults[key] === "boolean") {
      nextValues[key] = (value === true || value === "true") as T[keyof T];
    } else {
      const rawValue = String(value);
      const normalizedValue =
        String(key) === "date_of_birth" && rawValue.length >= 10
          ? rawValue.slice(0, 10)
          : rawValue;
      nextValues[key] = (normalizedValue === "USA" ? "US" : normalizedValue) as T[keyof T];
    }
  }

  return nextValues;
}

export function compactPayload(values: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(values).filter(([, v]) => v !== "" && v !== undefined && v !== null)
  );
}

export function normalizeCountryCode(value: unknown) {
  const normalized = String(value ?? "").trim().toUpperCase();
  if (!normalized) return "";
  if (normalized === "USA") return "US";
  return normalized;
}

export function buildKycPayload(form: KycForm) {
  const { city_of_residence, state_of_residence, ...kycFields } = form;
  return compactPayload({
    ...kycFields,
    // Ensure date_of_birth is sent as YYYY-MM-DD string (no timezone conversion)
    date_of_birth: form.date_of_birth ? String(form.date_of_birth) : undefined,
    nationality: normalizeCountryCode(form.nationality),
    country_of_residence: normalizeCountryCode(form.country_of_residence),
    incorporation_country: normalizeCountryCode(form.incorporation_country),
    primary_origin_country: normalizeCountryCode(form.primary_origin_country),
    primary_destination_country: normalizeCountryCode(form.primary_destination_country),
    expected_monthly_transactions:
      form.expected_monthly_transactions === ""
        ? undefined
        : Number(form.expected_monthly_transactions),
  });
}

export function buildAddressPayload(form: AddressForm) {
  return compactPayload({
    ...form,
    country: normalizeCountryCode(form.country),
  });
}

