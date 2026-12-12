import { formatNumber } from "@/lib/format";
import type { Vehicle } from "@/types";

/*
  How a listing's key figures are written.

  Every built-in listing has all of them. A listing added in the Admin Command
  Center may leave one empty, and then a page says so with a dash: it never
  shows 0 hp or a 0-second sprint in its place.
*/

/** What stands where a figure was not given. */
export const NOT_LISTED = "—";

/** A figure split into its number and its unit, for the big stat panels. */
export type Figure = { value: string; unit: string };

const none: Figure = { value: NOT_LISTED, unit: "" };

export const powerFigure = (vehicle: Vehicle): Figure =>
  vehicle.powerHp == null
    ? none
    : { value: String(vehicle.powerHp), unit: "hp" };

export const accelerationFigure = (vehicle: Vehicle): Figure =>
  vehicle.zeroToHundred == null
    ? none
    : { value: vehicle.zeroToHundred.toFixed(1), unit: "s" };

export const topSpeedFigure = (vehicle: Vehicle): Figure =>
  vehicle.topSpeedKmh == null
    ? none
    : { value: String(vehicle.topSpeedKmh), unit: "km/h" };

export const mileageFigure = (vehicle: Vehicle): Figure =>
  vehicle.mileageKm == null
    ? none
    : { value: formatNumber(vehicle.mileageKm), unit: "km" };

/** "518 hp", or a dash. */
export const figureText = (figure: Figure) =>
  figure.unit ? `${figure.value} ${figure.unit}` : figure.value;

/** A listing's short reference, shown as "Ref. …" on its page. */
export function vehicleRef(vehicle: Vehicle) {
  // The built-in listings have short ids ("atv-001"). A listing added in the
  // admin pages is known by its database id, of which the start is enough.
  return (
    vehicle.id.length > 12 ? vehicle.id.slice(0, 8) : vehicle.id
  ).toUpperCase();
}
