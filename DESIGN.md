# Unmask design foundation

Write **Unmask** in prose and use `unmask.` as the wordmark. Keep the letters off-white and the dot Acid Lime. The tagline is "See beyond the surface."

Unmask is an AI-powered facial image forensics tool and a guide to the research behind it. The visual direction is **Minimal Digital Forensics**: keep the interface quiet so an image, an annotation, or a research figure can command attention. Use short, plain labels. A Real prediction is a model output and does not establish authenticity.

## Color

[`src/index.css`](src/index.css) is the source of truth. Use the semantic Tailwind utilities or their CSS variables.

| Token                | Hex       | Use                           |
| -------------------- | --------- | ----------------------------- |
| `background`         | `#0C0D0E` | Page canvas                   |
| `surface`            | `#151719` | Header, footer, raised panels |
| `secondary`          | `#1C1F22` | Secondary surfaces and hover  |
| `border`             | `#272A2D` | Structural lines              |
| `primary`            | `#C5F785` | Wordmark dot, primary action  |
| `primary-foreground` | `#10150B` | Text on lime                  |
| `foreground`         | `#F4F4F5` | Titles and body copy          |
| `muted-foreground`   | `#92979E` | Secondary copy and metadata   |
| `success`            | `#34D399` | Positive states, Real         |
| `destructive`        | `#FB7185` | Errors, Fake                  |
| `warning`            | `#FBBF24` | Warnings and uncertainty      |
| `information`        | `#60A5FA` | Informational states          |

Treat 70% neutral canvas, 25% surfaces and structure, and 5% accent as a rough visual balance. Reserve lime for the brand and primary actions. Pair outcome colors with text. The quiet `border` token separates regions; use `input` for stronger control outlines and `ring` for keyboard focus. shadcn aliases pick up the same palette: `card` and `popover` use `surface`, and `accent` uses `secondary`.

## Type and layout

| Role                  | Family        | Size and treatment                                                                  |
| --------------------- | ------------- | ----------------------------------------------------------------------------------- |
| Wordmark              | Space Grotesk | 30 px in the header, 36 px in the footer. Bold with tight spacing.                  |
| Headings              | Space Grotesk | H1 40 to 72 px, H2 28 to 44 px, H3 20 to 26 px. Fluid sizing with 1.12 line height. |
| Body and controls     | Inter         | 16 px body, 14 px navigation and buttons. Use 1.625 body line height.               |
| Technical annotations | IBM Plex Mono | Start at 12 px for short metadata. Use tabular figures in numeric comparisons.      |

Fonts ship with the build. Keep prose left-aligned and below about 80 characters per line. The shell has a 76 rem maximum width and gutters from 1 to 3 rem, with extra room for device safe areas. At 40 rem and above, navigation sits beside the wordmark. Below that, all routes remain visible on their own row. A short lime mark identifies the current route, and the footer anchors short pages.

Use the spacing scale in Tailwind and separate sections with space or a single rule before reaching for a card. The base radius is 8 px; the shared `Button` uses 6 px and a 44 px minimum height. Use its outline variant for secondary actions and retain native link behavior for destinations.

## Interaction

Keep keyboard focus visible, give icon-only controls names, and keep actions distinct from links. For short feedback, use `--motion-fast` (160 ms) and `--motion-ease`. Animate only transform or opacity and skip the movement under `prefers-reduced-motion`. When a feature uses Motion, honor the same preference and keep presentation separate from inference.

Use face boxes and crop previews only when the backend returns them. Let annotations explain what the model received; avoid scan effects that imply work or progress the system cannot report.
