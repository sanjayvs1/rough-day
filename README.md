# Rough Day

Five free browser tools that show your design on its worst day.

- **Worst Case** renders your HTML with long names, no data, huge numbers, longer languages, right-to-left text, 200% text and broken images, then marks what breaks.
- **Squint** shows a screenshot blurred, in glare, on a dim screen, or with simulated colour blindness.
- **Near Pass** finds the closest shade of a colour that meets a WCAG contrast ratio.
- **Small Fry** previews an icon in tabs, home screens and notifications.
- **Sorry State** checks an English error message for blame, jargon and dead ends.

It is a static site with no build step and no tracking. What you paste or drop in isn't uploaded. Fonts load from Google Fonts.

Run it locally with `python -m http.server`, then open the address it prints.

## Browser extension

`extension/` tests whatever site is open in Chrome or Edge. It swaps in long names, huge numbers, a longer language, right-to-left text, 200% text and broken images, then outlines only the breaks that weren't there before. It also has vision filters and a contrast check that suggests the nearest passing colour.

To install it, open `chrome://extensions`, turn on Developer mode, choose Load unpacked and pick the `extension` folder. It can only read a page after you click its button, and it sends nothing anywhere.

It doesn't test text inside frames, web components or editors.
