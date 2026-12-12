export const siteConfig = {
  siteUrl: 'https://chemistrysonify.example',
  mathSonifyUrl: 'https://mathsonify.com',
  feedbackUrl: '',
}
export const isPlaceholder = new URL(siteConfig.siteUrl).hostname.endsWith('.example')
