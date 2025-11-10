const express = require("express");
const dotenv = require("dotenv");
const { Groq } = require("groq-sdk");
const ChatHistory = require("../models/ChatHistory");
const GameScore = require("../models/GameScore");
const fetch = (...args) => import("node-fetch").then(({ default: fetch }) => fetch(...args));

dotenv.config();
const router = express.Router();
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY || "" });

const animalTraits = {
  dog: "Happy, playful, and loyal.",
  cat: "Curious and clever.",
  owl: "Wise and calm.",
  elephant: "Gentle and smart.",
  dolphin: "Playful and fun.",
  tiger: "Strong and brave.",
};

const visitPhrases = {
  dog: "🐶 Woof! I’ll guide you there — here’s your route:",
  cat: "🐱 Purrfect — here’s how to reach us:",
  owl: "🦉 Wise choice! Here’s the route to the sanctuary:",
  elephant: "🐘 Gentle traveler — here’s your route:",
  dolphin: "🐬 Splashing with excitement — here’s the route:",
  tiger: "🐯 Brave explorer — follow this route to the sanctuary:",
  default: "📍 Here's your route to the sanctuary:",
};

const animalGames = {
  dog: [
    { emoji: "🎾", name: "Fetch Quiz" },
    { emoji: "🐕", name: "Dog Tricks" },
    { emoji: "➕", name: "Bark Math" },
  ],
  cat: [
    { emoji: "🐭", name: "Find the Mouse" },
    { emoji: "🧩", name: "Cat Riddle" },
    { emoji: "✨", name: "Reflex Challenge" },
  ],
  owl: [
    { emoji: "🦉", name: "Wisdom Riddle" },
    { emoji: "📜", name: "Knowledge Quiz" },
    { emoji: "❓", name: "Who Said That?" },
  ],
  elephant: [
    { emoji: "🐘", name: "Memory Match" },
    { emoji: "🌿", name: "Elephant Facts" },
    { emoji: "🔊", name: "Guess the Sound" },
  ],
  dolphin: [
    { emoji: "🌊", name: "Ocean Math" },
    { emoji: "🐠", name: "Sea Facts" },
    { emoji: "💧", name: "Word Splash" },
  ],
  tiger: [
    { emoji: "🐾", name: "Jungle Hunt" },
    { emoji: "🦁", name: "Roar Challenge" },
    { emoji: "🌳", name: "Survival Quiz" },
  ],
};

const INTERNAL_ABOUT = {
  vision:
    "We seek to end animal agriculture by rescuing farmed animals, giving them lifelong care and sanctuary, and educating about the harms of animal farming. Our animal residents are given lifelong sanctuary and are treated with respect as individuals. By giving farmed animals the chance to live their lives with dignity and by sharing their stories, we advocate for veganism and aim to reduce suffering for all.",
  team:
    "OUR TEAM\n\nProfile 1\nN.Sree Vijay\n\n221FA04447\n\nDeveloper\n\nProfile 2\nM. MANIKANTHA\n\n221FA04155\n\nTester\n\n(These details are internal and used for summarization only.)",
  animals:
    "MEET THE RESCUE'S\n\nAnimal-1\nCard Front Image\nName: Charlie\n.\nRescuedOn: 24-09-2020\n\nAnimal-2\nCard Front Image\nNames: Bob, Dudley and Bhairav\n.\nRescued on: 12-12-2020\n\nAnimal-3\nCard Front Image\nNames: Kim and Jim\n.\nRescued On: 13-06-2021\n\nAnimal-4\nCard Front Image\nNames: Chechu and Chiku\n.\nRescued On: 13-06-2021\n\nAnimal-5\nCard Front Image\nNames: Subramani 2.O\n.\nRescued On: 13-06-2021\n\nAnimal-6\nCard Front Image\nNames: mike and frank\n.\nRescued On: 13-06-2021\n\nAnimal-7\nCard Front Image\nNames: Timmy\n.\nRescued On: 13-06-2021\n\nAnimal-8\nCard Front Image\nNames: Sai AND TEAM\n.\nRescued On: 13-06-2023\n\n(Internal only: used to generate summaries)",
  full:
    "VISION:\nWe seek to end animal agriculture by rescuing farmed animals, giving them lifelong care and sanctuary, and educating about the harms of animal farming.\n\nTEAM:\nN.Sree Vijay — Developer (221FA04447)\nM. MANIKANTHA — Tester (221FA04155)\n\nANIMALS:\nCharlie — rescued 24-09-2020\nBob, Dudley & Bhairav — rescued 12-12-2020\nKim & Jim — rescued 13-06-2021\nChechu & Chiku — rescued 13-06-2021\nSubramani 2.O — rescued 13-06-2021\nMike & Frank — rescued 13-06-2021\nTimmy — rescued 13-06-2021\nSai and Team — rescued 13-06-2023\n\n(Internal dataset used for summarization only.)",
};

async function getOrCreateScore(userId, gameName) {
  let record = await GameScore.findOne({ userId, gameName });
  if (!record) {
    record = new GameScore({ userId, gameName, score: 0 });
    await record.save();
  }
  return record;
}

async function findNearbyVets(location, cityHint = null) {
  try {
    let query;
    const delta = 0.27;
    if (location && location.includes(",")) {
      const [latStr, lonStr] = location.split(",");
      const lat = parseFloat(latStr);
      const lon = parseFloat(lonStr);
      if (!isNaN(lat) && !isNaN(lon)) {
        const left = lon - delta;
        const top = lat + delta;
        const right = lon + delta;
        const bottom = lat - delta;
        query = `https://nominatim.openstreetmap.org/search?format=json&q=veterinary OR animal hospital&bounded=1&viewbox=${left},${top},${right},${bottom}&limit=3`;
      }
    }
    if (!query) {
      if (cityHint) {
        query = `https://nominatim.openstreetmap.org/search?format=json&q=veterinary clinic in ${encodeURIComponent(
          cityHint
        )}&limit=3`;
      } else {
        query = "https://nominatim.openstreetmap.org/search?format=json&q=veterinary clinic&limit=3";
      }
    }
    const res = await fetch(query, {
      headers: { "User-Agent": "VAMB-AnimalChat/1.0 (+https://your-site.example)" },
    });
    const data = await res.json();
    if (!data || !data.length) return "⚠️ No vet clinics found nearby.";
    return data
      .slice(0, 3)
      .map((v, i) => `${i + 1}. 🏥 ${v.display_name}\n📍 https://google.com/maps?q=${v.lat},${v.lon}`)
      .join("\n\n");
  } catch (err) {
    console.error("Vet search error:", err);
    return "❌ Could not fetch vet clinics. Please try again later.";
  }
}

async function planVisitRoute(location, animalType = "default") {
  try {
    const sanctuaryLat = 17.2746;
    const sanctuaryLon = 78.6821;
    const phrase = visitPhrases[animalType] || visitPhrases.default;
    if (location && location.includes(",")) {
      const [lat, lon] = location.split(",");
      const userLat = parseFloat(lat);
      const userLon = parseFloat(lon);
      if (!isNaN(userLat) && !isNaN(userLon)) {
        const mapsUrl = `https://www.google.com/maps/dir/${userLat},${userLon}/${sanctuaryLat},${sanctuaryLon}/`;
        return `${phrase}\n\n👉 [Open Route in Google Maps](${mapsUrl})\n\nThe sanctuary is located near Ramoji Film City, Hyderabad. Safe travels! 🐾`;
      }
    }
    const fallbackUrl = `https://www.google.com/maps/dir//${sanctuaryLat},${sanctuaryLon}/`;
    return `${phrase}\n\n👉 [Get Directions on Google Maps](${fallbackUrl})\n\nThe sanctuary is located near Ramoji Film City, Hyderabad. If you share your location, I can create a direct route.`;
  } catch (err) {
    console.error("Route planner error:", err);
    return "⚠️ I couldn't generate your route right now. Please try again later.";
  }
}

async function summarizeText(prompt, text, max = 300) {
  if (!text || !text.trim()) return "No information available to summarize.";
  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      temperature: 0.45,
      max_tokens: max,
      messages: [
        { role: "system", content: prompt },
        { role: "user", content: text },
      ],
    });
    return (completion.choices?.[0]?.message?.content || "").trim();
  } catch (err) {
    console.error("Summarization error:", err);
    if (prompt.toLowerCase().includes("team")) {
      return "Our team comprises dedicated caretakers and developers who manage operations and animal welfare.";
    }
    if (prompt.toLowerCase().includes("animal") || prompt.toLowerCase().includes("rescued")) {
      return "We care for many rescued animals, including dogs and other farmed animals rescued in recent years.";
    }
    if (prompt.toLowerCase().includes("vision")) {
      return "We aim to end animal agriculture by rescuing animals, offering lifelong sanctuary, and educating the public.";
    }
    return "VAMB Farm Sanctuary is a safe and caring home for rescued animals.";
  }
}

function detectWebsiteIntent(message) {
  const lowerMsg = (message || "").toLowerCase();
  const baseUrl = process.env.BASE_URL || "http://localhost:4747";
  if (lowerMsg.includes("donate") || lowerMsg.includes("donation")) {
    return { intent: "donation", reply: `💖 That's wonderful! You can make a donation directly here:\n👉 [Go to Donation Page](${baseUrl}/userdonation)`, redirect: "/userdonation" };
  }
  if (lowerMsg.includes("job") || lowerMsg.includes("apply") || lowerMsg.includes("career") || lowerMsg.includes("volunteer")) {
    return { intent: "job", reply: `💼 That's great! You can apply for jobs or volunteer here:\n👉 [Go to Job Page](${baseUrl}/userjob)`, redirect: "/userjob" };
  }
  if (lowerMsg.includes("blog") || lowerMsg.includes("news") || lowerMsg.includes("article")) {
    return { intent: "blog", reply: `📰 You can read our latest blogs and stories here:\n👉 [Visit Blog Page](${baseUrl}/userindex#blog)`, redirect: "/userindex#blog" };
  }
  if (lowerMsg.includes("about") || lowerMsg.includes("sanctuary")) {
    return { intent: "about", reply: null, redirect: null };
  }
  if (lowerMsg.includes("visit") || lowerMsg.includes("where") || lowerMsg.includes("route") || lowerMsg.includes("directions") || lowerMsg.includes("reach")) {
    return { intent: "visit", reply: `📍 You can plan your visit to our sanctuary here:\n👉 [Visit Page](${baseUrl}/uservisit)`, redirect: "/uservisit" };
  }
  if (lowerMsg.includes("contact") || lowerMsg.includes("reach") || lowerMsg.includes("talk")) {
    return { intent: "contact", reply: `📞 You can reach out to the sanctuary team here:\n👉 [Contact Page](${baseUrl}/usercontact)`, redirect: "/usercontact" };
  }
  return null;
}

function detectUserMode(message) {
  const kid = ["play", "game", "fun", "riddle", "math", "story"];
  const adult = ["disease", "medicine", "treatment", "diet", "vet"];
  const msg = (message || "").toLowerCase();
  if (kid.some((k) => msg.includes(k))) return "kid";
  if (adult.some((k) => msg.includes(k))) return "adult";
  return "neutral";
}

function formatReply(mode, text) {
  if (!text) return "";
  if (mode === "kid") {
    return text.replace(/\n+/g, " ").replace(/\. /g, ".\n").replace(/([!?]) /g, "$1\n").trim();
  }
  return text.split(/(?<=\.)\s+/).map((s) => s.trim()).filter(Boolean).join("\n\n");
}

async function agentPlanner(message) {
  try {
    const plan = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      temperature: 0.35,
      max_tokens: 80,
      messages: [
        {
          role: "system",
          content: `
Classify the user's intent into one of:
["chat","play","find_vet","navigate","nickname","about","team","animals","vision","visit_plan"]
Examples:
"I want to donate" -> navigate
"I want to apply" -> navigate
"find a vet in chennai" -> find_vet
"call you buddy" -> nickname
"let's play" -> play
"hi" -> chat
"tell me about your sanctuary" -> about
"who are your team members" -> team
"what animals do you have" -> animals
"what is your vision" -> vision
"plan a route to the sanctuary from my location" -> visit_plan
"how do i get to you" -> visit_plan
          `,
        },
        { role: "user", content: message },
      ],
    });
    const raw = (plan.choices?.[0]?.message?.content || "").trim().toLowerCase();
    if (!raw) return "chat";
    if (raw.includes("visit") || raw.includes("route") || raw.includes("direction") || raw.includes("reach") || raw.includes("how to get") || raw.includes("how do i get")) return "visit_plan";
    if (raw.includes("vision")) return "vision";
    if (raw.includes("team")) return "team";
    if (raw.includes("animal")) return "animals";
    if (raw.includes("about")) return "about";
    if (raw.includes("find_vet") || raw.includes("vet") || raw.includes("find")) return "find_vet";
    if (raw.includes("navigate") || raw.includes("donate") || raw.includes("job") || raw.includes("apply") || raw.includes("volunteer")) return "navigate";
    if (raw.includes("play") || raw.includes("game")) return "play";
    if (raw.includes("nickname") || raw.includes("call")) return "nickname";
    return "chat";
  } catch (err) {
    console.error("agentPlanner error:", err);
    const kw = (message || "").toLowerCase();
    if (kw.includes("visit") || kw.includes("route") || kw.includes("directions") || kw.includes("how to get")) return "visit_plan";
    if (kw.includes("team")) return "team";
    if (kw.includes("animal")) return "animals";
    if (kw.includes("vision")) return "vision";
    if (kw.includes("vet")) return "find_vet";
    if (kw.includes("play") || kw.includes("game")) return "play";
    if (kw.includes("donate") || kw.includes("job") || kw.includes("apply")) return "navigate";
    if (kw.includes("call") || kw.includes("nickname")) return "nickname";
    return "chat";
  }
}

router.post("/start", async (req, res) => {
  try {
    if (!req.session || !req.session.Name) return res.status(403).json({ error: "Login required" });
    const { animal } = req.body;
    const userId = req.session.email || req.session.Name;
    let chat = await ChatHistory.findOne({ userId, animal });
    let reply;
    if (!chat) {
      chat = new ChatHistory({ userId, animal, messages: [] });
      await chat.save();
      reply = `👋 Hello there! I'm your friendly ${animal} from VAMB Farm Sanctuary. 🐾`;
    } else {
      reply = `👋 Welcome back! Let's continue where we left off${chat.nickname ? ` — you can still call me ${chat.nickname}!` : "!"}`;
    }
    chat.messages.push({ role: "assistant", content: reply });
    if (chat.messages.length > 40) chat.messages = chat.messages.slice(-40);
    await chat.save();
    res.json({ reply, animal, chatId: chat._id });
  } catch (err) {
    console.error("Greeting error:", err);
    res.status(500).json({ error: "Failed to start chat" });
  }
});

router.get("/history", async (req, res) => {
  try {
    if (!req.session || !req.session.Name) return res.status(403).json({ error: "Login required" });
    const userId = req.session.email || req.session.Name;
    const history = await ChatHistory.find({ userId }).sort({ updatedAt: -1 });
    const emoji = { dog: "🐶", cat: "🐱", owl: "🦉", elephant: "🐘", tiger: "🐯", dolphin: "🐬" };
    res.json({
      history: history.map((chat) => ({
        _id: chat._id,
        animalName: chat.animal.charAt(0).toUpperCase() + chat.animal.slice(1),
        animalEmoji: emoji[chat.animal] || "🐾",
        nickname: chat.nickname || null,
        lastUpdated: chat.updatedAt,
      })),
    });
  } catch (err) {
    console.error("History error:", err);
    res.status(500).json({ error: "Failed to fetch chat history" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    if (!req.session || !req.session.Name) return res.status(403).json({ error: "Login required" });
    const chat = await ChatHistory.findById(req.params.id);
    if (!chat) return res.status(404).json({ error: "Chat not found" });
    const formatted = chat.messages.map((m) => ({
      type: m.role === "assistant" ? "animal" : "user",
      text: m.content,
      animal: chat.nickname || chat.animal,
    }));
    res.json({ messages: formatted, animal: chat.animal, nickname: chat.nickname });
  } catch (err) {
    console.error("Load chat error:", err);
    res.status(500).json({ error: "Failed to fetch chat" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    if (!req.session || !req.session.Name) return res.status(403).json({ error: "Login required" });
    const chat = await ChatHistory.findById(req.params.id);
    if (!chat) return res.status(404).json({ error: "Chat not found" });
    await ChatHistory.findByIdAndDelete(req.params.id);
    res.json({ message: `🧹 Chat with ${chat.animal} deleted successfully.` });
  } catch (err) {
    console.error("Delete chat error:", err);
    res.status(500).json({ error: "Failed to delete chat" });
  }
});

router.post("/", async (req, res) => {
  try {
    if (!req.session || !req.session.Name) return res.status(403).json({ error: "Login required" });
    const { animal = "dog", message = "", location, chatId } = req.body;
    const userId = req.session.email || req.session.Name;
    let chat;
    if (chatId) {
      chat = await ChatHistory.findOne({ _id: chatId, userId });
      if (!chat) return res.status(404).json({ error: "Chat not found. Please start a new one." });
    } else {
      chat = await ChatHistory.findOne({ userId, animal });
      if (!chat) chat = new ChatHistory({ userId, animal, messages: [] });
    }
    const lowerMsg = (message || "").toLowerCase().trim();
    let reply = "";
    const intent = await agentPlanner(message);
    let finalIntent = intent;
    if (
      lowerMsg.includes("donate") ||
      lowerMsg.includes("donation") ||
      lowerMsg.includes("visit") ||
      lowerMsg.includes("apply") ||
      lowerMsg.includes("job") ||
      lowerMsg.includes("volunteer") ||
      lowerMsg.includes("contact")
    ) {
      finalIntent = "navigate";
    }
    if (finalIntent === "nickname") {
      const tokens = message.trim().split(/\s+/);
      const nickname = tokens[tokens.length - 1].replace(/[^a-zA-Z0-9_\-]/g, "");
      chat.nickname = nickname || chat.nickname;
      reply = `🐾 You can call me ${chat.nickname} from now on!`;
    } else if (finalIntent === "navigate") {
      const nav = detectWebsiteIntent(message);
      if (nav) {
        reply = nav.reply || "You can visit our relevant page.";
        chat.messages.push({ role: "user", content: message });
        chat.messages.push({ role: "assistant", content: reply });
        if (chat.messages.length > 40) chat.messages = chat.messages.slice(-40);
        await chat.save();
        return res.json({
          reply,
          redirect: nav.redirect,
          loader: true,
          agent_intent: finalIntent,
          chatId: chat._id,
        });
      } else {
        reply = "🌐 You can visit our donation, blog, or job pages to learn more about us!";
      }
    } else if (finalIntent === "visit_plan") {
      reply = await planVisitRoute(location, animal.toLowerCase());
    } else if (finalIntent === "find_vet") {
      const cityRegex = /(in|near)\s+([a-zA-Z\s]+)/;
      const match = lowerMsg.match(cityRegex);
      const cityHint = match ? match[2].trim() : null;
      const vets = await findNearbyVets(location, cityHint);
      reply = `🏥 Veterinary clinics:\n\n${vets}`;
    } else if (finalIntent === "play") {
      const list = animalGames[animal.toLowerCase()] || [];
      reply =
        list.length > 0
          ? `🎮 Let's play something fun — ${animal}-style!\n\n${list
              .map((g) => `${g.emoji} ${g.name}`)
              .join("\n")}`
          : "🎮 Sorry, I don't have games for this animal yet!";
    } else if (["about", "team", "animals", "vision"].includes(finalIntent)) {
      try {
        if (finalIntent === "team") {
          const short = await summarizeText(
            "Summarize this internal team text in 3–6 lines. Mention names and roles in a professional, friendly way. Do not expose internal IDs or raw internal format.",
            INTERNAL_ABOUT.team,
            250
          );
          reply = short || "Our team is made up of dedicated caretakers and volunteers.";
        } else if (finalIntent === "animals") {
          const short = await summarizeText(
            "Summarize this internal rescued animals text in a warm, informative way. Mention a few names and rescue dates, but avoid exposing internal only notes verbatim.",
            INTERNAL_ABOUT.animals,
            300
          );
          reply = short || "We care for many rescued animals — dogs, cats, birds, and more.";
        } else if (finalIntent === "vision") {
          const short = await summarizeText(
            "Summarize the sanctuary's vision in a concise, inspiring tone suitable for visitors.",
            INTERNAL_ABOUT.vision,
            200
          );
          reply = short || "We aim to end animal agriculture by rescuing animals and promoting compassion.";
        } else {
          const short = await summarizeText(
            "Summarize the sanctuary overview (vision, team, animals) in a friendly factual tone suitable for a user asking about VAMB Farm Sanctuary.",
            INTERNAL_ABOUT.full,
            300
          );
          reply = short || "VAMB Farm Sanctuary is a safe home for rescued animals and compassionate caretakers.";
        }
      } catch (err) {
        console.error("About summarization error:", err);
        reply = "🌿 Our sanctuary is a safe and caring home for rescued animals — learn more on our website!";
      }
    } else {
      const mode = detectUserMode(message);
      const nicknameContext = chat.nickname ? `The user calls you "${chat.nickname}".` : "";
      const includeHealthRule = !message.toLowerCase().includes("quiz") && !message.toLowerCase().includes("game");
      const systemPrompt = `
You are a ${animal} living at VAMB Farm Sanctuary.
${nicknameContext}
Personality: ${animalTraits[animal] || "Friendly and wise"}.
Rules:
${includeHealthRule ? '- For health → "⚕️ Please consult a licensed vet."\n' : ""}
- For kids → emojis and short replies.
- For adults → structured factual tone.
- Format neatly and give links when referring to website pages.
      `;
      const lastMsgs = (chat.messages || []).slice(-10).map((m) => ({ role: m.role, content: m.content }));
      try {
        const completion = await groq.chat.completions.create({
          model: "llama-3.3-70b-versatile",
          temperature: mode === "kid" ? 0.8 : 0.6,
          max_tokens: 400,
          messages: [{ role: "system", content: systemPrompt }, ...lastMsgs, { role: "user", content: message }],
        });
        reply = formatReply(mode, completion.choices[0].message.content);
      } catch (err) {
        console.error("Groq API error:", err);
        reply = "🐾 Oops! I got distracted chasing butterflies. Please try again in a moment.";
      }
    }
    chat.messages.push({ role: "user", content: message });
    chat.messages.push({ role: "assistant", content: reply });
    if (chat.messages.length > 40) chat.messages = chat.messages.slice(-40);
    await chat.save();
    res.json({ reply, agent_intent: finalIntent, chatId: chat._id });
  } catch (err) {
    console.error("Chat error:", err);
    res.status(500).json({ error: "Server error", details: err.message || err });
  }
});

module.exports = router;
