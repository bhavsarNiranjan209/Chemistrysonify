import { shareUrl } from '../core/studio-state.js'
import { English } from '../i18n/en.js'
import { exportText, exportTemplates } from '../i18n/exports'

export async function shareScore(
  params: URLSearchParams,
  formula: string,
  name: string | undefined,
  feedback: HTMLElement,
  scientist?: string,
) {
  const subject = [formula, name && name !== formula ? exportText(name) : '']
    .filter(Boolean)
    .join(' · ')
  params.set('subject', subject.slice(0, 120))
  const url = shareUrl(params)
  const title = subject + ' · ChemistrySonify'
  const text = scientist
    ? exportText(exportTemplates.share, { title: subject, name: scientist })
    : subject + ' · ' + exportText('Turn chemistry into sound')
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url })
      feedback.textContent = English.messages.shareSuccess
      return
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        feedback.textContent = English.messages.shareCancelled
        return
      }
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    feedback.textContent = English.messages.copySuccess
  } catch {
    feedback.textContent = 'Copy this link: ' + url
  }
}
