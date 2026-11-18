import { useEffect } from 'react'
import { JSON_LD_CONTEXT } from '../../config/constants'
import { env } from '../../config/env'
import { t } from '../../content'

function setMeta(attribute: 'name' | 'property', key: string, value: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.append(element)
  }
  element.content = value
}

export function useDocumentMeta(): void {
  useEffect(() => {
    const title = t('landing.meta.title', { appName: env.appName })
    const description = t('landing.meta.description', { appName: env.appName })
    const canonicalUrl = `${env.publicBaseUrl}/`
    const imageUrl = `${env.publicBaseUrl}/og-image.${import.meta.env.VITE_OG_IMAGE_AVAILABLE ? 'png' : 'svg'}`
    document.title = title

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.append(canonical)
    }
    canonical.href = canonicalUrl

    setMeta('name', 'description', description)
    setMeta('name', 'robots', 'index,follow')
    setMeta('property', 'og:type', 'website')
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', description)
    setMeta('property', 'og:url', canonicalUrl)
    setMeta('property', 'og:image', imageUrl)
    setMeta('property', 'og:image:alt', description)
    setMeta('name', 'twitter:card', 'summary_large_image')
    setMeta('name', 'twitter:title', title)
    setMeta('name', 'twitter:description', description)
    setMeta('name', 'twitter:image', imageUrl)

    const existing = document.getElementById('landing-software-jsonld')
    const script = existing instanceof HTMLScriptElement ? existing : document.createElement('script')
    script.id = 'landing-software-jsonld'
    script.type = 'application/ld+json'
    script.textContent = JSON.stringify({
      '@context': JSON_LD_CONTEXT,
      '@type': 'SoftwareApplication',
      name: env.appName,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      description,
      url: canonicalUrl,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'NGN',
      },
    })
    if (!existing) document.head.append(script)

    return () => {
      if (document.getElementById('landing-software-jsonld') === script) script.remove()
    }
  }, [])
}
