import {
  accelerationFigure,
  figureText,
  mileageFigure,
  powerFigure,
  topSpeedFigure,
} from "@/lib/vehicles/figures";
import type { Vehicle } from "@/types";

// Full specification list for a vehicle page.
export function VehicleSpecs({ vehicle }: { vehicle: Vehicle }) {
  const rows: [label: string, value: string | null][] = [
    ["Engine", vehicle.engine],
    ["Power", figureText(powerFigure(vehicle))],
    ["Torque", vehicle.torqueNm ? `${vehicle.torqueNm} Nm` : null],
    ["0–100 km/h", figureText(accelerationFigure(vehicle))],
    ["Top speed", figureText(topSpeedFigure(vehicle))],
    ["Transmission", vehicle.transmissionDetail],
    ["Drivetrain", vehicle.drivetrain],
    ["Fuel type", vehicle.fuelType],
    ["Body type", vehicle.bodyType],
    ["Model year", String(vehicle.year)],
    ["Mileage", figureText(mileageFigure(vehicle))],
    ["Exterior colour", vehicle.exteriorColor],
  ];

  return (
    <div>
      {!vehicle.specsVerified && (
        <p className="border-gold/40 text-gold mb-6 inline-block border px-3 py-1.5 text-[0.65rem] font-semibold tracking-[0.18em] uppercase">
          Demonstration specifications · not verified
        </p>
      )}
      <dl className="border-ivory/10 grid border-t sm:grid-cols-2 sm:gap-x-12">
        {rows
          .filter(([, value]) => value !== null && value !== "")
          .map(([label, value]) => (
            <div
              key={label}
              className="border-ivory/10 flex items-baseline justify-between gap-6 border-b py-4"
            >
              <dt className="text-muted shrink-0 text-xs tracking-[0.14em] uppercase">
                {label}
              </dt>
              <dd className="text-ivory text-right text-sm">{value}</dd>
            </div>
          ))}
      </dl>
      <p className="text-muted/80 mt-5 text-xs leading-relaxed">
        {vehicle.specsVerified
          ? "Figures checked against the manufacturer's published data."
          : "Indicative figures for this model line, shown for demonstration. They have not been checked against the manufacturer's official data and may differ by market, model year and options."}{" "}
        Mileage is illustrative. Always confirm specifications with the
        manufacturer.
      </p>
    </div>
  );
}
