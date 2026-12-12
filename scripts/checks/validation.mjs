/*
  Tests the rules that guard every form, without a browser or a database.

      npm run check:forms

  These are the same rules the server actions apply (src/lib/validation).
  Each line feeds a rule something it must accept or something it must
  refuse, and says whether it did.
*/
import "../db/ts-alias.mjs";

const { safeNextPath } = await import("../../src/lib/validation/fields.ts");
const { signInSchema, signUpSchema, newPasswordSchema, emailOnlySchema } =
  await import("../../src/lib/validation/auth.ts");
const {
  profileSchema,
  sniffImage,
  wishlistItemSchema,
  saveConfigurationSchema,
  deleteConfigurationSchema,
  accountSyncSchema,
  AVATAR_MAX_BYTES,
} = await import("../../src/lib/validation/account.ts");
const { enquirySchema, testDriveSchema, testDriveWindow } =
  await import("../../src/lib/validation/requests.ts");
const {
  rowIdSchema,
  renameConfigurationSchema,
  changePasswordSchema,
  deletionRequestSchema,
  pageNumber,
} = await import("../../src/lib/validation/dashboard.ts");

const admin = await import("../../src/lib/validation/admin.ts");
const { fillSeries, bucketStart, bucketLabel, rangeWindow } =
  await import("../../src/lib/admin/series.ts");
const { parseLines, mergeSpecifications, formToColumns, emptyVehicleForm } =
  await import("../../src/lib/admin/vehicle-form.ts");
const { rowToVehicle, rowsToCatalogue } =
  await import("../../src/lib/catalogue/map.ts");
const figures = await import("../../src/lib/vehicles/figures.ts");
const { vehicles: codeVehicles } =
  await import("../../src/lib/data/vehicles.ts");
const { siteIdOf, isDatabaseId } =
  await import("../../src/lib/catalogue/site-id.ts");

let failures = 0;
let count = 0;
function check(label, ok) {
  count += 1;
  if (!ok) failures += 1;
  console.log(`  ${ok ? "ok  " : "FAIL"}  ${label}`);
}
const accepts = (schema, value) => schema.safeParse(value).success;
const refuses = (schema, value) => !schema.safeParse(value).success;

console.log("\nSigning in and signing up");
const account = {
  fullName: "Test Visitor",
  email: "visitor@example.com",
  password: "correct-horse-7",
  confirmPassword: "correct-horse-7",
};
check("a complete sign-up is accepted", accepts(signUpSchema, account));
check(
  "an address that is not an email is refused",
  refuses(signUpSchema, { ...account, email: "not-an-email" }),
);
check(
  "an empty email is refused",
  refuses(signInSchema, { email: "", password: "x" }),
);
check(
  "an empty password is refused",
  refuses(signInSchema, { email: "a@b.co", password: "" }),
);
check(
  "a password of 7 characters is refused",
  refuses(signUpSchema, {
    ...account,
    password: "abc1234",
    confirmPassword: "abc1234",
  }),
);
check(
  "a password with no number is refused",
  refuses(signUpSchema, {
    ...account,
    password: "onlyletters",
    confirmPassword: "onlyletters",
  }),
);
check(
  "a password with no letter is refused",
  refuses(signUpSchema, {
    ...account,
    password: "1234567890",
    confirmPassword: "1234567890",
  }),
);
check(
  "a password over 72 characters is refused",
  refuses(newPasswordSchema, {
    password: `a1${"x".repeat(80)}`,
    confirmPassword: `a1${"x".repeat(80)}`,
  }),
);
check(
  "two different passwords are refused",
  refuses(signUpSchema, { ...account, confirmPassword: "something-else-7" }),
);
check(
  "a one-letter name is refused",
  refuses(signUpSchema, { ...account, fullName: "A" }),
);
check(
  "a name of 121 characters is refused",
  refuses(signUpSchema, { ...account, fullName: "a".repeat(121) }),
);
check(
  "a role sent with a sign-up is thrown away",
  !(
    "role" in (signUpSchema.safeParse({ ...account, role: "admin" }).data ?? {})
  ),
);
check(
  "a reset request needs a real address",
  refuses(emailOnlySchema, { email: "x@" }),
);
check(
  "a value that is not text is refused",
  refuses(signInSchema, { email: { $ne: "" }, password: ["a"] }),
);

console.log("\nWhere to go after signing in");
check(
  "a page on this site is kept",
  safeNextPath("/contact?vehicle=ferrari-488-gtb") ===
    "/contact?vehicle=ferrari-488-gtb",
);
check(
  "another website is replaced",
  safeNextPath("https://evil.example/") === "/account",
);
check(
  '"//evil.example" is replaced',
  safeNextPath("//evil.example") === "/account",
);
check(
  '"/\\\\evil.example" is replaced',
  safeNextPath("/\\evil.example") === "/account",
);
check(
  "a javascript: address is replaced",
  safeNextPath("javascript:alert(1)") === "/account",
);
check(
  "a path with a hidden line break is replaced",
  safeNextPath("/account\n//evil.example") === "/account",
);
check(
  "the sign-in machinery is never a destination",
  safeNextPath("/auth/confirm?next=/x") === "/account",
);
check(
  "something that is not text is replaced",
  safeNextPath(["/x"]) === "/account" && safeNextPath(null) === "/account",
);

console.log("\nProfiles");
check(
  "a name and telephone are accepted",
  accepts(profileSchema, {
    fullName: "Test Visitor",
    phone: "+44 20 0000 0000",
  }),
);
check(
  "the telephone may be left empty",
  accepts(profileSchema, { fullName: "Test Visitor", phone: "" }),
);
check(
  "letters in a telephone number are refused",
  refuses(profileSchema, { fullName: "Test Visitor", phone: "call me" }),
);
check(
  "a role or email sent with a profile is thrown away",
  (() => {
    const data =
      profileSchema.safeParse({
        fullName: "Test Visitor",
        phone: "",
        role: "admin",
        email: "x@y.zz",
        id: "1",
      }).data ?? {};
    return !("role" in data) && !("email" in data) && !("id" in data);
  })(),
);

console.log("\nProfile pictures");
const bytes = (...values) =>
  Uint8Array.from([...values, ...new Array(16).fill(0)]);
check(
  "a JPEG is recognised",
  sniffImage(bytes(0xff, 0xd8, 0xff, 0xe0))?.mime === "image/jpeg",
);
check(
  "a PNG is recognised",
  sniffImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))?.mime ===
    "image/png",
);
check(
  "a WebP is recognised",
  sniffImage(
    Uint8Array.from(
      [..."RIFF"]
        .map((c) => c.charCodeAt(0))
        .concat(
          [0, 0, 0, 0],
          [..."WEBP"].map((c) => c.charCodeAt(0)),
        ),
    ),
  )?.mime === "image/webp",
);
check(
  "a web page renamed to .png is refused",
  sniffImage(
    new TextEncoder().encode("<html><script>alert(1)</script></html>"),
  ) === null,
);
check(
  "an SVG (which can carry scripts) is refused",
  sniffImage(
    new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>',
    ),
  ) === null,
);
check(
  "a GIF is refused",
  sniffImage(new TextEncoder().encode("GIF89a..............")) === null,
);
check(
  "a program file is refused",
  sniffImage(bytes(0x4d, 0x5a, 0x90, 0x00)) === null,
);
check("an empty file is refused", sniffImage(new Uint8Array(0)) === null);
check("the size limit is 2 MB", AVATAR_MAX_BYTES === 2 * 1024 * 1024);

console.log("\nWishlist and saved configurations");
check(
  "a listing id is accepted",
  accepts(wishlistItemSchema, { vehicleId: "atv-001", saved: true }),
);
check(
  "an id carrying SQL is refused",
  refuses(wishlistItemSchema, {
    vehicleId: "atv-001'; drop table wishlists;--",
    saved: true,
  }),
);
check(
  "a user id sent with a wishlist change is thrown away",
  !(
    "user_id" in
    (wishlistItemSchema.safeParse({
      vehicleId: "atv-001",
      saved: true,
      user_id: "someone-else",
    }).data ?? {})
  ),
);
check(
  "a configuration is accepted",
  accepts(saveConfigurationSchema, {
    vehicleSlug: "porsche-911-gt3-rs",
    name: "Weekend",
    selection: { paint: "midnight-blue" },
  }),
);
check(
  "a configuration with no name is refused",
  refuses(saveConfigurationSchema, {
    vehicleSlug: "porsche-911-gt3-rs",
    name: "   ",
    selection: {},
  }),
);
check(
  "a name over 60 characters is refused",
  refuses(saveConfigurationSchema, {
    vehicleSlug: "porsche-911-gt3-rs",
    name: "n".repeat(61),
    selection: {},
  }),
);
check(
  "choices that are not text are refused",
  refuses(saveConfigurationSchema, {
    vehicleSlug: "porsche-911-gt3-rs",
    name: "X",
    selection: { paint: { nested: true } },
  }),
);
check(
  "an oversized set of choices is refused",
  refuses(saveConfigurationSchema, {
    vehicleSlug: "porsche-911-gt3-rs",
    name: "X",
    selection: Object.fromEntries(
      Array.from({ length: 41 }, (_, i) => [`o${i}`, "v"]),
    ),
  }),
);
check(
  "deleting needs a real id",
  refuses(deleteConfigurationSchema, { id: "1 or 1=1" }),
);
check(
  "a sign-in hand-over of 201 wishlist items is refused",
  refuses(accountSyncSchema, {
    wishlist: Array.from({ length: 201 }, () => "atv-001"),
    configurations: [],
  }),
);

console.log("\nEnquiries");
const enquiry = {
  vehicle: "",
  name: "Test Visitor",
  email: "visitor@example.com",
  phone: "",
  message: "Is this car still available?",
};
check("a general enquiry is accepted", accepts(enquirySchema, enquiry));
check(
  "a message of 9 characters is refused",
  refuses(enquirySchema, { ...enquiry, message: "Too short" }),
);
check(
  "a message of 2,001 characters is refused",
  refuses(enquirySchema, { ...enquiry, message: "m".repeat(2001) }),
);
check(
  "a message of only spaces is refused",
  refuses(enquirySchema, { ...enquiry, message: " ".repeat(50) }),
);
check(
  "a status sent with an enquiry is thrown away",
  !(
    "status" in
    (enquirySchema.safeParse({ ...enquiry, status: "answered" }).data ?? {})
  ),
);

console.log("\nTest drives");
const { first } = testDriveWindow();
const drive = {
  vehicle: "porsche-911-gt3-rs",
  date: first,
  time: "10:00",
  name: "Test Visitor",
  phone: "+44 20 0000 0000",
};
check("a complete request is accepted", accepts(testDriveSchema, drive));
check(
  "no vehicle is refused",
  refuses(testDriveSchema, { ...drive, vehicle: "" }),
);
check(
  "a date that does not exist is refused",
  refuses(testDriveSchema, { ...drive, date: "2027-02-31" }),
);
check(
  "a date in another format is refused",
  refuses(testDriveSchema, { ...drive, date: "31/12/2027" }),
);
check(
  "a time that is not offered is refused",
  refuses(testDriveSchema, { ...drive, time: "03:15" }),
);
check(
  "no telephone is refused",
  refuses(testDriveSchema, { ...drive, phone: "" }),
);
check(
  "the first day offered is two days ahead",
  (() => {
    const day = new Date();
    day.setDate(day.getDate() + 2);
    return first.endsWith(String(day.getDate()).padStart(2, "0"));
  })(),
);

console.log("\nThe customer dashboard");
const rowId = "0b6f6c0e-5d0c-4a52-9d6c-3d1f3a7c9e11";
check("a row's id is accepted", accepts(rowIdSchema, { id: rowId }));
check(
  "something that is not an id is refused",
  refuses(rowIdSchema, { id: "1 or 1=1" }),
);
check("a missing id is refused", refuses(rowIdSchema, {}));
check(
  "a new name for a configuration is accepted",
  accepts(renameConfigurationSchema, { id: rowId, name: "Weekend car" }),
);
check(
  "an empty name is refused",
  refuses(renameConfigurationSchema, { id: rowId, name: "   " }),
);
check(
  "a name of 61 characters is refused",
  refuses(renameConfigurationSchema, { id: rowId, name: "x".repeat(61) }),
);
check(
  "spaces around a name are removed",
  renameConfigurationSchema.safeParse({ id: rowId, name: "  Weekend car  " })
    .data?.name === "Weekend car",
);
check(
  "a rename without a valid id is refused",
  refuses(renameConfigurationSchema, { id: "mine", name: "Weekend car" }),
);
const passwords = {
  currentPassword: "old-password-1",
  password: "new-password-2",
  confirmPassword: "new-password-2",
};
check(
  "a complete password change is accepted",
  accepts(changePasswordSchema, passwords),
);
check(
  "no current password is refused",
  refuses(changePasswordSchema, { ...passwords, currentPassword: "" }),
);
check(
  "a new password of 7 characters is refused",
  refuses(changePasswordSchema, {
    ...passwords,
    password: "short-1",
    confirmPassword: "short-1",
  }),
);
check(
  "two new passwords that differ are refused",
  refuses(changePasswordSchema, {
    ...passwords,
    confirmPassword: "new-password-3",
  }),
);
check(
  "the current password again as the new one is refused",
  refuses(changePasswordSchema, {
    currentPassword: "same-password-1",
    password: "same-password-1",
    confirmPassword: "same-password-1",
  }),
);
const deletion = { password: "old-password-1", reason: "", confirm: true };
check(
  "a deletion request with the box ticked is accepted",
  accepts(deletionRequestSchema, deletion),
);
check(
  "a deletion request without the tick is refused",
  refuses(deletionRequestSchema, { ...deletion, confirm: false }),
);
check(
  "a deletion request without the password is refused",
  refuses(deletionRequestSchema, { ...deletion, password: "" }),
);
check(
  "a reason of 501 characters is refused",
  refuses(deletionRequestSchema, { ...deletion, reason: "x".repeat(501) }),
);
check('"?page=3" is page 3', pageNumber("3") === 3);
check('"?page=0" becomes page 1', pageNumber("0") === 1);
check('"?page=-2" becomes page 1', pageNumber("-2") === 1);
check('"?page=abc" becomes page 1', pageNumber("abc") === 1);
check('"?page=2;drop" becomes page 1', pageNumber("2;drop") === 1);
check("no page at all is page 1", pageNumber(undefined) === 1);
check("a repeated page uses the first", pageNumber(["2", "9"]) === 2);

console.log("\nAdministrator: the vehicle form");
const uuid = "3f2b6c1e-8a4d-4c7e-9b1a-5d6e7f8a9b0c";
const uuid2 = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";
const car = {
  ...emptyVehicleForm(uuid),
  name: "911 GT3 RS",
  slug: "porsche-911-gt3-rs",
  year: "2023",
  price: "241,300",
  horsepower: "518",
  acceleration: "3.2",
};
check("a complete listing is accepted", accepts(admin.vehicleFormSchema, car));
check(
  "thousands commas in the price are accepted",
  accepts(admin.vehicleFormSchema, { ...car, price: "1,250,000.50" }),
);
check(
  "an empty brand is refused",
  refuses(admin.vehicleFormSchema, { ...car, brandId: "" }),
);
check(
  "a brand that is not an id is refused",
  refuses(admin.vehicleFormSchema, { ...car, brandId: "ferrari" }),
);
check(
  "an empty name is refused",
  refuses(admin.vehicleFormSchema, { ...car, name: "  " }),
);
check(
  "a web address with capitals is refused",
  refuses(admin.vehicleFormSchema, { ...car, slug: "Porsche-911" }),
);
check(
  "a web address with a slash is refused",
  refuses(admin.vehicleFormSchema, { ...car, slug: "porsche/911" }),
);
check(
  "a web address with a double dash is refused",
  refuses(admin.vehicleFormSchema, { ...car, slug: "porsche--911" }),
);
check(
  "a price of letters is refused",
  refuses(admin.vehicleFormSchema, { ...car, price: "cheap" }),
);
check(
  "a negative price is refused",
  refuses(admin.vehicleFormSchema, { ...car, price: "-5" }),
);
check(
  "a price with three decimals is refused",
  refuses(admin.vehicleFormSchema, { ...car, price: "10.123" }),
);
check(
  "an empty price is refused",
  refuses(admin.vehicleFormSchema, { ...car, price: "" }),
);
check(
  "a model year of 1700 is refused",
  refuses(admin.vehicleFormSchema, { ...car, year: "1700" }),
);
check(
  "a model year of 2023.5 is refused",
  refuses(admin.vehicleFormSchema, { ...car, year: "2023.5" }),
);
check(
  "power may be left empty",
  accepts(admin.vehicleFormSchema, { ...car, horsepower: "" }),
);
check(
  "power of 99999 is refused",
  refuses(admin.vehicleFormSchema, { ...car, horsepower: "99999" }),
);
check(
  "a 0-100 time of 0 is refused",
  refuses(admin.vehicleFormSchema, { ...car, acceleration: "0" }),
);
check(
  "a 0-100 time of 3.25 is accepted",
  accepts(admin.vehicleFormSchema, { ...car, acceleration: "3.25" }),
);
check(
  "an unknown category is refused",
  refuses(admin.vehicleFormSchema, { ...car, category: "tractors" }),
);
check(
  "an unknown availability is refused",
  refuses(admin.vehicleFormSchema, { ...car, availability: "Maybe" }),
);
check(
  '"Sold" is an accepted availability',
  accepts(admin.vehicleFormSchema, { ...car, availability: "Sold" }),
);
check(
  "an unknown fuel type is refused",
  refuses(admin.vehicleFormSchema, { ...car, fuelType: "Steam" }),
);
check(
  "a description of 5001 characters is refused",
  refuses(admin.vehicleFormSchema, { ...car, description: "x".repeat(5001) }),
);
check(
  "21 features are refused",
  refuses(admin.vehicleFormSchema, {
    ...car,
    features: Array.from({ length: 21 }, (_, i) => `f${i}`).join("\n"),
  }),
);
check(
  "a feature of 101 characters is refused",
  refuses(admin.vehicleFormSchema, { ...car, features: "x".repeat(101) }),
);
check(
  "an update needs the listing's id",
  refuses(admin.updateVehicleSchema, { ...car, id: "not-an-id" }) &&
    accepts(admin.updateVehicleSchema, { ...car, id: uuid }),
);
check(
  "an update never carries a new web address",
  !("slug" in admin.updateVehicleSchema.parse({ ...car, id: uuid })),
);
check(
  "slugify makes a clean address",
  admin.slugify("Porsche 911 GT3 RS!") === "porsche-911-gt3-rs",
);
check(
  "slugify drops accents",
  admin.slugify("Huracán Técnica") === "huracan-tecnica",
);
check("slugify of nothing is empty", admin.slugify("***") === "");

console.log("\nAdministrator: turning a form into the database's columns");
const columns = formToColumns(admin.vehicleFormSchema.parse(car));
check("the price becomes a number without commas", columns.price === 241300);
check("an empty torque becomes null", columns.torque === null);
check("the power becomes a number", columns.horsepower === 518);
check(
  "no column is a 3D model field",
  !Object.keys(columns).some(
    (key) => key.includes("model_3d") || key === "legacy_id" || key === "slug",
  ),
);
const kept = mergeSpecifications(
  {
    tagline: "old",
    future: { keep: true },
    highlights: { other: ["x"], design: ["old"] },
  },
  { ...car, tagline: "new", features: "A\n\n B " },
);
check(
  "the merged record keeps facts the form does not show",
  JSON.stringify(kept.future) === '{"keep":true}',
);
check("the merged record takes the new tagline", kept.tagline === "new");
check(
  "features are one per line, trimmed, without empties",
  JSON.stringify(kept.features) === '["A","B"]',
);
check(
  "highlights the form does not show are kept",
  JSON.stringify(kept.highlights.other) === '["x"]',
);
check(
  "lines are split and trimmed",
  JSON.stringify(parseLines(" a \n\n b")) === '["a","b"]',
);

console.log("\nAdministrator: photographs");
const ok_path = `${uuid}/${uuid2}.jpg`;
check(
  "a photograph path is accepted",
  accepts(admin.addImageSchema, {
    vehicleId: uuid,
    path: ok_path,
    alt: "Front",
  }),
);
check(
  "a path that climbs out of the folder is refused",
  refuses(admin.addImageSchema, {
    vehicleId: uuid,
    path: `${uuid}/../${uuid2}.jpg`,
    alt: "",
  }),
);
check(
  "a path in another listing's folder is refused",
  refuses(admin.addImageSchema, { vehicleId: uuid2, path: ok_path, alt: "" }),
);
check(
  "a path to a .svg is refused",
  refuses(admin.addImageSchema, {
    vehicleId: uuid,
    path: `${uuid}/${uuid2}.svg`,
    alt: "",
  }),
);
check(
  "a path to a .html is refused",
  refuses(admin.addImageSchema, {
    vehicleId: uuid,
    path: `${uuid}/${uuid2}.html`,
    alt: "",
  }),
);
check(
  "a description of 301 characters is refused",
  refuses(admin.addImageSchema, {
    vehicleId: uuid,
    path: ok_path,
    alt: "x".repeat(301),
  }),
);
check(
  "re-ordering needs at least one picture",
  refuses(admin.imageOrderSchema, { vehicleId: uuid, ids: [] }),
);
check(
  "re-ordering with 25 pictures is refused",
  refuses(admin.imageOrderSchema, {
    vehicleId: uuid,
    ids: Array.from({ length: 25 }, () => uuid2),
  }),
);
check(
  "re-ordering with a bad id is refused",
  refuses(admin.imageOrderSchema, { vehicleId: uuid, ids: ["x"] }),
);

console.log("\nAdministrator: enquiries, requests and preferences");
check(
  "an enquiry status that exists is accepted",
  accepts(admin.enquiryStatusSchema, { id: uuid, status: "in_progress" }),
);
check(
  'an invented enquiry status ("contacted") is refused',
  refuses(admin.enquiryStatusSchema, { id: uuid, status: "contacted" }),
);
check(
  "a booking status that exists is accepted",
  accepts(admin.bookingStatusSchema, { id: uuid, status: "confirmed" }),
);
check(
  'an invented booking status ("approved") is refused',
  refuses(admin.bookingStatusSchema, { id: uuid, status: "approved" }),
);
check(
  "an empty reply is refused",
  refuses(admin.enquiryReplySchema, { id: uuid, response: "   " }),
);
check(
  "a reply of 4001 characters is refused",
  refuses(admin.enquiryReplySchema, { id: uuid, response: "x".repeat(4001) }),
);
check(
  "a reply is accepted",
  accepts(admin.enquiryReplySchema, { id: uuid, response: "Thank you." }),
);
check(
  "an empty note is refused",
  refuses(admin.enquiryNoteSchema, { id: uuid, note: "" }),
);
check(
  "a note of 2001 characters is refused",
  refuses(admin.enquiryNoteSchema, { id: uuid, note: "x".repeat(2001) }),
);
check(
  "preferences are accepted",
  accepts(admin.preferencesSchema, {
    pageSize: 20,
    analyticsRange: "90d",
    vehicleView: "grid",
  }),
);
check(
  "a page size of 1000 is refused",
  refuses(admin.preferencesSchema, {
    pageSize: 1000,
    analyticsRange: "90d",
    vehicleView: "grid",
  }),
);
check(
  "an unknown range is refused",
  refuses(admin.preferencesSchema, {
    pageSize: 20,
    analyticsRange: "forever",
    vehicleView: "grid",
  }),
);
check(
  "a new brand needs a name",
  refuses(admin.brandSchema, { name: " " }) &&
    accepts(admin.brandSchema, { name: "Maserati" }),
);
check(
  "a brand of only symbols is refused",
  refuses(admin.brandSchema, { name: "***" }),
);
check(
  "availability changes need a real id",
  refuses(admin.availabilitySchema, { id: "x", availability: "Sold" }),
);
check(
  "an id of the wrong shape is refused",
  refuses(admin.idSchema, { id: "1; drop table vehicles" }),
);

console.log("\nAdministrator: the address bar");
check(
  "a search keeps words and numbers and tidies spaces",
  admin.searchTerm("  Porsche   911  ") === "Porsche 911",
);
check(
  "a search drops filter punctuation",
  !/[(),%*\\"]/.test(admin.searchTerm('a(b),c%d*e\\f"g')),
);
check(
  "a search is cut at 80 characters",
  admin.searchTerm("x".repeat(200)).length === 80,
);
check(
  "a search that is not text is empty",
  admin.searchTerm(["a"]) === "" && admin.searchTerm(undefined) === "",
);
check(
  "LIKE wildcards are made literal",
  admin.escapeLike("50%_off\\") === "50\\%\\_off\\\\",
);
const vq = admin.parseVehicleQuery({
  q: "gt3",
  brand: uuid,
  category: "supercars",
  availability: "Sold",
  min: "1,000",
  max: "9x",
  sort: "price_desc",
  page: "3",
  featured: "1",
});
check(
  "a vehicle query keeps what is valid",
  vq.q === "gt3" &&
    vq.brand === uuid &&
    vq.category === "supercars" &&
    vq.availability === "Sold" &&
    vq.sort === "price_desc" &&
    vq.page === 3 &&
    vq.featured === true,
);
check("a price with a comma in the address is read", vq.minPrice === "1000");
check("a price with a letter in it is dropped", vq.maxPrice === "");
const bad = admin.parseVehicleQuery({
  brand: "x",
  category: "tractors",
  availability: "Maybe",
  sort: "random",
  page: "-1",
});
check(
  "a vehicle query drops what is not valid",
  bad.brand === "" &&
    bad.category === "" &&
    bad.availability === "" &&
    bad.sort === "newest" &&
    bad.page === 1,
);
check(
  "customers default to the customer list",
  admin.parseCustomerQuery({}).role === "customer",
);
check(
  "an unknown customer role falls back",
  admin.parseCustomerQuery({ role: "owner" }).role === "customer",
);
check(
  "an unknown enquiry status filter is dropped",
  admin.parseEnquiryQuery({ status: "x" }).status === "",
);
check(
  "an unknown booking filter is dropped",
  admin.parseBookingQuery({ when: "tomorrow", status: "x" }).when === "" &&
    admin.parseBookingQuery({ when: "upcoming" }).when === "upcoming",
);
check(
  "an unknown activity action is dropped",
  admin.parseActivityQuery({ action: "x", admin: "y" }).action === "",
);
check(
  "an unknown range falls back to the default",
  admin.parseRange({ range: "x" }) === "90d" &&
    admin.parseRange({ range: "30d" }) === "30d" &&
    admin.parseRange({}, "12m") === "12m",
);

console.log("\nAdministrator: chart dates");
const monday = new Date("2026-12-09T15:00:00Z"); // a Wednesday
check(
  "a week starts on its Monday",
  bucketStart(monday, "week").toISOString().slice(0, 10) === "2026-12-07",
);
check(
  "a month starts on the 1st",
  bucketStart(monday, "month").toISOString().slice(0, 10) === "2026-12-01",
);
const filled = fillSeries(
  [{ day: "2026-11-30", n: 4 }],
  new Date("2026-11-16T00:00:00Z"),
  "week",
  monday,
);
check(
  "every week is present, quiet ones as zero",
  filled.length === 4 && filled.map((point) => point.n).join(",") === "0,0,4,0",
);
check(
  "the first week is the Monday of the range's start",
  filled[0].day === "2026-11-16" && filled[3].day === "2026-12-07",
);
check(
  "two counts on one day are added",
  fillSeries(
    [
      { day: "2026-12-07", n: 1 },
      { day: "2026-12-07", n: 2 },
    ],
    new Date("2026-12-07T00:00:00Z"),
    "week",
    monday,
  )[0].n === 3,
);
check(
  "a range of 30 days starts 29 days back",
  rangeWindow("30d", monday).since.toISOString().slice(0, 10) ===
    "2026-11-10" && rangeWindow("30d", monday).bucket === "day",
);
check(
  "12 months group by month and all time has no start",
  rangeWindow("12m", monday).bucket === "month" &&
    rangeWindow("all", monday).since === null,
);
check(
  "chart labels use fixed month names",
  bucketLabel("2026-09-21", "week") === "21 Sep" &&
    bucketLabel("2026-09-01", "month") === "Sep 26",
);

console.log("\nWhat the public pages read");
{
  const cars = codeVehicles;
  const bySlug = new Map(cars.map((car) => [car.slug, car]));
  const photo = (n = 1) => ({
    image_url: `https://images.unsplash.com/photo-${n}?auto=format`,
    alt_text: `Photo ${n}`,
    display_order: n,
  });
  // A row as an administrator's new listing arrives: no short id, a database
  // id, no 3D model, and whatever the form left empty is empty.
  const added = (extra = {}) => ({
    id: "5b7c0e0e-3d8f-4f36-9a1d-0c2a8a1d9f10",
    slug: "bentley-new-listing",
    name: "Continental Test",
    legacy_id: null,
    model_year: 2024,
    price: "185000.00",
    description: "",
    specifications: {},
    category: "luxury-suvs",
    fuel_type: "Petrol",
    transmission: "Automatic",
    body_type: "Coupe",
    horsepower: null,
    torque: null,
    top_speed: null,
    acceleration: null,
    availability_status: "Available",
    featured: false,
    specs_verified: false,
    created_at: "2026-12-01T10:00:00.000Z",
    brands: { name: "Bentley", slug: "bentley" },
    vehicle_images: [photo(2), photo(1)],
    ...extra,
  });

  const one = rowToVehicle(added(), bySlug);
  const car = one.vehicle;
  check("a listing added by an administrator is drawn", Boolean(car));
  check(
    "it is known by its database id, not a short id",
    car?.id === "5b7c0e0e-3d8f-4f36-9a1d-0c2a8a1d9f10" &&
      siteIdOf({ id: "uuid-1", legacy_id: null }) === "uuid-1" &&
      siteIdOf({ id: "uuid-1", legacy_id: "atv-001" }) === "atv-001" &&
      isDatabaseId("5b7c0e0e-3d8f-4f36-9a1d-0c2a8a1d9f10") &&
      !isDatabaseId("atv-001") &&
      !isDatabaseId("porsche-911-gt3-rs"),
  );
  check(
    "its price arrives as a number even though the database sends text",
    car?.price === 185000,
  );
  check("it has no 3D model, whatever its name", car?.model3d === null);
  check(
    "pictures follow their order, not the order they arrived in",
    car?.images.map((image) => image.alt).join() === "Photo 1,Photo 2",
  );
  check(
    "details it does not have stay empty or unlisted, never zero",
    car?.powerHp === null &&
      car?.zeroToHundred === null &&
      car?.topSpeedKmh === null &&
      car?.mileageKm === null &&
      car?.torqueNm === undefined &&
      car?.tagline === "" &&
      car?.features.length === 0 &&
      car?.highlights.design.length === 0,
  );
  check(
    "the pages print a dash for a missing figure",
    figures.figureText(figures.powerFigure(car)) === "—" &&
      figures.figureText(figures.accelerationFigure(car)) === "—" &&
      figures.figureText(figures.topSpeedFigure(car)) === "—" &&
      figures.figureText(figures.mileageFigure(car)) === "—",
  );
  check(
    "and the real figures otherwise",
    figures.figureText(figures.powerFigure({ powerHp: 525 })).includes("525") &&
      figures
        .figureText(figures.accelerationFigure({ zeroToHundred: 3 }))
        .includes("3.0"),
  );
  check(
    "a long database id is shortened for the reference line",
    figures.vehicleRef({ id: "5b7c0e0e-3d8f-4f36-9a1d-0c2a8a1d9f10" }) ===
      "5B7C0E0E" && figures.vehicleRef({ id: "atv-001" }) === "ATV-001",
  );

  const sold = rowToVehicle(added({ availability_status: "Sold" }), bySlug);
  check(
    "a sold car is drawn, marked Sold",
    sold.vehicle?.availability === "Sold",
  );

  const wrapped = rowToVehicle(
    added({ brands: [{ name: "Bentley", slug: "bentley" }] }),
    bySlug,
  );
  check(
    "a brand wrapped in a list of one is read too",
    wrapped.vehicle?.brand === "Bentley",
  );

  const reasons = (extra, options) => {
    const result = rowToVehicle(added(extra), bySlug, options);
    return result.skipped?.reason ?? null;
  };
  check(
    "a listing with no photograph is left out, with the reason",
    /photograph/.test(reasons({ vehicle_images: [] }) ?? ""),
  );
  check(
    "a picture the site's image settings do not accept does not count",
    /photograph/.test(
      reasons({
        vehicle_images: [
          {
            image_url: "https://example.com/car.jpg",
            alt_text: "x",
            display_order: 0,
          },
          {
            image_url: "http://images.unsplash.com/x",
            alt_text: "x",
            display_order: 1,
          },
        ],
      }) ?? "",
    ),
  );
  const stored = {
    image_url:
      "https://abc.supabase.co/storage/v1/object/public/vehicle-images/a/b.jpg",
    alt_text: "Uploaded",
    display_order: 0,
  };
  check(
    "a photograph uploaded to the project's own storage is accepted",
    reasons(
      { vehicle_images: [stored] },
      { storageOrigin: "https://abc.supabase.co" },
    ) === null,
  );
  check(
    "but not one from another project or a private path",
    reasons(
      { vehicle_images: [stored] },
      { storageOrigin: "https://other.supabase.co" },
    ) !== null &&
      reasons(
        {
          vehicle_images: [
            {
              ...stored,
              image_url: "https://abc.supabase.co/rest/v1/vehicles",
            },
          ],
        },
        { storageOrigin: "https://abc.supabase.co" },
      ) !== null,
  );
  check(
    "an unknown category, body, fuel, transmission or availability is left out",
    reasons({ category: "boats" }) !== null &&
      reasons({ category: null }) !== null &&
      reasons({ body_type: "Van" }) !== null &&
      reasons({ fuel_type: "Steam" }) !== null &&
      reasons({ transmission: "Manual" }) !== null &&
      reasons({ availability_status: "Maybe" }) !== null,
  );
  check(
    "a listing with no brand or no valid price is left out",
    reasons({ brands: null }) !== null &&
      reasons({ price: "abc" }) !== null &&
      reasons({ price: -5 }) !== null,
  );
  check(
    "specifications of the wrong kind do not break a page",
    rowToVehicle(
      added({
        specifications: {
          features: "not a list",
          highlights: [1, 2],
          engineShort: 7,
          mileageKm: "12000",
        },
      }),
      bySlug,
    ).vehicle?.mileageKm === 12000,
  );

  // A built-in listing keeps its short id, its photographs from the database
  // and its 3D record from the code, matched by the web address.
  const builtIn = cars.find((item) => item.model3d);
  const builtInRow = added({
    id: "11111111-1111-4111-8111-111111111111",
    slug: builtIn.slug,
    legacy_id: builtIn.id,
    price: 1,
  });
  const mappedBuiltIn = rowToVehicle(builtInRow, bySlug).vehicle;
  check(
    "a built-in listing keeps its short id and its 3D record, and takes the database's price",
    mappedBuiltIn?.id === builtIn.id &&
      mappedBuiltIn?.model3d === builtIn.model3d &&
      mappedBuiltIn?.price === 1,
  );
  const renamed = rowToVehicle(
    { ...builtInRow, slug: "renamed-in-the-admin-pages" },
    bySlug,
  ).vehicle;
  check(
    "a built-in listing whose web address was changed loses its 3D model rather than showing the wrong one",
    renamed?.model3d === null,
  );

  // Order: added listings first (newest first), then the built-in ones in
  // the code's order, whatever order the database answered in.
  const older = added({
    id: "22222222-2222-4222-8222-222222222222",
    slug: "older-listing",
    created_at: "2026-11-01T10:00:00.000Z",
  });
  const newer = added({
    id: "33333333-3333-4333-8333-333333333333",
    slug: "newer-listing",
    created_at: "2026-12-05T10:00:00.000Z",
  });
  const second = cars[1];
  const first = cars[0];
  const asRow = (vehicle, number) => ({
    ...added({ id: `4444444${number}-4444-4444-8444-444444444444` }),
    slug: vehicle.slug,
    legacy_id: vehicle.id,
    created_at: "2026-01-01T00:00:00.000Z",
  });
  const ordered = rowsToCatalogue(
    [asRow(second, 1), older, asRow(first, 2), newer],
    cars,
  );
  check(
    "added listings come first, newest first, then the built-in ones in the code's order",
    ordered.vehicles.map((item) => item.slug).join() ===
      ["newer-listing", "older-listing", first.slug, second.slug].join(),
  );
  const mixed = rowsToCatalogue(
    [added({ vehicle_images: [] }), asRow(first, 3)],
    cars,
  );
  check(
    "a row left out is reported and the rest is still drawn",
    mixed.vehicles.length === 1 &&
      mixed.skipped.length === 1 &&
      mixed.skipped[0].slug === "bentley-new-listing",
  );
}

console.log(
  failures === 0
    ? `\nAll ${count} form checks passed.\n`
    : `\n${failures} of ${count} form checks FAILED.\n`,
);
process.exit(failures === 0 ? 0 : 1);
