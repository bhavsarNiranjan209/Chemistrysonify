export const contact = {
  hello: 'hello@chemistrysonify.com',
  support: 'support@chemistrysonify.com',
  privacy: 'privacy@chemistrysonify.com',
  legal: 'legal@chemistrysonify.com',
}

export const siteConfig = {
  siteUrl: 'https://chemistrysonify.com',
  feedbackUrl: 'mailto:' + contact.hello,
  showFeedbackLink: false,
}
export const isPlaceholder = new URL(siteConfig.siteUrl).hostname.endsWith('.example')
