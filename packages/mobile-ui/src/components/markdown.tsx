import { Fragment, type ReactNode } from 'react'

// Small renderer for the markdown subset the agent writes: paragraphs, headings, bullet and
// numbered and task lists, tables, quotes, fenced code, **bold**, *italic*, ~~strike~~, `code` and
// http(s) links. It builds React
// elements only (no raw HTML), so model output can't inject markup.
const inlinePattern =
  /(`[^`]+`|~~[^~]+~~|\*\*[^*]+\*\*|__[^_]+__|\*[^*\s][^*]*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g

function inline(text: string): ReactNode[] {
  return text.split(inlinePattern).map((part, i) => {
    const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part)

    if (part.startsWith('`') && part.length > 2) {
      return <code key={i}>{part.slice(1, -1)}</code>
    }

    if (part.startsWith('~~') && part.length > 4) {
      return <del key={i}>{part.slice(2, -2)}</del>
    }

    if (part.startsWith('**') || part.startsWith('__')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>
    }

    if (part.startsWith('*') && part.length > 2) {
      return <em key={i}>{part.slice(1, -1)}</em>
    }

    if (link) {
      return (
        <a key={i} href={link[2]} target="_blank" rel="noreferrer noopener">
          {link[1]}
        </a>
      )
    }

    return <Fragment key={i}>{part}</Fragment>
  })
}

const bullet = /^\s*[-*•]\s+(.*)$/
const numbered = /^\s*\d+[.)]\s+(.*)$/
const heading = /^#{1,6}\s+(.*)$/
const quote = /^\s*>\s?(.*)$/
const row = /^\s*\|.*\|\s*$/
const divider = /^[\s|:-]+$/
const task = /^\[( |x|X)\]\s+(.*)$/

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim())

function item(text: string, key: number): ReactNode {
  const t = task.exec(text)

  if (!t) return <li key={key}>{inline(text)}</li>

  return (
    <li key={key} className="rk-md__task">
      <span aria-hidden="true">{t[1] === ' ' ? '☐' : '☑'}</span> {inline(t[2])}
    </li>
  )
}

export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    if (!line.trim()) {
      i++
      continue
    }

    if (line.trim().startsWith('```')) {
      const code: string[] = []

      for (i++; i < lines.length && !lines[i].trim().startsWith('```'); i++) code.push(lines[i])

      i++
      blocks.push(
        <pre key={blocks.length}>
          <code>{code.join('\n')}</code>
        </pre>,
      )
      continue
    }

    const h = heading.exec(line)

    if (h) {
      blocks.push(
        <p key={blocks.length} className="rk-md__heading">
          {inline(h[1])}
        </p>,
      )
      i++
      continue
    }

    if (row.test(line)) {
      const rows: string[][] = []

      for (; i < lines.length && row.test(lines[i]); i++) {
        if (!divider.test(lines[i])) rows.push(cells(lines[i]))
      }

      const [head, ...body] = rows

      blocks.push(
        <div key={blocks.length} className="rk-md__table">
          <table>
            <thead>
              <tr>
                {head.map((c, n) => (
                  <th key={n}>{inline(c)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((r, n) => (
                <tr key={n}>
                  {r.map((c, m) => (
                    <td key={m}>{inline(c)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }

    if (quote.test(line)) {
      const lead: string[] = []

      for (; i < lines.length && quote.test(lines[i]); i++) lead.push(quote.exec(lines[i])![1])

      blocks.push(<blockquote key={blocks.length}>{inline(lead.join(' '))}</blockquote>)
      continue
    }

    const kind = [bullet, numbered].find((re) => re.test(line))

    if (kind) {
      const items: ReactNode[] = []

      for (; i < lines.length && kind.test(lines[i]); i++)
        items.push(item(kind.exec(lines[i])![1], items.length))

      blocks.push(
        kind === bullet ? (
          <ul key={blocks.length}>{items}</ul>
        ) : (
          <ol key={blocks.length}>{items}</ol>
        ),
      )
      continue
    }

    // Paragraph: consecutive plain lines, a single newline stays a line break.
    const para: ReactNode[] = []

    for (
      ;
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !heading.test(lines[i]) &&
      !bullet.test(lines[i]) &&
      !numbered.test(lines[i]) &&
      !row.test(lines[i]) &&
      !quote.test(lines[i]);
      i++
    ) {
      if (para.length) para.push(<br key={`br${i}`} />)

      para.push(...inline(lines[i]))
    }

    blocks.push(<p key={blocks.length}>{para}</p>)
  }

  return <div className="rk-md">{blocks}</div>
}
