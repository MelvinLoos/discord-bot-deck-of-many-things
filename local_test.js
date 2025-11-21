const readline = require('readline');
const { processDrawLoop, resetDeck, getDeckSize } = require('./deck_core'); // IMPORT THE SAME BRAIN

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise(r => rl.question(q, r));

// --- THE ADAPTER (Translates logic to Console) ---
class ConsoleAdapter {
    async pause(ms) {
        // We skip pause in tests for speed, or keep it small
        return new Promise(r => setTimeout(r, 500)); 
    }

    async notify(title, desc, color) {
        console.log(`\n[NOTICE: ${color}] ${title} - ${desc}`);
    }

    async showCard(name, info, color) {
        console.log(`\n--------------------------------`);
        console.log(`🎴 DRAWN: ${name} (${info.type}) [${color}]`);
        console.log(`   ${info.desc}`);
        console.log(`--------------------------------`);
        return name; // In console, we just pass the name as the handle
    }

    async askChoice(handle, type) {
        console.log(`\n??? INTERACTION REQUIRED FOR: ${handle} ???`);
        if (type === "JESTER") {
            const ans = await ask("   [1] Gain 1 Level\n   [2] Draw 2 More\n   > Choose (1/2): ");
            return (ans.trim() === '2') ? "DRAW_2" : "LEVEL";
        } 
        else if (type === "IDIOT") {
            const ans = await ask("   [1] Decline\n   [2] Draw 1 More\n   > Choose (1/2): ");
            return (ans.trim() === '2') ? "DRAW_1" : "STOP";
        }
    }
}

// --- CLI LOOP ---
async function main() {
    console.log("loaded deck_core.js...");
    const fakeGuildId = "local_test_guild";

    while (true) {
        const input = await ask(`\n[Cards Left: ${getDeckSize(fakeGuildId)}] Enter command (draw N, shuffle, exit): `);
        const [cmd, arg] = input.split(' ');

        if (cmd === 'exit') process.exit(0);
        
        if (cmd === 'shuffle') {
            resetDeck(fakeGuildId);
            console.log("Deck shuffled.");
        }
        
        if (cmd === 'draw') {
            const amount = parseInt(arg) || 1;
            const adapter = new ConsoleAdapter();
            // RUN THE EXACT SAME LOGIC AS THE BOT
            await processDrawLoop(adapter, fakeGuildId, amount); 
        }
    }
}

main();