// Peças que o GPT desenha. Cada uma tem um lugar reservado no site: enquanto o arquivo não existe, aparece o visual provisório.
// O arquivo vai em site/arte/<id>.png (ou .webp/.jpg). A página /arte faz isso ao soltar a imagem no lugar certo.
// `grade` é a largura da peça em pixels de arte: ao soltar a imagem, a página encaixa tudo nessa grade. Carta não tem grade: fica lisa.
export const ESTILO = `PIXEL STYLE: super pixelated 16-bit pixel art, like a character cut-in or a background from a 1990s Japanese console game. Big, chunky, clearly visible square pixels. Every art pixel is one solid flat square block, all blocks are the same size and sit on one single grid (the block size is given in each item). Limited palette of about 40 vivid anime colors, flat clusters of color, dark selective outlines, ordered dithering in the shadows and gradients. Every edge is a hard staircase. No anti-aliasing, no blur, no airbrush, no soft glow, no thin smooth lines, no mixed pixel sizes, and it must not look like a smooth drawing with a mosaic filter on top. No text, no letters, no numbers, no signature, no watermark, no UI, no frame around the picture (unless the item asks for it).`;
export const ESTILO_CARTA = `CARD STYLE (this is NOT pixel art): a real, luxurious printed playing card, crisp and smooth, high resolution, clean vector-sharp lines, flat front view, no perspective, no shadow, no table behind it. Warm ivory card stock, fine line engraving like the court cards of a classic deck, with an elegant anime touch. The artwork fills the whole canvas up to the square corners (the site rounds them). No text, no letters, no numbers, no signature, no watermark.`;

const PERSONAGENS = {
  minps: `Uruha Rushia from hololive (3rd generation, necromancer). Mint-green hair with the two small side buns tied with dark ribbons, red eyes, dark navy-blue dress with butterfly motifs and a little skull charm at the neck. Pose: the host of the show, one hand raised presenting the stage, a fan of blank playing cards in the other hand, mischievous smile. Blue spirit butterflies around her. Background: teal and deep navy night garden.`,
  shin: `Makise Kurisu from Steins;Gate. Very long straight chestnut-red hair, violet-blue eyes, white lab coat over a white shirt with a loose red necktie, black shorts and black tights. Pose: arms half crossed, one finger raised as if she just solved the answer, confident smirk. Background: warm orange and rust tones with big gears and clock hands.`,
  zero: `Nakano Nino from The Quintessential Quintuplets, long-hair version. Long pink hair with straight bangs, two black butterfly-shaped ribbons at the sides of the head, blue eyes, school uniform: white shirt, black cardigan, green pleated skirt. Pose: hand on hip, playful wink, pointing at the viewer as a challenge. Background: vivid pink and magenta with drifting petals.`,
  bolo: `Tenma Nozomi from the manga and anime Strike It Rich (Isshou Senkin), an adult woman of 27, former professional cage fighter whose ring name is Crusher Pegasus. Long straight black hair with bangs, tired grey-green eyes, athletic build, grey hoodie, open-finger fighting gloves. Pose: relaxed fighting stance, one fist forward, deadpan stare with the hint of a smile. Background: violet and steel-blue arena lights with a big winged-horse silhouette behind her.`,
  ryusukr: `Mikasa Ackerman from Attack on Titan. Short black hair, dark grey eyes, red scarf, Survey Corps tan jacket and green hooded cape, harness straps and vertical maneuvering gear on the hips. Pose: calm and focused, cape and scarf caught by strong wind, one hand holding the scarf. Background: deep green forest and a bright sky with fast clouds.`,
  adailton: `Rias Gremory from High School DxD, fully clothed in the Kuoh Academy uniform: white long-sleeved shirt with a black ribbon tie, black shoulder cape, black waist corset, magenta skirt with white trim. Extremely long crimson hair with one loose strand on top, blue-green eyes. Tasteful, regal, all-ages image. Pose: queen-like, chin slightly raised, holding a crimson chess king piece. Background: deep crimson with swirling red energy and big chess pieces.`,
  g4ston: `Vivlos from Uma Musume: Pretty Derby, a horse girl. Long dark brown hair in two low tails with a small white streak on the bangs, brown horse ears, blue eyes, small white sailor hat with a gold anchor, white and royal-blue sailor stage outfit with gold trim. Pose: one hand on the hip, the other pointing at her cheek, cheeky smile. Background: a golden sunset over the Dubai bay with a sail-shaped tower and sparkling teal water.`,
};
/** Uma carta de acerto e uma de erro para cada personagem. Entram na hora em que a pessoa acerta ou erra (site/reacoes.js). */
const REACAO = `PIXEL STYLE, reaction card. Use the finished portrait of the same character as the reference for hair, eyes, outfit and pixel size.
GRID: 8x8 blocks, a 128x192 pixel-art drawing enlarged 8 times. Vertical 2:3 (1024x1536), full bleed.

FRAMING: a close-up reaction shot, from the chest up, much closer than the reference portraits, because the expression has to read in half a second on a small screen. One single character. The head with hair takes about 60% of the width, and the eyes sit at about 38% of the height from the top. Eyes, eyebrows and mouth are big, simple and exaggerated into clear shapes. Hands appear only when the item asks for them, close to the face, with simple correct fingers. Keep the face and the hands above the bottom 18% of the picture, because the site prints the name there: that strip has only clothing and background. Keep ears, hats, buns and ribbons fully inside the picture.

ACTING: follow the eyes, eyebrows, mouth, head and hands described in each item exactly. Each item has an intensity from 1 to 10. Respect it: a 2 is almost still, a 10 breaks the picture. Do not push every character to the same level.

BACKGROUND CODE, the same for everyone, so the players know hit or miss at a glance:
- HIT: the bright version of the character's color, a radial burst of chunky blocks coming from behind the head, a few sparkles near the edges.
- MISS: the same color pushed dark and half desaturated, heavy vertical gloom lines falling from the top, darker corners.
- The item adds one theme element to that. Keep it behind the character and simple.

NEVER: text, letters, numbers, kanji, sound effects, speech bubbles, signature, watermark, UI or a frame around the picture. At most one manga symbol (sweat drop, anger mark, sparkle) per image, and only when the item asks. Everyone is fully dressed in the outfit of the reference, tasteful, all ages. No blood and no weapons pointed at anyone.`;
const REACOES = {
  minps: {
    quem: "a sweet, clingy necromancer idol who craves attention, famous for her temper in games. The switch flips in one second, from the cutest voice in the room to a roar and a slam on the desk. Her two cards must feel like the same girl one second apart. Color: teal (#19c5b0) and deep navy.",
    acerto: "Intensity 8. She finally got all the attention she wanted. Both hands on her own blushing cheeks, head tilted, shoulders raised in delight. Red eyes wide open, wet and shining, looking straight at the viewer with adoring, slightly too intense love. Eyebrows soft and raised in the middle. Open giggling smile with one tiny fang. Blue spirit butterflies circling her head.",
    erro: "Intensity 10, the loudest card of the whole set. She slams both fists on a desk whose edge crosses the picture at about 76% of the height, and cracks jump out of the wood. Leaning into the viewer, mouth stretched into a huge square roar with the fangs showing. Red eyes burning, with tiny pupils. Eyebrows in a sharp V, one anger mark on the forehead. Hair, side buns and ribbons thrown upward by the impact. The blue butterflies flee to the corners.",
  },
  bolo: {
    quem: "an adult woman of 27, a former professional fighter, broke, fired and running out of drive. Tired eyes, dry humor, zero drama. She only wakes up when a real fight begins. Color: violet (#6a5acd) and steel blue.",
    acerto: "Intensity 5. The dead eyes just came back to life. One gloved fist raised beside her jaw, chin down like a fighter in guard, looking at the viewer from under her bangs. Grey-green eyes still half-lidded, but now sharp, with a hard white glint. One eyebrow slightly up. A crooked, closed-mouth grin on one side only, the grin of someone who landed a clean punch and knows it. She is not cheering. Behind her, the winged-horse silhouette opens its wings in arena light.",
    erro: "Intensity 3, comic because she reacts so little. Completely deadpan. Shoulders dropped, head hanging to one side, one gloved hand scratching the back of her neck. Eyes flat and lightless like a dead fish, staring at nothing beside the viewer. Eyebrows level. Mouth a short crooked line letting out a small puff of a sigh. The face of a grown woman who just remembered that the rent is due. In the background the arena lights are switched off and the winged horse hangs its head.",
  },
  ryusukr: {
    quem: "calm, silent and deadly serious. She almost never shows emotion. Her feelings live in her eyes and in the way she holds the red scarf. She never shouts, never pouts, never cheers. Color: forest green (#3f7d4e), with the red scarf as the only strong accent.",
    acerto: "Intensity 2, the quietest card of the set, and precious because it is so rare. One hand gently lowers the red scarf from her mouth and reveals a very small, warm, closed-mouth smile. Dark grey eyes softened, with one calm light in each. Eyebrows relaxed. The faintest blush. Head slightly bowed, hair moved by a light wind. For this card the burst behind her is soft sunlight through leaves, with two or three birds far away. No teeth and no open mouth.",
    erro: "Intensity 4, a silence that scares people. She does not shout. One clenched fist pulls the red scarf up over her mouth and nose, so only the eyes speak. Head lowered, bangs throwing a hard shadow over the upper face. Two cold grey eyes locked on the viewer from inside that shadow, pupils small, not blinking. Eyebrows low and almost flat, not a cartoon V. The knuckles are tight. A dark forest behind her, wind pushing the hair and the end of the scarf to one side.",
  },
  g4ston: {
    quem: "the spoiled youngest of three sisters, born to be pampered. She knows exactly how cute she is and uses it, with about twenty ways of saying \"pretty please\". She dreams of sparkling Dubai. Her horse ears betray her: they flap by themselves when she wants to be spoiled. Color: amber gold (#f2a516), with royal blue from the outfit.",
    acerto: "Intensity 8. \"Praise me more!\" One eye closed in a cheeky wink, the other big, blue and sparkling. One index finger pressed to her own cheek, chin forward, asking for a pat on the head. Little cat-shaped smile with the corners curled up. Horse ears standing tall and pointing forward. Gold glitter everywhere, like a Dubai celebration, with the sail-shaped tower small behind her.",
    erro: "Intensity 6. She does not get angry: she begs for another chance and knows it will work. Head low, looking up at the viewer. Both palms pressed together in front of her chin. Enormous, watery, trembling puppy eyes with big highlights. Eyebrows raised in the middle. Lower lip pushed out in a small pout. Horse ears drooping to the sides, with two tiny motion marks because they are flapping. Behind her, the golden sunset has gone dim over grey water.",
  },
  shin: {
    quem: "a genius scientist of 18, logical and sarcastic, proud of being right. She falls apart the moment somebody catches her in a mistake or teases her, and then she denies everything. Color: rust orange (#c8553d).",
    acerto: "Intensity 4. \"Obviously.\" One index finger tapping her own temple, chin slightly up, head tilted. Violet-blue eyes half-lidded, looking down at the viewer with cool superiority. One eyebrow raised. A thin, closed, one-sided smirk. The satisfaction is in the eyes: she is not excited, she already knew the answer. Behind her, big gears lock into place in warm light.",
    erro: "Intensity 8. Caught being wrong, and denying it. The whole face is bright red up to the ears. Head turned away to one side, but the eyes sneak back at the viewer. Eyebrows angled down in anger while the mouth is open and wavy, in the middle of a stammered excuse. One hand raised, palm toward the viewer, waving \"no, no, that is not what I meant\". One sweat drop. Behind her, the gears are jammed and a clock hand is bent.",
  },
  zero: {
    quem: "outgoing, stylish, sharp-tongued and hot-headed. She says everything to your face. Very proud and easily hurt, but she would rather bite than admit it. Color: hot pink (#f0568c).",
    acerto: "Intensity 8. Loud, showy victory. One hand flips her long pink hair back in a wide arc across the picture. Chin high, eyes open, bright and challenging, looking down at the viewer. Eyebrows confident. Big open grin with the upper teeth showing, the exact second of \"see? I told you so!\". The butterfly ribbons bounce. No wink, because that belongs to another card. Pink petals blown outward by the hair flip.",
    erro: "Intensity 8. Furious and about to cry, and she will never admit the second part. Face straight to the viewer, very close, glaring right into the eyes. Eyebrows in a hard V. Cheeks red. Teeth clenched in a crooked line. One fat tear held at the corner of each eye, refusing to fall. Both fists tight under her chin. She is blaming you, not begging. Behind her, the petals fall straight down, dark.",
  },
  adailton: {
    quem: "a noble devil heiress, elegant, warm and protective with her own people, and very competitive. She plays to win and hates to lose, but she never loses her dignity. Color: crimson (#d4183d).",
    acerto: "Intensity 5. The queen approves. Posture straight, chin slightly raised. Blue-green eyes gently narrowed, warm and proud at the same time. Eyebrows calm. An elegant closed-mouth smile, serene and sure. One hand holds a shining crimson chess king beside her face. The very long crimson hair flows slowly to both sides like a royal cape, with a calm red aura.",
    erro: "Intensity 6. Wounded pride, held under control. Back still straight, no shouting and no tears. She bites one side of her lower lip. Eyebrows drawn together. Blue-green eyes fixed on the viewer, shining with frustration and already planning the rematch. One hand squeezes the crimson chess king until it cracks. Her hair lifts at the ends, and dark red destruction energy leaks around the edges of the picture.",
  },
};
const RETRATO = `PIXEL STYLE, 8x8 blocks: a 128x192 pixel-art drawing enlarged 8 times. Vertical portrait 2:3 (1024x1536), full bleed. One single character, from the thighs up, facing the viewer, big in the frame so the face still reads with so few pixels: large simple eyes, clear hair shape, strong silhouette. The site crops this picture into narrow strips, so keep the whole face and hair inside the central 50% of the width, with the eyes at about 28% of the height from the top, and leave only background near the left and right edges. Keep hair, eyes and outfit faithful to the original design.`;
const CEU = `PIXEL STYLE, 6x6 blocks: a pixel-art game background about 256 pixels wide, enlarged 6 times. Horizontal 3:2 (1536x1024), full bleed. No people. White panels and text will sit on top of the center, so keep the central area calm and low in contrast, and put the detail along the bottom 20% and near the side edges.`;
const EMBLEMA = `PIXEL STYLE, 16x16 blocks: a 64x64 pixel-art sprite enlarged 16 times. Square 1024x1024 with a transparent background. A team emblem for an anime tournament: one creature, head and wings or claws bursting out of a shield, dynamic pose, few big shapes, bold silhouette that still reads very small, one-pixel dark outline and a one-pixel white outline around it. No letters.`;
const MOLDURA = `CARD STYLE. Vertical 2:3 (1024x1536), the face of a playing card with the picture still missing: the site prints an anime picture, its title, the letter and the suit on top. Follow this layout exactly:
- Picture window: flat plain white empty rectangle, from 14% to 86% of the width and from 6% to 74% of the height, with a fine double line around it.
- Title plate: flat plain ivory empty area, from 12% to 88% of the width and from 76% to 96% of the height.
- Top left corner, from 2% to 13% of the width and from 2% to 30% of the height: flat plain ivory, completely empty.
- Bottom right corner, from 87% to 98% of the width and from 70% to 98% of the height: flat plain ivory, completely empty.
- All the decoration goes in the two thin side columns that are left (left column below 32% of the height, right column above 68% of the height) and in the thin lines around the window.`;

/** `regra` vale para o grupo todo: no pedido completo ela aparece uma vez só. */
const pede = (detalhe, regra) => ({ detalhe, regra, prompt: `${regra}\n${detalhe}` });

export function pecas({ anfitriao, jogadores }) {
  const gente = [anfitriao, ...jogadores].map((j) => ({
    id: 'p-' + j.id, grupo: 'Personagens', nome: `${j.nome}${j.personagem ? `: ${j.personagem}` : ''}`, onde: j === anfitriao ? 'Perfil do anfitrião' : 'Tela de entrada, duplas, ranking e pódio', w: 1024, h: 1536, grade: 128,
    ...(PERSONAGENS[j.id] ? pede(PERSONAGENS[j.id], RETRATO) : { prompt: null }),
  }));
  const reacoes = [anfitriao, ...jogadores].filter((j) => REACOES[j.id]).flatMap((j) => ['acerto', 'erro'].map((t) => ({
    id: `r-${j.id}-${t}`, grupo: 'Reações', nome: `${j.nome}: ${t}`, onde: t === 'acerto' ? 'Quando a pessoa acerta' : 'Quando a pessoa erra', w: 1024, h: 1536, grade: 128,
    ...pede(`${j.personagem}. ${REACOES[j.id].quem}\n${t === 'acerto' ? 'HIT' : 'MISS'}. ${REACOES[j.id][t]}`, REACAO),
  })));
  return [
    ...gente, ...reacoes,
    {
      id: 'ceu-manha', grupo: 'Céus', nome: 'Manhã', onde: 'Entrada, sala de espera e bloco 1 (mímica)', w: 1536, h: 1024, grade: 256,
      ...pede(`Summer morning over a Japanese hillside town by the sea: huge bright white cumulonimbus clouds against a deep clean blue sky, tiny rooftops, utility poles and wires along the bottom, sparkling ocean in the distance, a few cherry petals in the air.`, CEU),
    },
    {
      id: 'ceu-tarde', grupo: 'Céus', nome: 'Tarde dourada', onde: 'Bloco 2 (desenho)', w: 1536, h: 1024, grade: 256,
      ...pede(`The exact same town and camera angle as the morning sky, now in late golden afternoon: warm amber light, long shadows, clouds with golden edges on a dithered sky that goes from soft blue to honey yellow.`, CEU),
    },
    {
      id: 'ceu-crepusculo', grupo: 'Céus', nome: 'Pôr do sol', onde: 'Bloco 3 (mímica)', w: 1536, h: 1024, grade: 256,
      ...pede(`The exact same town and camera angle, now at twilight: dithered sky from deep violet at the top through hot pink to orange at the horizon, clouds lit from below, the first lit windows and one railway crossing signal, first star visible.`, CEU),
    },
    {
      id: 'ceu-noite', grupo: 'Céus', nome: 'Noite estrelada', onde: 'Bloco 4 (desenho)', w: 1536, h: 1024, grade: 256,
      ...pede(`The exact same town and camera angle, now at night: deep navy and indigo sky with a bright milky way and one comet with a long tail, thin moonlit clouds, warm small windows, the sea reflecting the stars.`, CEU),
    },
    {
      id: 'ceu-lua', grupo: 'Céus', nome: 'Lua vermelha', onde: 'Impostor', w: 1536, h: 1024, grade: 256,
      ...pede(`The exact same town and camera angle, now on an eerie blood-moon night, like the werewolf level of a retro game: dithered sky from almost black maroon at the top to burning crimson at the horizon, one huge red full moon with visible craters in the upper right partly behind dark clouds with red edges, a few pairs of small glowing yellow eyes hidden in the shadows of the trees and rooftops near the side edges, warm small windows, the red moon reflected on the sea.`, CEU),
    },
    {
      id: 'ceu-misterio', grupo: 'Céus', nome: 'Noite de mistério', onde: 'Sim ou não', w: 1536, h: 1024, grade: 256,
      ...pede(`The exact same town and camera angle, now on a mysterious violet night, like the quiz stage of a retro game: dithered sky from very dark purple at the top to glowing magenta at the horizon, a big pale full moon in the upper right with thin clouds crossing it, two soft searchlight beams rising from behind the rooftops at the far left and far right, warm small windows, purple sea with a moon reflection.`, CEU),
    },
    {
      id: 'ceu-final', grupo: 'Céus', nome: 'Festival de fogos', onde: 'Pódio e ranking final', w: 1536, h: 1024, grade: 256,
      ...pede(`The exact same town and camera angle, during a summer festival night: big colorful fireworks opening in the upper left and upper right of the sky, paper lanterns strung along the bottom, their light on the rooftops, festive and emotional.`, CEU),
    },
    {
      id: 'verso', grupo: 'Cartas', nome: 'Verso da carta', onde: 'Toda carta fechada', w: 1024, h: 1536, estilo: ESTILO_CARTA,
      prompt: `CARD STYLE. Vertical 2:3 (1024x1536), the back of the playing cards. Classic ornamental back that looks exactly the same when turned upside down: an even ivory margin all around, inside it a dense symmetrical pattern in deep indigo and ivory with fine gold lines, built from waves, clouds and cherry blossoms. In the center a round medallion where a theatre mask and a paintbrush cross each other, repeated head to foot like a court card. The four suits (heart, diamond, spade, club) appear small inside the pattern near the corners.`,
    },
    {
      id: 'frente-mimica', grupo: 'Cartas', nome: 'Frente da carta de mímica (copas e ouros)', onde: 'Moldura por trás do anime', w: 1024, h: 1536, estilo: ESTILO_CARTA,
      ...pede(`This is the red card, for the suits of hearts and diamonds: decoration in crimson and gold with small theatre masks, ribbons, hearts and diamonds.`, MOLDURA),
    },
    {
      id: 'frente-desenho', grupo: 'Cartas', nome: 'Frente da carta de desenho (espadas e paus)', onde: 'Moldura por trás do anime', w: 1024, h: 1536, estilo: ESTILO_CARTA,
      ...pede(`This is the black card, the sibling of the red one with exactly the same layout, for the suits of spades and clubs: decoration in black, dark navy and gold with small paintbrushes, ink strokes, spades and clubs.`, MOLDURA),
    },
    {
      id: 'frente-simnao', grupo: 'Cartas', nome: 'Frente da carta do sim ou não (ás de estrela)', onde: 'Moldura por trás do personagem', w: 1024, h: 1536, estilo: ESTILO_CARTA,
      ...pede(`This is the ace card, the sibling of the red and black ones with exactly the same layout, for a special suit of stars: decoration in deep violet and gold with small five-pointed stars, crescent moons, magnifying glasses and thin constellations.`, MOLDURA),
    },
    {
      id: 'frente-impostor', grupo: 'Cartas', nome: 'Coringa (a carta do impostor)', onde: 'Só quem é o impostor recebe', w: 1024, h: 1536, estilo: ESTILO_CARTA,
      prompt: `CARD STYLE. Vertical 2:3 (1024x1536), the joker of the same deck, complete, with its picture. In the center, from 16% to 84% of the width and from 8% to 74% of the height: a mischievous anime court jester seen from the waist up, half of the face hidden behind a smiling white theatre mask held in one hand, one finger of the other hand over the lips asking for silence, a three-pointed hat with golden bells, one side of the outfit deep crimson and the other side black, with fine gold engraving lines. Fully clothed, elegant, playful, not scary. Around it, thin gold and crimson lines with small bells, masks and diamonds.
The site prints words on top, so follow these empty areas exactly:
- Title plate: flat plain ivory empty area, from 14% to 86% of the width and from 76% to 96% of the height.
- Left top column, from 2% to 14% of the width and from 2% to 46% of the height: flat plain ivory, completely empty.
- Right bottom column, from 86% to 98% of the width and from 54% to 98% of the height: flat plain ivory, completely empty.`,
    },
    ...[['a', 'a blazing crimson-red phoenix'], ['b', 'a golden-yellow lightning tiger'], ['c', 'an emerald-green sea dragon']].map(([l, bicho]) => ({
      id: 'emblema-' + l, grupo: 'Grupos', nome: `Emblema do grupo ${l.toUpperCase()}`, onde: 'Anúncio da vez e placar do grupo', w: 1024, h: 1024, grade: 64,
      ...pede(`The emblem of group ${l.toUpperCase()}: ${bicho}.`, EMBLEMA),
    })),
    {
      id: 'logo', grupo: 'Marca', nome: 'Logo do jogo', onde: 'Tela de entrada e topo', w: 1536, h: 1024, grade: 192,
      prompt: `PIXEL STYLE, 8x8 blocks: a 192x128 pixel-art title screen logo enlarged 8 times. Horizontal 3:2 (1536x1024) with a transparent background. This is the only image with text, and it must read exactly: "Mímica & Desenho" (with the accent on the first i), in two lines, in big blocky pixel letters like the title screen of a 16-bit anime game: white letters with yellow lower halves, a thick dark-indigo pixel outline and a second outline in sky blue. A small white theatre mask hangs on the word Mímica and a small paintbrush paints a coral line under the word Desenho.`,
    },
  ];
}

export function promptCompleto(elenco) {
  const l = pecas(elenco).filter((p) => p.prompt);
  // Itens seguidos com a mesma regra ficam juntos, com a regra escrita uma vez no começo.
  const itens = l.map((p, i) => {
    const abre = p.regra && p.regra !== l[i - 1]?.regra;
    const n = l.filter((x) => x.regra === p.regra).length;
    const regra = abre ? `##### RULES FOR IMAGES ${i + 1} TO ${i + n} (apply all of them to each one)\n${p.regra}\n\n` : '';
    return `${regra}=== ${i + 1}. ${p.id} (${p.w}x${p.h}) - ${p.nome} ===\n${p.detalhe ?? p.prompt}`;
  }).join('\n\n');
  const cartas = l.map((p, i) => (p.estilo ? i + 1 : 0)).filter(Boolean);
  return `Você vai criar as ${l.length} imagens de um jogo de anime de mímica e desenho, privado, feito para eu jogar com meus amigos. O jogo inteiro é em pixel art bem pixelada, com exceção das cartas: elas são cartas de baralho em alta definição, lisas e nítidas, com um anime no meio. Esse contraste é a ideia do jogo.

Como vamos trabalhar:
- Gere uma imagem por mensagem, na ordem da lista, no tamanho pedido em cada item.
- Comece agora pela imagem 1. Quando eu disser "próxima", faça a seguinte. Se eu disser "refaz" com um comentário, corrija a mesma imagem.
- Antes de cada imagem, escreva só o número e o nome do arquivo.
- São dois estilos, e cada item diz qual usar: PIXEL STYLE em tudo, e CARD STYLE só nas imagens ${cartas.slice(0, -1).join(', ')} e ${cartas.at(-1)}. Não misture os dois.
- Todas as imagens em pixel precisam parecer do mesmo jogo: use a imagem 1 como referência de tamanho do pixel, contorno e cores.
- Siga à risca as áreas vazias e os enquadramentos, porque o site encaixa texto e capas por cima.

${ESTILO}

${ESTILO_CARTA}

${itens}
`;
}
