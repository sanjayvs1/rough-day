# Rough Day

See how any website breaks on a bad day: https://sanjayvs.com/rough-day/

`extension/` tests whatever site is open in Chrome or Edge. It swaps in long names, huge numbers, a longer language, right-to-left text, 200% text and broken images, then outlines only the breaks that weren't there before. It also has vision filters and a contrast check that suggests the nearest passing colour.

To install it, open `chrome://extensions`, turn on Developer mode, choose Load unpacked and pick the `extension` folder. It can only read a page after you click its button, and it sends nothing anywhere.

It doesn't test text inside frames, web components or editors.

## What's here

- `index.html` is the home page. Its demo runs the extension's own files on the page.
- `extension/` is the Chrome and Edge extension. `rough-day-extension.zip` is the same files, packed for download, so rebuild it after any change.
- `tools.html` holds five paste-in tools for a component, screenshot, palette, icon or error message.

There is no build step and no tracking. Run it locally with `python -m http.server`.
