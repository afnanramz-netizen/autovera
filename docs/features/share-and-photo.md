# Share link and photo mode (Phase 14)

Two ways to take a configured car out of the Configurator: a **link that shows
a picture of your choices** when it is posted in a chat, and a **photo** of the
3D view saved to the device.

## The share link

The Configurator already keeps your choices in the web address
(`/configurator/porsche-911-gt3-rs?paint=midnight-blue&finish=matte`). Phase 14
makes that address a good thing to post:

- **The page tells chat apps what to show.** `generateMetadata` in
  `src/app/(shop)/configurator/[slug]/page.tsx` reads the link's choices. When
  there are any, the page's title is "Porsche 911 Carrera 4S in Midnight Blue",
  its description lists the choices and says the colours are demonstrations, and
  its sharing picture (`og:image`, `twitter:image`) is the card below. Without
  choices in the address nothing changes: the page keeps the site's ordinary
  sharing picture. The canonical address stays the car's page.
- **The card.** `src/app/(shop)/configurator/[slug]/card/route.tsx` draws a
  1200 x 630 PNG on request: a disc in the chosen paint colour and finish, the
  model's name, one line per option, "Demonstration colours, not manufacturer
  paint codes." and the 3D model's credit. It reads the same choices as the
  page and ignores any the car does not have. An unknown car gives 404.
  Responses are cacheable (`max-age=3600`, `s-maxage=86400`).
- **It is not a picture of the 3D car.** A server has no graphics card to draw
  the model on, so the card shows the choices as colours and text. The Share
  panel says so, and shows the card ("The picture the link shows") before you
  post the link.
- **Shared logic** lives in `src/lib/share/configuration.ts` (no database): the
  card, the title and the description all come from `shareCardFor`.

Cache Components note: the page's metadata reads `searchParams`, so the page
carries a `DynamicMarker` (a `Suspense` around `await connection()`), as the
Next.js docs require. The page itself is still prerendered.

## Photo mode

A camera button sits with the other tools of the 3D view, in the Explorer and in
the Configurator.

1. `ExplorerApi.capture()` (`src/lib/explorer/views.ts`, built in
   `src/lib/three/explorer-rig.ts`) renders one fresh frame and copies the
   visible canvas into a still, cut to the space the page leaves free (not the
   strips under buttons and panels). Inside the cabin the whole screen is used.
2. `composePhoto` (`src/lib/photo/compose.ts`) puts the still on the studio's
   dark backdrop and adds a caption band: the model's name, the Configurator
   choices (or the page's name), the AUTOVÉRA mark and **the model's credit**.
3. The picture is saved as `autovera-<model>.png`, and a message is announced
   to screen readers. A brief flash shows unless the visitor asked for less
   motion.

**The credit cannot be switched off.** The 3D models' licences (CC BY 4.0,
CC BY-SA 4.0) ask for the author's credit wherever the model is shown, and a
photo of the model is one of those places. The caption prints title, author,
licence, where the original is, what AUTOVÉRA changed and "Made on AUTOVÉRA, a
demonstration site. Nothing shown is for sale." For the share-alike Porsche
model it also says that pictures of the model are to be shared under the same
licence.

Nothing is uploaded: the photo is made in the browser and goes straight to the
visitor's downloads.

## Tests

```bash
npm run check:share
```

114 checks across the four cars: titles, descriptions, queries, the credit text
on cards and photos (including the share-alike line), text wrapping (including
long web addresses), file names. `npm run check:site` also checks, on a running
site, the card route (PNG, cacheable, 404 for an unknown car) and the page's
sharing tags with and without choices.

## Not done / limits

- The card does not show the 3D car (see above).
- Photo mode and the picture are tested in one browser (the Browser pane),
  not on real phones, Safari or Firefox.
- Whether a picture of the CC BY-SA 4.0 Porsche model must itself be released
  under CC BY-SA is a legal question for the owner. The photo and the card say
  so on the picture; they do not decide it.
