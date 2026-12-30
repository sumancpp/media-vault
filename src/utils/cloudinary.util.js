/**
 * Generate a 300x300 cropped, auto-optimized thumbnail URL
 * from a Cloudinary image secure_url.
 */
export const getThumbnailUrl = (url, width = 300, height = 300) => {
  if (!url || typeof url !== "string") return null;

  // Only transform Cloudinary upload URLs
  const marker = "/upload/";
  if (!url.includes(marker)) return url;

  const transformation = `c_fill,w_${width},h_${height},q_auto,f_auto`;
  return url.replace(marker, `${marker}${transformation}/`);
};

/**
 * Attach thumbnailUrl to a Mongoose File document (or plain object)
 * if its kind is "image".
 */
export const withThumbnail = (fileDoc) => {
  const obj = typeof fileDoc.toObject === "function" ? fileDoc.toObject() : { ...fileDoc };

  if (obj.kind === "image" && obj.url) {
    obj.thumbnailUrl = getThumbnailUrl(obj.url);
  }

  return obj;
};