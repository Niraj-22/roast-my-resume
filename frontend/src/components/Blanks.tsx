import styles from './blanks.module.css'

/** Shows [add number] and friends as highlighted gaps the reader still has to fill. */
export function Blanks({ text }: { text: string }) {
  return text.split(/(\[[^\]]+\])/).map((part, i) =>
    part.startsWith('[') ? (
      <mark key={i} className={styles.blank}>
        {part}
      </mark>
    ) : (
      part
    ),
  )
}
