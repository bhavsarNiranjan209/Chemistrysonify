export const siteConfig = {
  siteUrl: 'https://chemistrysonify.example',
  feedbackUrl: '',
}
export const isPlaceholder = new URL(siteConfig.siteUrl).hostname.endsWith('.example')
