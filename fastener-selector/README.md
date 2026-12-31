# Fastener tooling selector

An offline English demo of a mechanical tooling selection workflow inspired by an Atlas Copco co-op project. Enter a screw's dimensions, review a proposed bill of materials (BOM), choose component revisions and generate a simulated CAD replacement plan.

The catalog, dimensions, selection logic, assembly names and IDs are fictional. This independent demonstration has no connection to Windchill or CAD software. Do not use its output for design, procurement or manufacturing.

## Run locally

Download or clone the review branch and extract the folder. Open `index.html` in a modern browser with JavaScript enabled. Keep `app.js`, `selector.js` and `style.css` beside it. No package installation, accounts, macros or external services are required.

If the browser restricts local scripts, run the following command **inside the fastener-selector directory** and visit [the local demo](http://127.0.0.1:8000/).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

## Try a complete selection

1. Start with **Inline driver · Standard fit**. The preview shows size M for a 4 mm shank, 8 mm head and 30 mm overall length. Edit any input and click **Run selection** to recalculate.
2. Review the five BOM lines and edit the generated assembly name if needed. Select **Review catalog**.
3. Search for `DEMO*02` and choose guide sleeve revision B. The other four lines have a single match each. Clearing the filter preserves your choices.
4. Click **Add to workspace**. Verify the revisions and download the BOM as CSV. Select **Create demo number**.
5. Click **Simulate CAD handoff**. The five template slots account for six instances because the jaw has quantity two. Export the JSON plan to inspect the inputs, warnings, selected revisions and slot assignments.

The workspace holds one assembly in memory. Editing dimensions discards downstream selections. Changing a name or revision invalidates the assigned number. Reset restores the default example. Reloading clears the session and restarts numbering. No records are saved outside the page unless you download an export.

## Explore the mock rules

The drawing is schematic. Length includes the head. The three limits shown in the preview follow the same order as the inputs. Automatic selection takes the first available size that covers all three dimensions, including the boundary.

| Size | Max. shank (mm) | Max. head (mm) | Max. length (mm) |
| --- | ---: | ---: | ---: |
| S | 3 | 7 | 22 |
| M | 6 | 13 | 46 |
| L | 9 | 19 | 72 |

| Example | What to check |
| --- | --- |
| Offset driver · Catalog gap | Size S is absent. Review and accept the proposed M before continuing. |
| Vacuum pickup · Override | Size L was selected manually. An undersized or unavailable override blocks selection. |
| Long screw · No match | The length exceeds all three sizes. No partial BOM can enter the workspace. |

## Implementation and tests

- `selector.js` defines the example catalog, matching, revision validation and exports.
- `app.js` handles the four review steps and browser downloads.
- `index.html` and `style.css` contain the interface and original schematic illustrations.

Run the dependency-free test suite from this directory with Node.js 20 or later.

```sh
node --test selector.test.js
```
