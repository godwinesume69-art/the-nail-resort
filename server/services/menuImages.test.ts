import assert from "node:assert/strict"
import test from "node:test"
import { ApiError } from "../errors.js"
import { MENU_IMAGE_MAX_BYTES, validateMenuImage } from "./menuImages.js"

test("accepts supported image signatures and rejects mismatched media types", () => {
  const png = Buffer.from("89504e470d0a1a0a", "hex")
  assert.equal(validateMenuImage("image/png", png), "image/png")

  assert.throws(
    () => validateMenuImage("image/jpeg", png),
    (error: unknown) =>
      error instanceof ApiError && error.code === "INVALID_IMAGE",
  )
  assert.throws(
    () => validateMenuImage("image/svg+xml", Buffer.from("<svg/>")),
    (error: unknown) =>
      error instanceof ApiError && error.code === "UNSUPPORTED_IMAGE_TYPE",
  )
})

test("rejects empty and oversized image uploads", () => {
  assert.throws(
    () => validateMenuImage("image/png", Buffer.alloc(0)),
    (error: unknown) =>
      error instanceof ApiError && error.code === "INVALID_IMAGE",
  )
  assert.throws(
    () =>
      validateMenuImage("image/png", Buffer.alloc(MENU_IMAGE_MAX_BYTES + 1)),
    (error: unknown) =>
      error instanceof ApiError && error.code === "IMAGE_TOO_LARGE",
  )
})
