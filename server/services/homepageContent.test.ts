import assert from 'node:assert/strict'
import test from 'node:test'
import HomepageContentModel from '../models/HomepageContent.js'
import { toPublicHomepageImages } from './homepageContent.js'

test('public homepage image configuration returns the saved slots with empty fallbacks intact', () => {
  const document = HomepageContentModel.hydrate({
    key: 'homepage',
    heroImageId: '0123456789abcdef01234567',
    aboutPrimaryImageId: null,
    aboutSecondaryImageId: 'abcdef0123456789abcdef01',
    lookbookImageIds: ['111111111111111111111111', null],
  })

  assert.deepEqual(toPublicHomepageImages(document), {
    hero: '/api/homepage/images/0123456789abcdef01234567',
    aboutPrimary: null,
    aboutSecondary: '/api/homepage/images/abcdef0123456789abcdef01',
    lookbook: [
      '/api/homepage/images/111111111111111111111111',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ],
  })
})
