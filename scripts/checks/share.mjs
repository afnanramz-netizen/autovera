/*
  Tests the share link and photo mode, without a browser or a database.

      npm run check:share

  Two things leave the site as pictures of a car: the card a chat app shows
  when a configured car's link is posted, and the photo the 3D view saves.
  Both must name what they show truthfully and carry the 3D model's credit,
  because the models' licences (CC BY, CC BY-SA) ask for it wherever a model
  is shown. These checks run on every car that has a Configurator.
*/
import "../db/ts-alias.mjs";

const { vehicleModels } = await import("../../src/lib/data/vehicle-models.ts");
const share = await import("../../src/lib/share/configuration.ts");
const photo = await import("../../src/lib/photo/compose.ts");
const { studioFor } =
  await import("../../src/lib/configurator/studio-route.ts");
const { allOptions } = await import("../../src/lib/configurator/options.ts");

const {
  shareCardFor,
  shareTitle,
  shareDescription,
  cardPath,
  configuratorPath,
} = share;
const { creditLines, wrapText, photoFileName } = photo;

let failures = 0;
let count = 0;
function check(label, ok, detail = "") {
  count += 1;
  if (!ok) failures += 1;
  console.log(
    `  ${ok ? "ok  " : "FAIL"}  ${label}${!ok && detail ? ` (${detail})` : ""}`,
  );
}

const slugs = Object.keys(vehicleModels).filter((slug) => studioFor(slug));
console.log(`\nCars with a Configurator: ${slugs.join(", ")}`);
check("at least one car has a Configurator", slugs.length > 0);

/* A character is about 8 pixels wide: enough to test the wrapping. */
const measure = (text) => text.length * 8;

for (const slug of slugs) {
  console.log(`\n${slug}`);
  const studio = studioFor(slug);
  const options = allOptions(studio.catalogue);
  const paintOption = options.find((option) => option.id === "paint");
  const other = paintOption.choices.find((choice) => !choice.original);

  const plain = shareCardFor(slug, "");
  check(
    "a link with no choices describes the original car",
    !!plain && !plain.changed && !plain.found,
  );
  check(
    "the original car's summary says so",
    plain.summary === "Original configuration",
  );
  check(
    "the card has one line per option the car offers",
    plain.lines.length === options.length,
  );

  const chosen = shareCardFor(slug, `paint=${other.id}`);
  check("a chosen colour is found in the link", chosen.found && chosen.changed);
  check(
    "the card names the chosen colour",
    chosen.paint.label === other.label,
    chosen.paint.label,
  );
  check(
    "the card's colour is the choice's own",
    chosen.paint.hex === other.swatch,
  );
  check(
    "the title names the model and the colour",
    shareTitle(chosen) === `${chosen.modelName} in ${other.label}`,
    shareTitle(chosen),
  );
  check(
    "the title of the original car names no colour",
    shareTitle(plain) === `${plain.modelName} · 3D Configurator`,
  );

  const description = shareDescription(chosen);
  check(
    "the description says the colours are demonstrations",
    /demonstration colours/i.test(description),
  );
  check(
    "the description names the 3D model's author and licence",
    description.includes(chosen.credit.author) &&
      description.includes(chosen.credit.license),
  );

  check(
    "a link with a choice the car does not have is not an error",
    !!shareCardFor(slug, "paint=not-a-colour&wheels=nope"),
  );
  check(
    "such a choice is not shown",
    shareCardFor(slug, "paint=not-a-colour").paint.label === plain.paint.label,
  );
  check(
    "a link made from the card's query gives the same card",
    JSON.stringify(shareCardFor(slug, chosen.query)) === JSON.stringify(chosen),
  );
  check(
    "the picture and page addresses carry the same choices",
    cardPath(slug, chosen.query) ===
      `/configurator/${slug}/card?${chosen.query}` &&
      configuratorPath(slug, chosen.query) ===
        `/configurator/${slug}?${chosen.query}`,
  );
  check(
    "the card's text is never longer than a chat app shows",
    chosen.lines.every(
      (line) => line.label.length < 40 && line.value.length < 40,
    ),
  );

  // The credit: complete, and the same on the card as on the photo.
  const credit = chosen.credit;
  check(
    "the credit names title, author, licence and source",
    [credit.title, credit.author, credit.license, credit.sourceUrl].every(
      (part) => part && part.length > 2,
    ),
  );
  check("the credit says what was changed", credit.changes.length > 20);
  check(
    "the licence is the model's own",
    credit.license === vehicleModels[slug].credit.license,
  );

  const lines = creditLines(credit);
  const text = lines.join("\n");
  check(
    "the photo credit names the title and the author",
    text.includes(credit.title) && text.includes(credit.author),
  );
  check("the photo credit names the licence", text.includes(credit.license));
  check(
    "the photo credit says where the model came from",
    text.includes(credit.sourceUrl.replace(/^https?:\/\//, "")),
  );
  check("the photo credit lists the changes", text.includes(credit.changes));
  check(
    "the photo says it is a demonstration site",
    /demonstration site/i.test(text),
  );
  check(
    credit.shareAlike
      ? "a share-alike model's photo says pictures are to be shared under the same licence"
      : "a model that is not share-alike does not claim it is",
    /share-alike/i.test(text) === credit.shareAlike,
  );

  const wrapped = lines.flatMap((line) => wrapText(measure, line, 700));
  check(
    "every credit line fits the photo's width",
    wrapped.every((line) => measure(line) <= 700),
  );
  check(
    "wrapping loses no words",
    wrapped.join(" ").replace(/\s+/g, "") === text.replace(/\s+/g, ""),
  );
}

console.log("\nA car that does not exist, or has no Configurator");
check(
  "an unknown car has no card",
  shareCardFor("not-a-car", "paint=x") === null,
);

console.log("\nText helpers of photo mode");
check(
  "a short text is one line",
  wrapText(measure, "Hello world", 200).length === 1,
);
check(
  "a long text is broken at spaces",
  wrapText(measure, "aaa bbb ccc ddd", 64).join("|") === "aaa bbb|ccc ddd",
);
{
  const address =
    "sketchfab.com/3d-models/free-porsche-911-carrera-4s-d01b254483794de3819786d93e0e1ebf";
  const lines = wrapText(measure, address, 200);
  check(
    "a web address with no spaces is broken inside, not cut off",
    lines.length > 1 &&
      lines.join("") === address &&
      lines.every((l) => measure(l) <= 200),
  );
}
check("an empty text is no lines", wrapText(measure, "", 100).length === 0);
check(
  "a width smaller than a letter still ends",
  wrapText(measure, "abc", 1).join("") === "abc",
);
check(
  "the file name is plain and safe",
  photoFileName("Porsche 911 Carrera 4S") ===
    "autovera-porsche-911-carrera-4s.png",
);
check(
  "accents and symbols are removed from the file name",
  photoFileName("Lamborghini Huracán coupé / “GT”") ===
    "autovera-lamborghini-huracan-coupe-gt.png",
  photoFileName("Lamborghini Huracán coupé / “GT”"),
);
check(
  "an empty name still gives a file name",
  photoFileName("???") === "autovera-car.png",
);

console.log(
  failures === 0
    ? `\nAll ${count} share checks passed.\n`
    : `\n${failures} of ${count} share checks FAILED.\n`,
);
process.exit(failures === 0 ? 0 : 1);
