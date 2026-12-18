# NoStoreUpsells

An [Equicord](https://github.com/Equicord/Equicord) plugin that removes what Discord uses to sell you things.
Every item has its own switch in the plugin settings:

- Shop tab above your direct messages
- Nitro tab above your direct messages
- Quests tab above your direct messages
- The "invite a friend / get Nitro" pop-ups next to those tabs
- "Get Nitro" pop-ups and locks elsewhere (the client is told you already have Nitro; nothing is bought and nothing is unlocked on Discord's servers)

Not covered, because Equicord's **Declutter** plugin already does them: gift button, server boost bar, billing settings.
Discord has other places that promote paid features and this plugin does not claim to find all of them; issues and pull requests are welcome.

## Install

This is a userplugin, so Equicord has to be built from source (see the [Equicord docs](https://docs.equicord.org/installing/custom-plugin/)).
You need git, Node.js LTS and pnpm.

```bash
git clone https://github.com/Equicord/Equicord
cd Equicord
git clone https://github.com/ccccri/no-store-upsells src/userplugins/noStoreUpsells
pnpm install --frozen-lockfile
pnpm build
```

Then point Equicord (or Equibop's "Equicord Location" in Developer Settings) at the `dist` folder, restart, and enable **noStoreUpsells** in the plugin list.

## Discord updates

Discord changes its code every few hours and this plugin depends on it. A [workflow](.github/workflows/discord-check.yml) downloads Discord's
current web app four times a day and checks that everything the plugin needs is still there. If not, it opens an issue in this repository
and closes it again when the plugin fits again. Run it yourself with `node tools/check-discord.mjs index.ts`.

## License

GPL-3.0-or-later, same as Equicord.
