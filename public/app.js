const CLIENT_SAMPLES = [
  { id: "client-100621-29a398c2", src: "/client-image/100621_29a398c2.jpg", title: "Jaguar XE", place: "Client photo · Kuwait" },
  { id: "client-100621-3f836743", src: "/client-image/100621_3f836743.jpg", title: "Chevrolet Captiva", place: "Client photo · Kuwait" },
  { id: "client-100621-47dd975d", src: "/client-image/100621_47dd975d.jpg", title: "Porsche Cayenne", place: "Client photo · Kuwait" },
  { id: "client-100621-6383b9e1", src: "/client-image/100621_6383b9e1.jpg", title: "Ford F-150", place: "Client photo · Kuwait" },
  { id: "client-100621-669eb065", src: "/client-image/100621_669eb065.jpg", title: "GMC Sierra", place: "Client photo · Kuwait" },
  { id: "client-100621-f4433977", src: "/client-image/100621_f4433977.jpg", title: "Ram 1500", place: "Client photo · Kuwait" },
  { id: "client-100657-59243ef1", src: "/client-image/100657_59243ef1.jpg", title: "Mercedes GLC", place: "Client photo · night" },
  { id: "client-100657-570dc75c", src: "/client-image/100657_570dc75c.jpg", title: "Genesis GV70", place: "Client photo · Kuwait" },
  { id: "client-100657-9e42c138", src: "/client-image/100657_9e42c138.jpg", title: "Ram 2500", place: "Client photo · night" },
  { id: "client-100657-7494b0d9", src: "/client-image/100657_7494b0d9.jpg", title: "Mercedes E-Class", place: "Client photo · Kuwait" },
  { id: "client-100657-6c45121a", src: "/client-image/100657_6c45121a.jpg", title: "Chevrolet Silverado", place: "Client photo · Kuwait" },
];

const SAMPLES = [
  { id: "mercedes-uk", src: "/images/01-mercedes-uk.jpg", title: "Mercedes ML", place: "United Kingdom" },
  { id: "rolls-royce", src: "/images/02-rolls-royce.jpg", title: "Rolls-Royce", place: "Street scene" },
  { id: "parking-lot", src: "/images/03-parking-lot.jpg", title: "Parking row", place: "Four vehicles" },
  { id: "two-vans", src: "/images/04-two-vans.jpg", title: "Two vans", place: "Rear plates" },
  { id: "toyota-86", src: "/images/05-toyota-86.jpg", title: "Toyota 86", place: "Close-up rear" },
  { id: "bmw-new-york", src: "/images/06-bmw-new-york.jpg", title: "BMW E30", place: "New York" },
  { id: "dutch-police", src: "/images/07-dutch-police.jpg", title: "Police Audi", place: "Netherlands" },
  { id: "ford-taunus", src: "/images/08-ford-taunus.jpg", title: "Ford Taunus", place: "Hamburg" },
  { id: "singapore-focus", src: "/images/09-singapore-focus.jpg", title: "Ford Focus", place: "Singapore" },
  { id: "camaro-dubai", src: "/images/10-camaro-dubai.jpg", title: "Camaro ZL1", place: "Dubai" },
  { id: "amg-kuwait", src: "/images/11-amg-kuwait.jpg", title: "AMG SL 500", place: "Kuwait · EU-style" },
  { id: "i10-kuwait", src: "/images/12-i10-kuwait.jpg", title: "Hyundai i10", place: "Kuwait City" },
  { id: "jeep-kuwait", src: "/images/13-jeep-kuwait.jpg", title: "Jeep Cherokee", place: "Kuwait" },
  { id: "ktm-kuwait", src: "/images/14-ktm-kuwait.jpg", title: "KTM X-Bow", place: "Kuwait plate" },
  { id: "mazda-kuwait", src: "/images/15-mazda-kuwait.jpg", title: "Mazda 3", place: "Kuwait" },
  { id: "mercedes-kuwait", src: "/images/16-mercedes-kuwait.jpg", title: "Mercedes W202", place: "Kuwait" },
  { id: "mazda-private-kuwait", src: "/images/17-mazda-private-kuwait.jpg", title: "Mazda 626", place: "Kuwait · private" },
  { id: "sedan-kuwait", src: "/images/18-sedan-kuwait.jpg", title: "Rear plate", place: "Kuwait" },
  { id: "pontiac-kuwait", src: "/images/19-pontiac-kuwait.jpg", title: "Pontiac GTO", place: "Kuwait City" },
  { id: "gmc-kuwait", src: "/images/20-gmc-kuwait.jpg", title: "GMC pickup", place: "Kuwait City" },
];

const gallery = document.querySelector("#gallery");
const sheet = document.querySelector("#sheet");
const sheetTitle = document.querySelector("#sheetTitle");
const sheetKicker = document.querySelector("#sheetKicker");
const previewImage = document.querySelector("#previewImage");
const previewStatus = document.querySelector("#previewStatus");
const boxes = document.querySelector("#boxes");
const resultsEl = document.querySelector("#results");
const cache = new Map();

renderGallery();

document.querySelector("#lockBtn").addEventListener("click", lockApp);
document.querySelector("#closeSheet").addEventListener("click", closeSheet);
document.querySelector("#sheetBackdrop").addEventListener("click", closeSheet);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeSheet();
});
window.addEventListener("resize", () => {
  const current = sheet.dataset.imageId;
  if (current && cache.has(current)) drawBoxes(cache.get(current));
});

function renderCard(sample) {
  return `
      <button class="card" type="button" data-id="${sample.id}">
        <img src="${sample.src}" alt="${sample.title}" />
        <div class="card-meta">
          <div>
            <strong>${sample.title}</strong>
            <span>${sample.place}</span>
          </div>
          <span class="plate-chip" data-chip="${sample.id}">Tap to read</span>
        </div>
      </button>
    `;
}

function renderGallery() {
  gallery.innerHTML = [
    `<h2 class="gallery-heading">Client photos</h2>`,
    ...CLIENT_SAMPLES.map(renderCard),
    `<div class="gallery-separator" role="separator"><span>Sample photos</span></div>`,
    ...SAMPLES.map(renderCard),
  ].join("");

  gallery.querySelectorAll(".card").forEach((card) => {
    card.addEventListener("click", () => openSample(card.dataset.id));
  });
}

function findSample(imageId) {
  return CLIENT_SAMPLES.find((item) => item.id === imageId) || SAMPLES.find((item) => item.id === imageId);
}

async function openSample(imageId) {
  const sample = findSample(imageId);
  if (!sample) return;

  sheet.hidden = false;
  sheet.dataset.imageId = imageId;
  document.body.style.overflow = "hidden";
  sheetKicker.textContent = sample.place;
  sheetTitle.textContent = sample.title;
  previewImage.src = sample.src;
  previewImage.alt = sample.title;
  boxes.innerHTML = "";
  resultsEl.innerHTML = "";
  setStatus("Calling Plate Recognizer…");

  if (cache.has(imageId)) {
    showResult(cache.get(imageId));
    return;
  }

  try {
    const response = await fetch("/api/recognize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageId }),
    });
    const payload = await response.json();
    if (response.status === 401) {
      window.location.replace("/login");
      return;
    }
    if (!response.ok) {
      throw new Error(payload.error || "Recognition failed");
    }
    cache.set(imageId, payload);
    updateChip(imageId, payload);
    showResult(payload);
  } catch (error) {
    setStatus(error.message, true);
    resultsEl.innerHTML = `<p class="error-box">${escapeHtml(error.message)}</p>`;
  }
}

function showResult(payload) {
  const plates = payload.results || [];
  if (!plates.length) {
    setStatus("No plate found");
    resultsEl.innerHTML = `<p class="empty">The API did not return a plate for this photo.</p>`;
    return;
  }

  const summary = plates.map((item) => item.plate.toUpperCase()).join(" · ");
  sheetTitle.textContent = summary;
  setStatus(
    `${plates.length} plate${plates.length === 1 ? "" : "s"} · ${Math.round(payload.processingTime || 0)} ms`,
  );

  resultsEl.innerHTML = plates
    .map((item) => {
      const confidence = item.score != null ? `${Math.round(item.score * 100)}%` : "n/a";
      return `
        <article class="result-card">
          <div class="plate-text">${escapeHtml(item.plate)}</div>
          <div class="meta-row">
            <span>Confidence ${confidence}</span>
            <span>Region ${escapeHtml(item.region || "unknown")}</span>
            <span>Vehicle ${escapeHtml(item.vehicleType || "unknown")}</span>
          </div>
        </article>
      `;
    })
    .join("");

  const draw = () => drawBoxes(payload);
  if (previewImage.complete) draw();
  else previewImage.addEventListener("load", draw, { once: true });
}

function drawBoxes(payload) {
  const width = payload.imageWidth || previewImage.naturalWidth;
  const height = payload.imageHeight || previewImage.naturalHeight;
  if (!width || !height) return;

  boxes.innerHTML = (payload.results || [])
    .filter((item) => item.box)
    .map((item) => {
      const left = (item.box.xmin / width) * 100;
      const top = (item.box.ymin / height) * 100;
      const boxWidth = ((item.box.xmax - item.box.xmin) / width) * 100;
      const boxHeight = ((item.box.ymax - item.box.ymin) / height) * 100;
      return `
        <div class="box" style="left:${left}%;top:${top}%;width:${boxWidth}%;height:${boxHeight}%;">
          <span>${escapeHtml(item.plate)}</span>
        </div>
      `;
    })
    .join("");
}

function updateChip(imageId, payload) {
  const chip = document.querySelector(`[data-chip="${imageId}"]`);
  if (!chip) return;
  const plates = payload.results || [];
  chip.classList.add("ready");
  chip.textContent = plates.length === 1
    ? plates[0].plate.toUpperCase()
    : plates.length
      ? `${plates.length} plates`
      : "No plate";
}

function setStatus(text, isError = false) {
  previewStatus.textContent = text;
  previewStatus.classList.toggle("error", isError);
}

function closeSheet() {
  sheet.hidden = true;
  sheet.dataset.imageId = "";
  document.body.style.overflow = "";
}

async function lockApp() {
  await fetch("/api/logout", { method: "POST" });
  window.location.replace("/login");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
