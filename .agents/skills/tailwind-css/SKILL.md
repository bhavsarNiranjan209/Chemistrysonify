---
name: tailwind-css
description: Style ChemistrySonify Astro components with semantic Tailwind v4 utilities.
---

1. Use src/styles/utilities.css and @tailwindcss/vite. Map colours to the DESIGN.md tokens with @theme inline. The dark variant follows data-theme.
2. Compose new local layouts with utilities; reuse btn, panel, stack and other established component classes. Extract repeated patterns and use @apply only when it makes a shared component clearer.
3. Use the spacing scale and sm/md/lg layout boundaries. Avoid arbitrary values unless a documented measurement requires one.
4. Keep focus-visible outlines and use motion-safe/motion-reduce for animation. Format with the Tailwind Prettier plugin and inspect both themes.
