# Decisions

## 2026-12-03, credential-only connectors

- The store is for accounts a person connects to an assistant. A connector that answers without an API key, personal access token, or sign-in is not listed. Wikipedia, weather, dictionaries, public package lookups, news feeds, and keyless documentation servers were removed for that reason.
- A hosted MCP server is listed when an initialize call without a credential is rejected, or a tool call is rejected, and the browser can reach it directly or through `workers/agora-connectors`. The Worker allowlist is generated from those hosts. Tokens are not sent to any other host.
- Hugging Face, Exa, Firecrawl, and Kaggle stayed off the list because their hosted servers returned data with no credential. Shopify's merchant server moved to `https://setup.shopify.com/mcp`. Store data there still requires sign-in.

## 2026-11-28, agents, vision, offline

- Built-in agents are separate bots, not a model menu. Memory notes are stored with an agent id. Sync still uses chats, memory, and settings. Settings carry `agentProfiles` keyed by agent id, and that object is only the name, emoji, description, instructions, tools, and examples.
- The picture helper is shown as Agora vision. The status line says Agora 1.0 even when a built-in weight file answers.
- The shell cache stays same-origin. Model hosts go in `agora-runtime-v1` only after a download.

## 2026-11-28, account sync

- Sync is optional and has no email address. `POST /account` returns a random id and secret once. The Worker stores SHA-256 of the secret and compares it in constant time. The browser keeps `id.secret` and shows it as text and a QR code drawn on the page.
- The copy is chats (with the agents those chats belong to), memory, and settings. Ratings and routines stay on the device. A write sends the version it last read. A different version gets 409 and the server copy, and the page asks which device to keep.
- The Worker allows `https://xxnoelw.github.io` and localhost. It does not call a model provider.

## 2026-11-12, student training

- The student checkpoint is `Qwen/Qwen2.5-1.5B-Instruct`. The Hugging Face model card (`cardData.license` and the `license:apache-2.0` tag) says Apache 2.0. Checked 2026-11-12 at `https://huggingface.co/api/models/Qwen/Qwen2.5-1.5B-Instruct`. The license file is on that model repo. No other student id was invented.
- Training runs on Kaggle, not in the browser. The site only explains the steps and displays a metrics file the notebook wrote.
- The holdout is a fixed-seed slice and is not used for training. Before and after use that same slice.

## 2026-11-12, teachers

- The spec wants API keys on a server. This site is static GitHub Pages and has no server. The visitor pastes their own OpenRouter key. It is stored only in this browser (`agona:openrouter-key`), apart from the rest of the saved data, so a downloaded copy does not include it. A "Forget key" button deletes it. The key is sent only to `https://openrouter.ai`. The log and the screen mask it.
- On the public model list checked on 2026-11-12 there was no free Qwen, DeepSeek, Llama, or Mistral id. A later live call showed `google/gemma-4-26b-a4b-it:free` returning a provider error and `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` returning an empty answer field. Defaults are free models from the live list, preferring non-reasoning instruct models, and those two families when they are listed. No model id is invented. A provider error is retried once, then the next free model is tried. The error message and code are shown. The key is not.
- Teacher text is untrusted data. A person must approve an example before it can be downloaded for training.
- The Kaggle training notebook is the next step. This change does not start a training run.

## 2026-11-12, first shell

- The product name is Agona. The repo stays `agora.bot`.
- The local helper is WebLLM `0.2.87`. Desktop default is Qwen2.5 Coder 7B. Phones and devices that report 4 GB or less start on Qwen2.5 0.5B.
- No Google Fonts request. The font stack is Inter, Geist, then the usual sans-serif fonts.
- Jobs are split with rules, because a tiny model is unreliable at JSON.
- Shared notes are not a git history. If two agents would write the same file, the second gets a new name, and one older copy is kept.
