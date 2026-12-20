# Plate Recognizer PoC

Tap a vehicle photo, send it to the Plate Recognizer Snapshot API, and show the decoded plate.

## Run

```bash
cp .env.example .env   # then paste your Snapshot Cloud token and set GATE_PASSWORD
npm start
```

Open [http://localhost:3000](http://localhost:3000). Enter the gate password from `GATE_PASSWORD`, then tap a client photo or any of the 20 sample images.

The API token and gate password stay on the server. Unauthenticated requests cannot load the gallery, photos, or `/api/recognize`.

## What it does

1. Shows 11 client photos first, then a separator and 20 sample vehicle photos, including 10 Kuwaiti plates.
2. On tap, uploads the photo to `POST https://api.platerecognizer.com/v1/plate-reader/`.
3. Draws plate boxes and lists plate text, confidence, region, and vehicle type.

## Sample images

Client photos live in `public/client-image` and appear first in the gallery. Sample photos come from Plate Recognizer sample assets, Pexels, and Wikimedia Commons. The Kuwaiti samples are freely licensed vehicle photos with readable plates. They are included only for this local proof of concept.
