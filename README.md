# Perplexity Search for BB

For dimmed locked rows, right-aligned badges and a Thinking-only filter, install the separate [Search Picker](https://github.com/adsyde/bb-plugin-search-picker). The stock BB menu only lists selectable models. Use /plan to check the current subscription on the [account page](https://www.perplexity.ai/account/details); /refresh also updates the plan. Unrecognized plans are not inferred from locked models.

Experimental Windows x64 ACP adapter, not a standalone BB SDK package. Unofficial. No fallback to Computer. Billing is not verified.

With BB installed, run `./install.ps1` from PowerShell to set up a local runtime and register Search. Fresh-machine installation is experimental. Downloads [Node LTS](https://nodejs.org/dist/) and [Brave](https://github.com/brave/brave-browser/releases) if absent. No automatic security updates.

Use a maintained [Node.js](https://nodejs.org/) runtime and the official [Brave Windows x64 release](https://github.com/brave/brave-browser/releases). Verify the archive digest and extract it so that the executable is at `%LOCALAPPDATA%\BB-Search\browser\brave.exe`. Keep Brave updated manually. Run `npm install --ignore-scripts` in this directory and configure BB's custom ACP agent with ID `perplexity-search`, command set to the absolute Node executable path, and the absolute path to search.mjs as its sole argument.

Send /login as a standalone message, sign in directly on [Perplexity](https://www.perplexity.ai/), select Search and close the window. Send /refresh or /models to read the site menu. BB may cache models. Locked entries are labelled and rejected, not disabled visually. Thinking labels reflect website metadata, not a separate reasoning control. Use one thread at a time. Text prompts go to the website. A five-minute idle timeout closes the browser and loses conversation context. Website selectors and completion detection can break. No account-plan inference.
