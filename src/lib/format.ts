const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat("en-US");

export function formatPrice(value: number) {
  return priceFormatter.format(value);
}

export function formatNumber(value: number) {
  return numberFormatter.format(value);
}

export function formatMileage(km: number) {
  return `${numberFormatter.format(km)} km`;
}

/** A file size as the site writes it: 1910748 -> "1.8 MB". */
export function formatFileSize(bytes: number) {
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

/** "Mild Hybrid" -> "mild-hybrid". Used for URL values. */
export function slugify(value: string) {
  return value.toLowerCase().trim().replace(/\s+/g, "-");
}

/** Lower-cases and removes accents so "huracan" finds "Huracán". */
export function normalizeText(value: string) {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
