// deck_core.js
// This file holds the DATA and the LOGIC. It does not know about Discord.

// --- 2024 RULES DATA ---
const DECK_DATA = {
    "Vizier": { type: "Legendary", image: "", desc: "Ask a question in meditation and receive a truthful answer." },
    "Sun": { type: "Legendary", image: "", desc: "You gain a Wondrous Item and **1 Level**." },
    "Moon": { type: "Legendary", image: "", desc: "You get 1d3 Wishes." },
    "Star": { type: "Legendary", image: "", desc: "Increase one ability score by 2." },
    "Comet": { type: "Legendary", image: "", desc: "Defeat the next monster single-handedly to gain **1 Level**." },
    "The Fates": { type: "Legendary", image: "", desc: "Erase one event as if it never happened." },
    "Throne": { type: "Legendary", image: "", desc: "Gain Persuasion expertise and a small keep." },
    "Key": { type: "Rare", image: "", desc: "A rare or rarer magic weapon appears." },
    "Knight": { type: "Rare", image: "", desc: "You gain the service of a **Fighter Sidekick**." },
    "Gem": { type: "Wealth", image: "", desc: "Jewelry worth 50,000 gp appears." },
    "Talons": { type: "Disaster", desc: "All magic items you carry disintegrate." },
    "The Void": { type: "Disaster", image: "", desc: "Your soul is trapped in an object elsewhere." },
    "Flames": { type: "Disaster", image: "", desc: "A powerful devil becomes your enemy." },
    "Skull": { type: "Disaster", image: "", desc: "Summon an Avatar of Death you must fight alone." },
    "Ruin": { type: "Disaster", image: "", desc: "All non-magical wealth/property is lost." },
    "Euryale": { type: "Curse", image: "", desc: "Disadvantage on **all Saving Throws**." },
    "Rogue": { type: "Enmity", image: "", desc: "An NPC becomes hostile toward you." },
    "Balance": { type: "Alteration", image: "", desc: "Your alignment changes." },
    "Fool": { type: "Curse", image: "", desc: "You **Lose 1 Level** and draw again." },
    "Jester": { type: "Benefit", image: "", desc: "You **Gain 1 Level**, OR draw two additional cards." },
    "Idiot": { type: "Curse", image: "", desc: "Disadvantage on Int checks/saves. You **can** draw one additional card." },
    "Donjon": { type: "Disaster", image: "", desc: "You are imprisoned in an extradimensional sphere." },
};

// Global State (In memory)
const serverDecks = new Map();

function resetDeck(guildId) {
    serverDecks.set(guildId, Object.keys(DECK_DATA));
}

function getDeck(guildId) {
    if (!serverDecks.has(guildId)) resetDeck(guildId);
    return serverDecks.get(guildId);
}

function getDeckSize(guildId) {
    return getDeck(guildId).length;
}

// --- THE CORE GAME LOOP ---
// 'adapter' is an object that defines HOW to show things (Discord or Console)
async function processDrawLoop(adapter, guildId, initialAmount) {
    let currentDeck = getDeck(guildId);
    let cardsToDraw = initialAmount;

    while (cardsToDraw > 0) {
        cardsToDraw--;

        // 1. Auto-Shuffle Check
        const isStale = currentDeck.every(name => name === "Fool" || name === "Jester");
        if (currentDeck.length === 0 || (currentDeck.length <= 2 && isStale)) {
            resetDeck(guildId);
            currentDeck = getDeck(guildId);
            await adapter.notify(
                "🔄 Fate Resets...", 
                "Only the **Fool** and **Jester** remained (or deck empty). **Auto-shuffled!**",
                "BLUE"
            );
            await adapter.pause(2000);
        }

        // 2. Pick Card
        const randomIndex = Math.floor(Math.random() * currentDeck.length);
        const cardName = currentDeck[randomIndex];
        const cardInfo = DECK_DATA[cardName];

        if (cardName !== "Fool" && cardName !== "Jester") {
            currentDeck.splice(randomIndex, 1);
        }

        // 3. Show Card
        let color = "GRAY";
        if (cardInfo.type === "Disaster") color = "RED";
        else if (cardInfo.type === "Curse") color = "PURPLE";
        else if (cardInfo.type === "Legendary") color = "GOLD";
        else if (cardInfo.type === "Wealth") color = "GREEN";
        else if (cardInfo.type === "Benefit") color = "GREEN";

        // We send the request to the adapter to display the card
        // The adapter returns a "message handle" allowing us to attach buttons later if needed
        const msgHandle = await adapter.showCard(cardName, cardInfo, color);

        // 4. Logic & Interactions
        
        // -- FOOL --
        if (cardName === "Fool") {
            cardsToDraw++;
            await adapter.notify("🃏 The Fool!", "Fate forces you to draw again...", "PURPLE");
            await adapter.pause(1500);
        }

        // -- JESTER --
        if (cardName === "Jester") {
            // Ask the adapter to get a choice from the user
            const choice = await adapter.askChoice(msgHandle, "JESTER"); 
            if (choice === "DRAW_2") {
                cardsToDraw += 2;
                await adapter.notify("🃏 Choice Made", "You chose to draw 2 more cards!", "RED");
            } else {
                await adapter.notify("✨ Choice Made", "You gain 1 Level.", "GREEN");
            }
        }

        // -- IDIOT --
        if (cardName === "Idiot") {
            const choice = await adapter.askChoice(msgHandle, "IDIOT");
            if (choice === "DRAW_1") {
                cardsToDraw++;
                await adapter.notify("🥴 Choice Made", "You draw another card in confusion...", "RED");
            } else {
                await adapter.notify("🛑 Choice Made", "You stop drawing.", "GRAY");
            }
        }

        // Save State
        serverDecks.set(guildId, currentDeck);

        if (cardsToDraw > 0) await adapter.pause(1500);
    }
}

module.exports = { processDrawLoop, resetDeck, getDeckSize };