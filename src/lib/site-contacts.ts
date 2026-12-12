export const DEFAULT_SITE_CONTACTS = {
  phone: "+37360606223",
  whatsapp: "37360606223",
  telegram: "https://t.me/+37360606223",
  address: "Chișinău MD, Strada Igor Vieru 3, MD-2075, 1, Молдова",
  hours: "",
} as const;

export type SiteContacts = {
  phone: string;
  whatsapp: string;
  telegram: string;
  address: string;
  hours: string;
};

export function getSiteContacts(value: unknown): SiteContacts {
  const saved = value && typeof value === "object" && !Array.isArray(value)
    ? value as Partial<Record<keyof SiteContacts, unknown>>
    : {};

  return {
    phone: typeof saved.phone === "string" && saved.phone.trim() ? saved.phone : DEFAULT_SITE_CONTACTS.phone,
    whatsapp: typeof saved.whatsapp === "string" && saved.whatsapp.trim() ? saved.whatsapp : DEFAULT_SITE_CONTACTS.whatsapp,
    telegram: typeof saved.telegram === "string" && saved.telegram.trim() ? saved.telegram : DEFAULT_SITE_CONTACTS.telegram,
    address: typeof saved.address === "string" && saved.address.trim() ? saved.address : DEFAULT_SITE_CONTACTS.address,
    hours: typeof saved.hours === "string" ? saved.hours : DEFAULT_SITE_CONTACTS.hours,
  };
}
