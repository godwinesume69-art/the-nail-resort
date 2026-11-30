import { ApiError } from "../errors.js"

export const MENU_IMAGE_MAX_BYTES = 4 * 1024 * 1024
export const MENU_IMAGE_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const

export type MenuImageContentType = typeof MENU_IMAGE_CONTENT_TYPES[number]

export function validateMenuImage(
  contentTypeHeader: string | undefined,
  data: Buffer,
): MenuImageContentType {
  const contentType = contentTypeHeader?.split(";", 1)[0].trim().toLowerCase()
  if (!MENU_IMAGE_CONTENT_TYPES.includes(contentType as MenuImageContentType)) {
    throw new ApiError(
      415,
      "UNSUPPORTED_IMAGE_TYPE",
      "Upload a JPEG, PNG, WebP, or GIF image.",
    )
  }
  if (data.length === 0) {
    throw new ApiError(400, "INVALID_IMAGE", "Choose a non-empty image file.")
  }
  if (data.length > MENU_IMAGE_MAX_BYTES) {
    throw new ApiError(413, "IMAGE_TOO_LARGE", "Choose an image up to 4 MB.")
  }

  const validSignature =
    contentType === "image/jpeg"
      ? data.length >= 3 &&
        data[0] === 0xff &&
        data[1] === 0xd8 &&
        data[2] === 0xff
      : contentType === "image/png"
        ? data
            .subarray(0, 8)
            .equals(
              Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
            )
        : contentType === "image/webp"
          ? data.length >= 12 &&
            data.toString("ascii", 0, 4) === "RIFF" &&
            data.toString("ascii", 8, 12) === "WEBP"
          : data.toString("ascii", 0, 6) === "GIF87a" ||
            data.toString("ascii", 0, 6) === "GIF89a"

  if (!validSignature) {
    throw new ApiError(
      400,
      "INVALID_IMAGE",
      "The uploaded file does not match its image type.",
    )
  }
  return contentType as MenuImageContentType
}
