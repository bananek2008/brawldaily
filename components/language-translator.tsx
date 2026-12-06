'use client'

import { useEffect } from 'react'
import { useSettings } from './settings-provider'
import { translate } from '@/lib/i18n'

const ATTRS = ['aria-label', 'placeholder', 'title', 'alt'] as const
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE'])

type Pair = { pl: string; en: string }

/**
 * Switches the whole UI to English by translating rendered text in place.
 * The Polish text stays the source of truth, so switching back restores it exactly.
 */
export function LanguageTranslator() {
  const { settings } = useSettings()
  const english = settings.lang === 'en'

  useEffect(() => {
    if (!english) return

    const texts = new WeakMap<Text, Pair>()
    const attrs = new WeakMap<Element, Record<string, Pair>>()

    const skipped = (el: Element | null) => !!el && (SKIP.has(el.tagName) || !!el.closest('[data-no-translate]'))

    const doText = (node: Text) => {
      if (skipped(node.parentElement)) return
      const value = node.nodeValue ?? ''
      const known = texts.get(node)
      if (known && value === known.en) return
      const en = translate(value)
      if (en !== value) {
        texts.set(node, { pl: value, en })
        node.nodeValue = en
      }
    }

    const doAttr = (el: Element, name: string) => {
      if (skipped(el)) return
      const value = el.getAttribute(name)
      if (!value) return
      const map = attrs.get(el) ?? {}
      if (map[name] && value === map[name].en) return
      const en = translate(value)
      if (en !== value) {
        map[name] = { pl: value, en }
        attrs.set(el, map)
        el.setAttribute(name, en)
      }
    }

    const doTree = (root: Node) => {
      if (root.nodeType === Node.TEXT_NODE) return doText(root as Text)
      if (root.nodeType !== Node.ELEMENT_NODE) return
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
      let n: Node | null = root
      while (n) {
        if (n.nodeType === Node.TEXT_NODE) doText(n as Text)
        else for (const a of ATTRS) doAttr(n as Element, a)
        n = walker.nextNode()
      }
    }

    doTree(document.body)

    const observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'characterData') doText(r.target as Text)
        else if (r.type === 'attributes') doAttr(r.target as Element, r.attributeName!)
        else r.addedNodes.forEach(doTree)
      }
    })
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] })

    return () => {
      observer.disconnect()
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
      let n: Node | null = walker.currentNode
      while (n) {
        if (n.nodeType === Node.TEXT_NODE) {
          const known = texts.get(n as Text)
          if (known && (n as Text).nodeValue === known.en) (n as Text).nodeValue = known.pl
        } else {
          const map = attrs.get(n as Element)
          if (map) {
            for (const [name, pair] of Object.entries(map)) {
              if ((n as Element).getAttribute(name) === pair.en) (n as Element).setAttribute(name, pair.pl)
            }
          }
        }
        n = walker.nextNode()
      }
    }
  }, [english])

  return null
}
