const imageCache = new Map();
const EMPTY_IMAGES = Object.freeze([]);
let typeImagesCache = new WeakMap();

function getImage(src) {
  if (!src || typeof Image === "undefined") {
    return null;
  }
  if (!imageCache.has(src)) {
    const image = new Image();
    image.decoding = "async";
    image.src = src;
    imageCache.set(src, image);
  }
  return imageCache.get(src);
}

function getTypeImages(type) {
  if (!type || typeof type !== "object") {
    return EMPTY_IMAGES;
  }
  const cached = typeImagesCache.get(type);
  if (
    cached
    && cached.imageSources === type.imageSources
    && cached.imageSrc === type.imageSrc
  ) {
    return cached.images;
  }
  let images = EMPTY_IMAGES;
  if (Array.isArray(type.imageSources) && type.imageSources.length > 0) {
    images = new Array(type.imageSources.length);
    for (let i = 0; i < type.imageSources.length; i += 1) {
      images[i] = getImage(type.imageSources[i]);
    }
  } else if (type.imageSrc) {
    images = [getImage(type.imageSrc)];
  }
  typeImagesCache.set(type, {
    imageSources: type.imageSources,
    imageSrc: type.imageSrc,
    images
  });
  return images;
}

function isDrawable(image) {
  return !!image && image.complete && image.naturalWidth > 0 && image.naturalHeight > 0;
}

function drawFittedImage(ctx, image, x, y, maxWidth, maxHeight) {
  const scale = Math.min(maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  ctx.drawImage(image, x - width * 0.5, y - height * 0.5, width, height);
}

export function getCoverSourceRect(image, targetWidth, targetHeight) {
  const sourceAspect = image.naturalWidth / image.naturalHeight;
  const targetAspect = targetWidth / targetHeight;

  if (sourceAspect > targetAspect) {
    const width = image.naturalHeight * targetAspect;
    return { x: (image.naturalWidth - width) * 0.5, y: 0, width, height: image.naturalHeight };
  }

  const height = image.naturalWidth / targetAspect;
  return { x: 0, y: (image.naturalHeight - height) * 0.5, width: image.naturalWidth, height };
}

function drawCoveredImage(ctx, image, x, y, width, height) {
  const source = getCoverSourceRect(image, width, height);
  ctx.drawImage(
    image,
    source.x,
    source.y,
    source.width,
    source.height,
    x - width * 0.5,
    y - height * 0.5,
    width,
    height
  );
}

export function preloadTsumImages(types, { enabled = true } = {}) {
  if (!enabled) {
    return;
  }
  for (const type of types || []) {
    getTypeImages(type);
  }
}

export function releaseTsumImages() {
  imageCache.clear();
  typeImagesCache = new WeakMap();
}

export function drawTsumArtwork(ctx, type, x, y, radius, { fit = "contain", enabled = true } = {}) {
  if (!enabled) {
    return false;
  }
  const images = getTypeImages(type);
  if (images.length === 0) {
    return false;
  }
  for (let i = 0; i < images.length; i += 1) {
    if (!isDrawable(images[i])) {
      return false;
    }
  }

  ctx.save();
  if (images.length === 1) {
    const size = radius * 2.18 * (type.artworkScale ?? 1);
    if (fit === "cover") {
      if (type.artworkOverflow) {
        // Grogu's body is centered on the physics circle; its pointed ears are
        // intentionally allowed to extend beyond it.
        drawFittedImage(ctx, images[0], x, y, size, size);
      } else {
        ctx.beginPath();
        ctx.arc(x, y, radius * 1.04, 0, Math.PI * 2);
        ctx.clip();
        drawCoveredImage(ctx, images[0], x, y, size, size);
      }
    } else {
      drawFittedImage(ctx, images[0], x, y, size, size);
    }
  } else {
    const pairRadius = radius * 0.78;
    drawFittedImage(ctx, images[0], x - radius * 0.36, y, pairRadius * 2, pairRadius * 2);
    drawFittedImage(ctx, images[1], x + radius * 0.36, y, pairRadius * 2, pairRadius * 2);
  }
  ctx.restore();
  return true;
}
