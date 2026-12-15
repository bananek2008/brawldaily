export function applyEditorImage(node: HTMLElement, source: string, style: Record<string,string> = {}) {
  if (!/^data:image\/(png|jpeg|webp|gif);base64,/.test(source) && !/^\/api\/editor-media\/[a-f0-9]{64}$/.test(source)) return
  const image = node.tagName === 'IMG' ? node as HTMLImageElement : node.querySelector('img')
  const fit = style.objectFit || 'cover'
  if (!image) {
    node.style.backgroundImage = `url(${JSON.stringify(source)})`
    node.style.backgroundSize = fit === 'fill' ? '100% 100%' : fit
    node.style.backgroundPosition = style.objectPosition || 'center'
    node.style.backgroundRepeat = 'no-repeat'
    return
  }
  image.removeAttribute('srcset')
  if (image.getAttribute('src') !== source) image.setAttribute('src', source)
  image.style.setProperty('object-fit', fit, 'important')
  image.style.objectPosition = style.objectPosition || 'center'
  if (image !== node && node.children.length === 1) {
    for (const name of ['width','height']) image.style.setProperty(name,'100%','important')
    for (const name of ['max-width','max-height']) image.style.setProperty(name,'none','important')
    node.style.setProperty('padding',style.padding || '0','important')
  }
}
