export interface HomepageImages {
  hero: string | null
  aboutPrimary: string | null
  aboutSecondary: string | null
  lookbook: Array<string | null>
}

export interface HomepageContentResponse {
  images: HomepageImages
}
