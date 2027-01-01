# Perplexity Search for BB

Experimental Windows x64 ACP adapter, not a standalone BB SDK package. Unofficial. Only the ACP handshake has been tested. Do not rely on it for billing, model selection or complete answers. Select Search on the website before use. No fallback to Computer.

Use a maintained [Node.js](https://nodejs.org/) runtime and the official [Brave Windows x64 release](https://github.com/brave/brave-browser/releases). Verify the archive digest and extract it so that the executable is at `%LOCALAPPDATA%\BB-Search\browser\brave.exe`. Keep Brave updated manually. Run `npm install --ignore-scripts` in this directory and configure BB's custom ACP agent with ID `perplexity-search`, command set to the absolute Node executable path, and the absolute path to search.mjs as its sole argument.

Send /login as a standalone message, sign in directly on [Perplexity](https://www.perplexity.ai/), select Search and close the window. Use one thread at a time. The browser profile stays in local app data, outside the checkout. Text prompts go to the website. A five-minute idle timeout closes the browser and loses conversation context. Website selectors, authentication and response completion are unverified. No subscription detection or automatic updates.
