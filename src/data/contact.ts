export const contact = [
  {
    id: 'before',
    title: 'What should I include in my first message?',
    text: [
      'Start with the outcome you wanted. A subject such as “Water plays in the Library but stays silent in Studio” tells us where to begin. In the first line, name the page and the control you used. Then describe what happened on screen and what you heard. You can write in your preferred language. Keep the exact wording of any message in the language in which it appeared.',
      'A short sequence helps more than a long account of everything you tried. For example, you might have opened the Library, selected oxygen, followed a link to Studio and pressed Play. Tell us which step first looked wrong. If the problem only happens on a second visit, include how you got back to the page. Mention whether reloading changed the result.',
      'Use one thread for each issue. If you later find a simpler example, reply to your original message so both examples stay together. An approximate time and your time zone can help distinguish two incidents. You can leave out your full name, location, school, telephone number and any information about other people.',
    ],
  },
  {
    id: 'audio',
    title: 'Why can I see notes but hear nothing?',
    text: [
      'Start with the volume low. Choose a familiar example such as water, press Play yourself and watch the playback indicator. Browsers can wait for a tap or key press before starting audio. If the indicator advances, check the volume in Studio, the mute setting on the tab and the output selected on your device. Wireless headphones can stay connected in another room.',
      'Try a short sound from another application at the same volume. If that also stays silent, check your device settings before changing your formula. If other applications work, return to the original tab and press Stop before starting again. Tell technical support whether a note preview works, whether a complete score works and whether a downloaded audio file plays in a separate player.',
      'For a sound that cuts out or crackles, note whether it follows a particular instrument, a busy passage or a switch between tabs. Give the formula, tempo and mapping if you know them. A description such as “the third note repeats after I unlock my phone” is enough. Please avoid sending a recording that includes voices or private conversations.',
    ],
  },
  {
    id: 'formula',
    title: 'How do I report a formula or balancing problem?',
    text: [
      'Copy the smallest piece of chemical notation that reproduces the issue. Letter case can change what a formula means. For example, Co represents cobalt while CO represents carbon monoxide. Preserve capital letters, brackets, numbers and charge marks when you paste the example into your message. If you copied it from a document, tell us whether typing the same characters yourself changes the result.',
      'For an equation, show both sides and the arrow you entered. Identify whether the issue occurs while reading the input, checking the balance or playing the result. A coefficient applies to a whole formula. A subscript changes the number of atoms inside that formula. Explain which count you expected and where the displayed count differs.',
      'If the site suggests a balance, copy the suggestion alongside your original input. Equivalent ratios can look different when all coefficients are multiplied by the same number. Tell us if a species disappeared, a charge changed or the interface highlighted the wrong character. Keep the question about the notation or the display. We cannot advise on practical experiments, preparation methods or laboratory conditions.',
    ],
  },
  {
    id: 'data',
    title: 'How do I report a data error?',
    text: [
      'Choose Technical support for a value that looks wrong. Give the element name and symbol, the property label, the displayed value and its unit. Include the page where you saw it, since a table, a detail page and a diagram may round the same number differently. If the site says a value is unavailable, quote that message instead of entering zero.',
      'Link to a public reference that identifies the value you expected. A table heading, edition, record identifier or publication date helps locate it when a source contains several measurements. Mention any conditions printed next to the value. A measurement for a particular isotope, for instance, may answer a different question from a figure for the element as a whole.',
      'For a scientist entry, copy the name of the scientist and the specific work shown on the page. Say whether your correction concerns the date, the attribution, the equation or its musical interpretation. For a disputed attribution, a public archive entry or a citation with a page number helps us compare accounts. Please send a citation instead of a scan of an entire book.',
    ],
  },
  {
    id: 'models',
    title: 'Why does a model look different from my reference?',
    text: [
      'Tell us which subject you opened and whether you used the two dimensional or three dimensional view. For a single element, distinguish the central chemical symbol from the surrounding electron display. The drawing is illustrative. A report about an incorrect electron count needs the element and the count you saw. A report about a clipped symbol needs the screen size and zoom level.',
      'For a molecule, include the displayed name as well as the formula. Different arrangements of the same atoms can share a formula. Check whether the viewer names an example or links to a source record. If you expected a different arrangement, supply its name and a reference that shows the distinction. A missing reference model can still have a playable score.',
      'If a reaction opens, indicate whether you were looking at the whole equation or one participant. Name the side of the equation and the selected species. For a blank view, describe whether the controls, labels and source link still appear. Try the other dimension if available and include any fallback message. You do not need to change browser security settings to help diagnose a display problem.',
    ],
  },
  {
    id: 'export',
    title: 'Where are my exports?',
    text: [
      'Your browser creates audio, images and videos locally. Check your downloads or the app you shared with.',
      'Open the browser’s download list first. Look for the time of the export and check whether the browser marked it complete, blocked or cancelled. On a phone, the share sheet may hand a file directly to another application. Check the destination you picked there. If you closed the sheet before choosing a destination, make a fresh export while the score is still open.',
      'Choose a format that matches your next step. A WAV file contains audio you can listen to. A MIDI file describes musical events and needs an instrument or player to produce sound. A picture captures a visual result. If one format works and another fails, tell us which combination you tried and which application you used to open it.',
      'For a video issue, include the orientation, quality setting and whether the saved file has sound, a picture or both. Say if the preview was correct before the export began. File size and approximate duration are usually enough for an initial report. Keep a local copy until the issue is resolved. We cannot retrieve a download from your device.',
    ],
  },
  {
    id: 'links',
    title: 'Why did my link open a different score?',
    text: [
      'Open the link in a fresh tab and compare the formula and mapping with the original. Some messaging applications shorten the visible text of a link. Use the option to copy the link destination and check whether characters at the end went missing. A plus sign, charge mark or separator can matter. Keep any private information out of links you send us.',
      'A link can carry settings for a score. Your personal browser choices, such as favourite elements, can stay on the device where you chose them. If a colleague sees a different result, compare the page address and the visible settings before comparing the sound. A different playback device or MIDI instrument can affect what you hear.',
      'If a scientist link opens the right work but playback does not begin, tell us whether you opened it directly, followed it from a profile or pasted it into another tab. Include the title and describe the action you expected. A link to a public profile and the name of the item are often enough to reconstruct the route without sharing your browsing history.',
    ],
  },
  {
    id: 'access',
    title: 'How can I report an accessibility barrier?',
    text: [
      'You can report a barrier even if you have no idea what caused it. Tell us which task you were trying to complete and where you got stuck. Examples include a focus outline disappearing in light mode, a dialog that you cannot leave with the keyboard or a label that a screen reader announces twice. Use the words you heard or saw.',
      'If relevant, include your browser, operating system, assistive software and input method. For keyboard navigation, list the last control you could reach, the key you pressed and where focus landed. For a touch issue, tell us whether you were scrolling, selecting an atom or trying to rotate a model. You can describe the effect without disclosing a disability or medical history.',
      'For motion, contrast or reading problems, include the theme, approximate zoom and whether reduced motion was enabled. A cropped picture can help with overlapping text. A written description works too. If another way of completing the task helped, explain it so we can understand what made the difference. Please mention any barrier that prevents you from using an email card itself.',
    ],
  },
  {
    id: 'language',
    title: 'How do I suggest a translation correction?',
    text: [
      'Send the selected language, page name and exact phrase as displayed. Include a few nearby words if the phrase appears in several places. Give your suggested wording and explain the distinction in a sentence. For example, a word that describes a musical key may also describe a keyboard key. Knowing the intended action helps us choose the right meaning.',
      'Keep chemical symbols, element names and units separate in your example. If the issue involves punctuation or text direction, mention which side of the label a number or symbol appeared on. For a clipped translation, tell us whether rotating your phone or changing text size reveals the missing words. A screenshot of just that control can be useful.',
      'Please identify regional preferences when they matter, especially for decimal separators and technical vocabulary. For a correction to a policy, quote the section heading and the sentence that changes the meaning. Use the privacy address for a question about your information and the legal address for a question about permission. Neither request needs a translation of your private correspondence.',
    ],
  },
  {
    id: 'class',
    title: 'Can I use ChemistrySonify with a class?',
    text: [
      'ChemistrySonify is for ages 14 and up. No account is required.',
      'For a lesson question, choose General inquiries and describe the learning goal. You might want learners to compare two scores, explain why a note repeats or identify what an illustration leaves out. Include the amount of time available and whether the class will share one screen or use individual devices. Leave student names, attendance records and class lists out of the message.',
      'Try the example on the equipment you will use before the lesson. Check that sound reaches the intended speakers and that the labels remain legible from the back of the room. Keep an exported example and a short written explanation available for learners who cannot hear the difference. For a listening exercise, change one setting at a time so everyone can follow its effect.',
      'If your school blocks part of the site, tell us which page loads and which feature fails. Ask your local administrator about approved access. Please do not share school passwords or internal network details. For a question about publishing teaching material, describe what you plan to reproduce and where it will appear.',
    ],
  },
  {
    id: 'rights',
    title: 'Where should I send a privacy or permissions request?',
    text: [
      'Choose Privacy requests if you want to ask what happened to a message, correct personal details or request deletion of correspondence. Write from the address you originally used when possible. Give the approximate date and subject so the relevant thread can be located. If you cannot use that address anymore, explain the situation without attaching identity documents.',
      'Choose the legal card for copyright questions, attribution concerns or permission to reuse site material. Identify the specific text, image, recording or code you mean. Include a public link to the original work if available. If you represent someone else, explain your role. Describe the change or permission you are seeking, including whether the material will be sold or distributed publicly.',
      'Some issues involve both personal information and ownership. For instance, a screenshot might contain your name and reproduce your artwork. Start with the most urgent concern and mention the second issue briefly. Sending one carefully limited message reduces the number of copies of sensitive material. Keep private evidence out of public links and wait for guidance before sending large attachments.',
    ],
  },
  {
    id: 'follow',
    title: 'What happens after I send a message?',
    text: [
      'An email card opens your usual mail application. Check the recipient, subject, attachments and signature before you send. If nothing opens, copy the address printed on the card into your preferred email service. Check your sent folder if you are unsure whether the message left your device. Opening a card alone does not submit a report.',
      'If you receive a delivery failure, compare the recipient with the address on this page. Keep the failure notice for your own records. It can contain private routing information. For a follow up, use the same subject and add any new detail that changes the example. A technical investigation or a source correction may take longer than an initial reply.',
      'We cannot handle emergencies or provide individual medical, chemical safety or financial advice. Do not send passwords, payment information, verification codes or confidential research. If someone claiming to represent the project asks for those details, stop the exchange and use the address printed on the relevant card to describe what happened.',
    ],
  },
  {
    id: 'ideas',
    title: 'How can I propose a collaboration?',
    text: [
      'Use General inquiries and introduce the project in a few sentences. Describe who would use the result, what you can contribute and what you would like us to do. A public example of a lesson, exhibit or performance is easier to review than an unsolicited folder of files. Mention a deadline if there is one and explain which part of the proposal depends on it.',
      'For music projects, tell us whether you want to use an existing export, arrange a score for live players or demonstrate the instrument on stage. For research, describe the question and the public sources you intend to compare. If your proposal involves participants, keep their information out of the introduction. Please wait for an explicit agreement before naming ChemistrySonify as a partner.',
    ],
  },
] as const
