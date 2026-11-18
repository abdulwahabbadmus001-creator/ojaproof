import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

export default defineConfig({
  headLinkOptions: {
    preset: '2023',
  },
  preset: {
    ...minimal2023Preset,
    maskable: {
      sizes: [512],
      padding: 0.15,
      resizeOptions: {
        background: '#0B6B4F',
      },
    },
    apple: {
      sizes: [180],
      padding: 0.08,
      resizeOptions: {
        background: '#0B6B4F',
      },
    },
  },
  images: ['public/icon-source.svg'],
})
