/*
 * NoStoreUpsells: removes the Shop, Nitro and Quests entries and the pop-ups that try to sell you things.
 * Every item has its own switch. SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import definePlugin, { OptionType } from "@utils/types";
import { OverridePremiumTypeStore } from "@webpack/common";

const settings = definePluginSettings({
    hideShop: {
        type: OptionType.BOOLEAN,
        description: "Remove the Shop tab above your direct messages.",
        default: true,
        restartNeeded: true
    },
    hideNitro: {
        type: OptionType.BOOLEAN,
        description: "Remove the Nitro tab above your direct messages.",
        default: true,
        restartNeeded: true
    },
    hideQuests: {
        type: OptionType.BOOLEAN,
        description: "Remove the Quests tab above your direct messages.",
        default: true,
        restartNeeded: true
    },
    hideReferralPopups: {
        type: OptionType.BOOLEAN,
        description: "Remove the \"invite a friend / get Nitro\" pop-ups that appear next to those tabs.",
        default: true,
        restartNeeded: true
    },
    hideNitroUpsells: {
        type: OptionType.BOOLEAN,
        description: "Stop the \"Get Nitro\" pop-ups and locks everywhere else (the client is told you already have Nitro; nothing is bought and no feature is unlocked on Discord's servers).",
        default: true,
        onChange: () => apply()
    }
});

function apply() {
    const state = OverridePremiumTypeStore.getState();
    state.premiumTypeOverride = settings.store.hideNitroUpsells ? 2 : undefined;
}

export default definePlugin({
    name: "NoStoreUpsells",
    description: "Removes the Shop, Nitro and Quests tabs and the pop-ups that try to sell you things, each with its own switch.",
    authors: [{ name: "ccccri", id: 0n }],
    settings,
    patches: [
        {
            find: 'tutorialId:"direct-messages"',
            replacement: {
                match: /\.COLLECTIBLES_SHOP\),listItemRef:(?:(?!"discord-shop"\)).)*"discord-shop"\)/,
                replace: "$&&&void 0"
            },
            predicate: () => settings.store.hideShop
        },
        {
            find: 'tutorialId:"direct-messages"',
            replacement: {
                match: /"nitro-tab-group"\)/,
                replace: "$&&&void 0"
            },
            predicate: () => settings.store.hideNitro
        },
        {
            find: 'tutorialId:"direct-messages"',
            replacement: {
                match: /\.QUEST_HOME\)\},"quests"\)/,
                replace: "$&&&void 0"
            },
            predicate: () => settings.store.hideQuests
        },
        {
            find: 'tutorialId:"direct-messages"',
            replacement: {
                match: /(\.jsx\)\(\i,\{theme:\i,showLibrary:\i,hasLibraryApplication:\i,storeLink:\i,homeLink:\i,selectionPath:\i,premiumTabSelected:\i,shouldShowNitroTab:\i,)showReferralProgramPopover:\i,canShowReferralIncentivePopover:\i,/,
                replace: "$1showReferralProgramPopover:!1,canShowReferralIncentivePopover:!1,"
            },
            predicate: () => settings.store.hideReferralPopups
        }
    ],
    flux: {
        CONNECTION_OPEN() {
            if (settings.store.hideNitroUpsells) apply();
        }
    },
    start: apply,
    stop() {
        OverridePremiumTypeStore.getState().premiumTypeOverride = undefined;
    }
});
