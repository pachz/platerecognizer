# Plate Recognizer PoC

Tap a vehicle photo, send it to the Plate Recognizer Snapshot API, and show the decoded plate.

## Run

```bash
cp .env.example .env   # then paste your Snapshot Cloud token
npm start
```

Open [http://localhost:3000](http://localhost:3000). Tap any of the 10 sample images.

The API token stays on the server. The browser only talks to `/api/recognize`.

## What it does

1. Shows 10 sample vehicle photos.
2. On tap, uploads the photo to `POST https://api.platerecognizer.com/v1/plate-reader/`.
3. Draws plate boxes and lists plate text, confidence, region, and vehicle type.

## Sample images

Photos come from Plate Recognizer sample assets, Pexels, and Wikimedia Commons. They are included only for this local proof of concept.
