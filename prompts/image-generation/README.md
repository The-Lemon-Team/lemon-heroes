# Image Generation Prompts

Prompts used to generate character avatar / showcase images for Lemon Universe.
Each file contains the verbatim prompt text plus the generation metadata known from the session.

| # | File | Character | Style | Generator | Result |
|---|------|-----------|-------|-----------|--------|
| 1 | [alisa-realistic-v1.md](./alisa-realistic-v1.md) | Alisa (`actor-alisa`) | Realistic cinematic | `generate_image` (image-generator subagent) | Generated, rejected (rounded bob, candid look) |
| 2 | [alisa-realistic-v2.md](./alisa-realistic-v2.md) | Alisa (`actor-alisa`) | Realistic cinematic | `generate_image` | Generated, refined further |
| 3 | [alisa-realistic-v3.md](./alisa-realistic-v3.md) | Alisa (`actor-alisa`) | Realistic cinematic | `generate_image` | Generated; kept as `public/avatars/alisa-human.jpg` |
| 4 | [alisa-cartoon-cyber-glasses-generate-image.md](./alisa-cartoon-cyber-glasses-generate-image.md) | Alisa (`actor-alisa`) | Stylized cartoon + cyber glasses | `generate_image` | **Failed** — quota exceeded (HTTP 429), no image produced |
| 5 | [alisa-cartoon-nano-banana.md](./alisa-cartoon-nano-banana.md) | Alisa (`actor-alisa`) | Stylized cartoon + cyber glasses | Gemini Nano Banana (run manually by the user) | Used for the cartoon avatar (`public/avatars/alisa.png`, cropped) |
| 6 | [ansy-cartoon-nano-banana.md](./ansy-cartoon-nano-banana.md) | Ansy (`actor-ansy`) | Stylized cartoon | Gemini Nano Banana (run manually by the user) | Prompt only — result not tracked in this repo |
| 7 | [yunosha-cartoon-v4.md](./yunosha-cartoon-v4.md) | Yunosha (`actor-yunosha`) | Stylized cartoon + eco-futuristic city | `generate_image` (image-generator subagent) | Generated (4 iterations); saved as `web/public/avatars/yunosha.jpg` |

## Notes

- Prompts 1-4 were extracted verbatim from the `generate_image` tool calls of the two image-generator subagents.
- Prompts 5-6 are the ready-to-paste Gemini Nano Banana prompts written in chat, copied verbatim.
- The links between prompt and output file are as known from the session history; `public/avatars/alisa-human.png` has no recorded generating prompt in this log.
- Generation date: 2026-11-29.
