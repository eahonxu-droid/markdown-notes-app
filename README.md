# Markdown Notes App

A two-pane Markdown notebook built with plain HTML, CSS, and vanilla JavaScript. It stores notes locally, renders a safe subset of Markdown in real time, and runs anywhere a static file can be served - no frameworks, build tools, or external libraries.

## Quick Start
1. Download or clone this folder.
2. Double-click `index.html` or run a static server (for example, `npx serve` from this directory) and open the reported URL.
3. Create a note, type in the editor, and watch the live preview update as you go.

## Core Features
- **Two-pane workspace**: Sidebar with search, highlighting, and note management on the left; editor + live Markdown preview on the right.
- **Full CRUD**: Create, rename (modal), delete with confirmation, and auto-title generation from the first non-blank line (fallback `Untitled`).
- **Autosave + manual save**: Debounced autosave on input plus `Ctrl/Cmd + S` for an explicit save - both surface toast feedback.
- **Search + highlight**: Case-insensitive search across titles and content, with inline highlighting of matches in the list.
- **Import / export**: Export all notes as JSON; import replaces existing notes after confirmation and sanity checks.
- **Safe Markdown parser**: Custom renderer with HTML escaping that supports headings (`#`, `##`, `###`), emphasis, inline/code blocks, links, and unordered lists.
- **Offline-first UX**: Notes and preferences live entirely in `localStorage`; nothing ever leaves the browser.

## Markdown Subset
| Syntax | Result |
| --- | --- |
| `#`, `##`, `###` | Headings level 1-3 |
| `- item` | Unordered list |
| `**bold**` | Bold text |
| `*italic*` | Italic text |
| `` `inline code` `` | Inline code |
| <code>&#96;&#96;&#96;</code> (multiline) | Code block with preserved spacing |
| `[label](https://example.com)` | External link opened safely |

Any raw HTML is escaped before rendering to prevent injection.

## Keyboard & Accessibility
- `Ctrl/Cmd + S` -> Manual save + toast feedback
- `Esc` -> Close the rename modal if it is open
- Buttons are reachable via keyboard focus, and form controls expose `aria` labels where necessary.

## File Overview
| File | Role |
| --- | --- |
| `index.html` | Markup for the two-pane layout, modal, file input, and toast container. |
| `styles.css` | Responsive styling, focus states, sidebar/editor theming, modal & toast presentation. |
| `app.js` | Application state, CRUD logic, persistence, Markdown parsing, import/export, and UI bindings. |
| `README.md` | This guide. |

## Data & Privacy
- Notes persist via `localStorage` under the key `markdownNotesApp:v1`.
- Importing replaces the existing list after you confirm, while exporting generates a timestamped JSON file.
- History never leaves the browser; clearing site data wipes the notes.
