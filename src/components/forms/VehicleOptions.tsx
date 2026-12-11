import type { VehicleChoice } from "@/lib/vehicles/choices";

/** The collection as choices for a <select>, grouped by make. */
export function VehicleOptions({ choices }: { choices: VehicleChoice[] }) {
  const makes = [...new Set(choices.map((choice) => choice.make))];
  return makes.map((make) => (
    <optgroup key={make} label={make}>
      {choices
        .filter((choice) => choice.make === make)
        .map((choice) => (
          <option key={choice.slug} value={choice.slug}>
            {choice.name}
          </option>
        ))}
    </optgroup>
  ));
}
