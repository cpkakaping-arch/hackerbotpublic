const fs = require("fs");
const pino = require("pino");

const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion
} = require("@whiskeysockets/baileys");

const config = require("./config");
global.connectionChoiceDone = false;

const handleCommands =
    require("./commands/handler");

const clearTerminal = (seconds = 20) => {
    setTimeout(() => {
        console.clear();
    }, seconds * 1000);
};

// ======================
// 📦 LOAD COMMANDS
// ======================

const commands = new Map();

const files =
    fs.readdirSync("./commands");

for (const file of files) {

    if (
        file.endsWith(".js") &&
        ![
            "handler.js",
            "cmd_infos.js"
        ].includes(file)
    ) {

        const command =
            require(`./commands/${file}`);

        if (command?.name) {
            commands.set(command.name, command);
        }
    }
}

// ======================
// 🚀 START BOT
// ======================

async function startBot() {

console.log(`🚀 ${config.botName} STARTING...`);

const { state, saveCreds } =
    await useMultiFileAuthState("./auth");

const { version, isLatest } =
    await fetchLatestBaileysVersion();

console.log("Version WhatsApp :", version);
console.log("Version à jour :", isLatest);


let isConnected = false;
let usePairing = false;




// ======================
// 🔌 CREATION SOCKET
// ======================

const sock = makeWASocket({

    version,

    auth: state,

    logger: pino({ level: "silent" }),

    printQRInTerminal: false,

    browser: [
        "Ubuntu",
        "Chrome",
        "20.0.04"
    ],

    syncFullHistory: false
});

// ======================
// 🔑 CHOIX QR OU PAIRING
// ======================

if (!state.creds.registered) {

    const readline = require("readline");

    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });


    const question = (text) => {
        return new Promise(resolve => {
            rl.question(text, resolve);
        });
    };


    const choice = await question(
        "\nConnexion par :\n1️⃣ QR Code\n2️⃣ Pairing Code\n\nChoix : "
    );


    // ======================
    // 🔑 PAIRING CODE
    // ======================


    if (choice.trim() === "2") {

        const number = await question(
            "\n📱 Numéro WhatsApp (ex: 33612345678) : "
        );


        try {

            const code =
                await sock.requestPairingCode(number.trim());

            
                    console.log(`
                ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
                🔗 CONNEXION WHATSAPP

                ✅ Code de connexion généré

                🔑 Pairing Code :
                ${code}

                📱 Sur ton téléphone :

                1️⃣ Ouvre WhatsApp

                2️⃣ Va dans :
                Paramètres
                → Appareils connectés

                3️⃣ Clique sur :
                "Connecter un appareil"

                4️⃣ Choisis :
                "Connecter avec un numéro de téléphone"

                5️⃣ Entre ce code :

                ${code}

                ⏳ Ce code expire rapidement.
                ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
                `);


        } catch (err) {

            console.error(
                "❌ Erreur pairing :",
                err.message
            );

        }

    }


    rl.close();

}




// ======================
// 💾 SAUVEGARDE SESSION
// ======================

sock.ev.on("creds.update", saveCreds);


// ======================
// 📡 CONNECTION HANDLER
// ======================

sock.ev.on("connection.update", (update) => {

    const { connection, lastDisconnect, qr } = update;


    // ======================
    // 📱 QR CODE
    // ======================

    if (qr && !isConnected && !usePairing) {

        console.log("\n📱 SCAN CE QR CODE :\n");

        const qrcode = require("qrcode-terminal");

        qrcode.generate(qr, { small: true });
    }



    // ======================
    // ✅ CONNECTÉ
    // ======================

    if (connection === "open") {

        isConnected = true;

        console.log("\n✅ BOT CONNECTÉ");
        console.log(`🏢 ${config.org}`);

        clearTerminal();
    }



    // ======================
    // ❌ DÉCONNEXION
    // ======================

    if (connection === "close") {

        isConnected = false;

        const statusCode =
            lastDisconnect?.error?.output?.statusCode;


        const shouldReconnect =
    statusCode !== DisconnectReason.loggedOut &&
    statusCode !== 401;


        console.log("❌ Connexion fermée:", statusCode);
        console.log(update);
        console.log(lastDisconnect);
        console.error(lastDisconnect?.error);


        if (shouldReconnect) {

            console.log("🔄 Reconnexion...");


       setTimeout(() => {
    console.log("🔄 Redémarrage socket...");
    startBot();
}, 5000);


        } else {

            console.log("🛑 Logout détecté → supprimer auth/");

        }
    }



    // ======================
    // 🔄 CONNECTING STATE
    // ======================

    if (connection === "connecting") {

        console.log("🔄 Connexion en cours...");

    }

});



sock.ev.on("messages.upsert", async ({ messages }) => {

    const message = messages[0];


    if (!message?.message) return;


    if (message.key.remoteJid === "status@broadcast") return;


    const text =
        message.message.conversation ||
        message.message.extendedTextMessage?.text ||
        message.message.imageMessage?.caption ||
        message.message.videoMessage?.caption;


    if (!text) return;


    const sender = message.key.remoteJid;

    const pushName = message.pushName || "Utilisateur";


    console.log(`\n👤 ${pushName}: ${text}`);


    const lower = text.toLowerCase().trim();



    // ======================
    // 👋 GREETINGS SYSTEM
    // ======================

    const greetings = [
        "salut",
        "bonjour",
        "hello",
        "yo",
        "hi",
        "bonsoir",
        `${config.prefix}salut`
    ];


    if (greetings.includes(lower)) {


        const salutCommand = commands.get("salut");


        if (salutCommand) {

            await salutCommand.execute({

                sock,
                sender,
                message

            });

            return;

        }

    }



    // ======================
    // 📦 COMMAND HANDLER
    // ======================

    await handleCommands({

        sock,
        message,
        commands

    });

});

}

startBot();