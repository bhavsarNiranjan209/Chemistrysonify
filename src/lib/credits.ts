export function credits(markdown: string) {
  const section = markdown.split('## Credits')[1].split('## ')[0]
  return section
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const match = /^- (.+?) \[([^\]]+)\]\((https:\/\/.+)\)$/.exec(line)
      if (!match) throw Error('Each Credits entry needs a description and source link.')
      return { text: match[1].replaceAll('`', ''), label: match[2], url: match[3] }
    })
}
