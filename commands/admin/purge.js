

function getRealBot(sock) {
    return sock?.user?.id || "";
}

module.exports = {
    name: "purge",
    description: "Supprime tous les membres non administrateurs",

    async execute({
        sock,
        sender,
        realSender,
        message
    }) {

        const jid = message.key.remoteJid;

        // ======================
        // 🔧 NORMALISATION JID
        // ======================

        function normalize(jid = "") {

            if (typeof jid !== "string") {
                return "";
            }

            return jid
                .replace(/@s\.whatsapp\.net/g, "")
                .replace(/@lid/g, "")
                .replace(/@c\.us/g, "")
                .replace(/@g\.us/g, "")
                .split(":")[0];
        }


        try {

            // ======================
            // 👥 CHECK GROUPE
            // ======================

            if (!jid.endsWith("@g.us")) {

                return await sock.sendMessage(jid, {
                    text:
                    "❌ Cette commande fonctionne uniquement dans les groupes."
                });

            }


            // ======================
            // 👤 VRAI UTILISATEUR
            // ======================

            const user = realSender || sender;

            const userNorm = normalize(user);

            // ======================

            // 🤖 IDENTITÉ DU BOT
            // ======================

            const realBot =
                sock.user?.lid ||
                sock.user?.id ||
                "";

            const botNorm = normalize(realBot);
            console.log("BOT REAL =", realBot);
console.log("BOT NORMAL =", botNorm);
console.log(sock.user);

            // ======================
            // 📋 METADATA
            // ======================

            const metadata = await sock.groupMetadata(jid);

            const participants = metadata.participants;


            // ======================
            // 🔐 CHECK ADMIN USER
            // ======================

            const senderData = participants.find(
                p => normalize(p.id) === userNorm
            );


            if (
                !senderData ||
                !["admin", "superadmin"].includes(senderData.admin)
            ) {

                return await sock.sendMessage(jid, {
                    text:
                    "❌ Tu dois être administrateur pour utiliser cette commande."
                });

            }


            // ======================
            // 🤖 CHECK BOT ADMIN
            // ======================



const botData = participants.find(
    p => normalize(p.id) === botNorm
);

console.log("🤖 DEBUG BOT");
console.log("sock.user.id =", sock.user.id);
console.log("realBot =", realBot);
console.log("botNorm =", botNorm);

console.log(
    participants.find(
        p => normalize(p.id) === botNorm
    )
);
            if (
                !botData ||
                !["admin", "superadmin"].includes(botData.admin)
            ) {

                return await sock.sendMessage(jid, {
                    text:
                    "❌ Je dois être administrateur du groupe."
                });

            }


            // ======================
            // 👥 MEMBRES CIBLES
            // ======================

            const members = participants
                .filter(p =>
                    !["admin", "superadmin"]
                    .includes(p.admin)
                )
                .map(p => p.id);



            if (members.length === 0) {

                return await sock.sendMessage(jid, {
                    text:
                    "✅ Aucun membre à traiter."
                });

            }



            // ======================
            // ⚠️ INFORMATION
            // ======================

            await sock.sendMessage(jid, {
                text:
`⚠️ *PURGE DU GROUPE*

👥 Membres détectés : ${members.length}

⏳ Traitement en cours...`
            });



            // ======================
            // ACTION
            // ======================

            await sock.groupParticipantsUpdate(
                jid,
                members,
                "remove"
            );



            // ======================
            // ✅ FIN
            // ======================

            await sock.sendMessage(jid, {
                text:
`✅ *Opération terminée*

👥 Membres traités : ${members.length}
👑 Administrateurs conservés.`
            });



        } catch (error) {

            console.error("❌ PURGE ERROR :", error);


            await sock.sendMessage(jid, {
                text:
`❌ Une erreur est survenue.

${error.message}`
            });

        }

    }
};