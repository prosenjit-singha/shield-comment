import { Fragment, type CSSProperties } from 'react'

/**
 * Text split for the landing's character reveal (CSS `.split-char` in globals.css). Screen readers and search read the
 * sr-only copy; the split copy is aria-hidden. Words stay unbreakable, so lines wrap exactly as before. Bangla splits
 * per word, not per character: its conjuncts (যুক্তাক্ষর) would break apart across separate inline-block spans.
 * The whole line takes at most ~0.9 s of stagger, so long body copy doesn't crawl.
 */
export function SplitText({ text, bn = false, delay = 0 }: { text: string; bn?: boolean; delay?: number }) {
  const words = text.split(' ').map((word) => (bn ? [word] : Array.from(word)))
  const units = words.reduce((sum, word) => sum + word.length, 0)
  const step = Math.min(bn ? 90 : 30, 900 / units)
  let c = 0
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden style={{ '--d': `${delay}ms`, '--step': `${step}ms` } as CSSProperties}>
        {words.map((chars, w) => (
          <Fragment key={w}>
            {w > 0 ? ' ' : null}
            <span className="split-word">
              {chars.map((char, i) => (
                <span key={i} className="split-char" style={{ '--c': c++ } as CSSProperties}>
                  {char}
                </span>
              ))}
            </span>
          </Fragment>
        ))}
      </span>
    </>
  )
}
