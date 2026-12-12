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

console.log(
  failures === 0
    ? `\nAll ${count} form checks passed.\n`
    : `\n${failures} of ${count} form checks FAILED.\n`,
);
process.exit(failures === 0 ? 0 : 1);
