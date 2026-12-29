import type { ArenaId, BehaviorId, Rarity, StatId, Stats, StyleId, WeaponCategory } from './types';

/** Contenu du jeu : textes et données. Les réglages chiffrés globaux sont dans balance.ts. */

export const STATS: Record<StatId, { name: string; effect: string }> = {
  force: { name: 'Force', effect: 'Augmente les dégâts de chaque coup.' },
  endurance: { name: 'Endurance', effect: 'Augmente la vie et la vitesse à laquelle le souffle revient.' },
  agilite: { name: 'Agilité', effect: 'Augmente l’esquive, les coups critiques et la vitesse.' },
};

export const STYLES: Record<StyleId, { name: string; motto: string; text: string; strong: string; weak: string }> = {
  muraille: { name: 'Le Muraille', motto: 'Que la vague se brise.', text: 'Un grand bouclier, beaucoup de vie, et la patience d’attendre l’erreur adverse.', strong: 'Bloque souvent, même sans se mettre en garde.', weak: 'Lent. Les coups puissants brisent sa garde.' },
  retiaire: { name: 'Le Rétiaire', motto: 'Je pêche des hommes.', text: 'Un trident pour tenir l’autre à distance, un filet pour l’empêcher d’approcher.', strong: 'Frappe de loin et immobilise.', weak: 'Aucune armure : souffre quand on le colle.' },
  secutor: { name: 'Le Secutor', motto: 'Tu peux courir.', text: 'Casque lisse, armure lourde, arme courte. Il poursuit et ne lâche plus.', strong: 'Comble la distance d’une charge et encaisse bien.', weak: 'Sans point fort écrasant : tout se joue à la préparation.' },
  dimachaerus: { name: 'Le Dimachaerus', motto: 'Deux lames, aucun regret.', text: 'Une arme dans chaque main et rien pour se protéger.', strong: 'Le plus rapide : il noie l’adversaire sous les coups.', weak: 'Fragile et vite essoufflé.' },
};

export const BEHAVIORS: Record<BehaviorId, { name: string; text: string }> = {
  agressif: { name: 'Agressif', text: 'Avance, frappe et économise peu son souffle.' },
  equilibre: { name: 'Équilibré', text: 'Alterne attaque et garde selon la situation.' },
  defensif: { name: 'Défensif', text: 'Se couvre, garde du souffle et use l’adversaire.' },
  tactique: { name: 'Tactique', text: 'Lit l’adversaire : punit une garde, un étourdissement ou un essoufflement.' },
};

export interface Origin { name: string; text: string; stats?: Partial<Stats>; gold?: number; xp?: number; bonus: string }
export const ORIGINS: Record<string, Origin> = {
  legionnaire: { name: 'Ancien légionnaire', text: 'Vingt ans de marche, trois campagnes, une solde jamais versée.', stats: { endurance: 2 }, bonus: '+2 Endurance' },
  revolte: { name: 'Esclave révolté', text: 'La chaîne a cédé avant toi.', stats: { force: 1, agilite: 1 }, bonus: '+1 Force, +1 Agilité' },
  chasseur: { name: 'Chasseur de monstres', text: 'On te payait à la griffe. Tu en portes encore une autour du cou.', stats: { agilite: 2 }, bonus: '+2 Agilité' },
  mercenaire: { name: 'Mercenaire étranger', text: 'Tu as changé de camp aussi souvent que de sandales.', stats: { force: 1, endurance: 1 }, bonus: '+1 Force, +1 Endurance' },
  noble: { name: 'Noble déchu', text: 'Il te reste un nom, une bague et beaucoup de créanciers.', gold: 160, bonus: '+160 deniers' },
  amazone: { name: 'Sang d’Amazone', text: 'Les tiens t’ont appris l’arc, la course et le mépris des tribunes.', stats: { endurance: 1, agilite: 1 }, bonus: '+1 Endurance, +1 Agilité' },
  mystique: { name: 'Mystique du désert', text: 'Tu retiens tout : les étoiles, les vents, la façon dont un homme va frapper.', xp: 0.12, bonus: '+12 % d’expérience' },
  forgeron: { name: 'Forgeron devenu combattant', text: 'Tu connais le poids d’une lame mieux que ceux qui les portent.', stats: { force: 2 }, bonus: '+2 Force' },
};

export const RARITIES: Record<Rarity, { name: string; color: string; weight: number }> = {
  commun: { name: 'Commun', color: '#7d6a62', weight: 60 },
  peu_commun: { name: 'Peu commun', color: '#0b7f6f', weight: 28 },
  rare: { name: 'Rare', color: '#2459b8', weight: 10 },
  epique: { name: 'Épique', color: '#8a2a9b', weight: 3 },
};

export type Trait = 'critique' | 'etourdit' | 'perce' | 'saigne' | 'allonge' | null;
export const CATEGORIES: Record<WeaponCategory, { name: string; min: number; max: number; speed: number; reach: number; trait: Trait; traitText: string; pair?: boolean }> = {
  glaive: { name: 'Glaive', min: 9, max: 13, speed: 1, reach: 1.7, trait: 'critique', traitText: '+6 % de coups critiques' },
  masse: { name: 'Masse', min: 11, max: 16, speed: 0.87, reach: 1.6, trait: 'etourdit', traitText: 'Les coups puissants étourdissent' },
  hache: { name: 'Hache', min: 11, max: 14, speed: 0.85, reach: 1.7, trait: 'perce', traitText: 'Ignore l’armure et la moitié des blocages' },
  trident: { name: 'Trident', min: 8, max: 12, speed: 0.98, reach: 2.5, trait: 'saigne', traitText: '16 % de chances de faire saigner' },
  lance: { name: 'Lance', min: 8, max: 12, speed: 0.98, reach: 2.9, trait: 'allonge', traitText: 'La plus longue portée' },
  dagues: { name: 'Dagues jumelles', min: 6, max: 8, speed: 1.42, reach: 1.35, trait: 'critique', traitText: '+6 % de coups critiques', pair: true },
  sicas: { name: 'Sicas jumelles', min: 6, max: 10, speed: 1.16, reach: 1.55, trait: 'saigne', traitText: '16 % de chances de faire saigner', pair: true },
};

export interface Weapon { id: string; name: string; text: string; category: WeaponCategory; rarity: Rarity; level: number; min: number; max: number; price: number }

const TIERS: { rarity: Rarity; level: number; power: number; price: number }[] = [
  { rarity: 'commun', level: 1, power: 1, price: 30 },
  { rarity: 'peu_commun', level: 3, power: 1.08, price: 120 },
  { rarity: 'rare', level: 6, power: 1.17, price: 320 },
  { rarity: 'epique', level: 9, power: 1.27, price: 800 },
];
const ARMORY: Record<WeaponCategory, [string, string][]> = {
  glaive: [['Glaive de caserne', 'Mille mains l’ont tenu. Aucune ne l’a affûté.'], ['Glaive du portier', 'Il gardait une villa. La villa a brûlé, pas lui.'], ['Langue-de-Vipère', 'Une lame fine qui parle avant toi.'], ['Midi Pile', 'Sans ombre, comme l’heure où l’on entre dans l’arène.']],
  masse: [['Gourdin cerclé', 'Un pied de table qui a pris du galon.'], ['Pilon du boulanger', 'Sent encore la farine.'], ['Tête-de-Bélier', 'Frappe aux portes. Ne demande pas à entrer.'], ['Le Dernier Mot', 'Clôt toutes les discussions.']],
  hache: [['Hachette de bûcheron', 'Elle préférait les chênes.'], ['Fend-Portail', 'Utile quand on a oublié sa clé.'], ['Croissant de Fer', 'Deux tranchants, un seul avis.'], ['Coupe-Destin', 'Les Parques ont porté plainte.']],
  trident: [['Fourche de pêcheur', 'Trois dents, dont une tordue.'], ['Trident du môle', 'Le sel a mangé la hampe, pas les pointes.'], ['Marée Haute', 'Quand elle monte, on recule.'], ['Dent de l’Abysse', 'Remontée d’un fond où personne ne pêche.']],
  lance: [['Pique de veilleur', 'Longue, simple, ennuyeuse. Efficace.'], ['Lance du relais', 'A traversé la province plus vite que le courrier.'], ['Aiguille du Sud', 'Trouve toujours la couture.'], ['Horizon', 'On voit la pointe. On ne voit pas venir la suite.']],
  dagues: [['Couteaux de cuisine', 'La cuisinière les cherche encore.'], ['Les Deux Sœurs', 'Elles finissent les phrases l’une de l’autre.'], ['Crocs de Louve', 'Nourries à l’acier.'], ['Avant et Après', 'Entre les deux, il se passe quelque chose.']],
  sicas: [['Sicas émoussées', 'Courbes comme une excuse.'], ['Faucilles de moisson', 'La saison est ouverte toute l’année.'], ['Ailes de Milan', 'Elles tournent, puis elles tombent.'], ['Lune et Contre-lune', 'Deux quartiers qui font une nuit entière.']],
};

export const WEAPONS: Record<string, Weapon> = Object.fromEntries(
  (Object.keys(ARMORY) as WeaponCategory[]).flatMap((category) =>
    ARMORY[category].map(([name, text], i) => {
      const tier = TIERS[i]!;
      const base = CATEGORIES[category];
      const id = `${category}_${i + 1}`;
      return [id, { id, name, text, category, rarity: tier.rarity, level: tier.level, price: tier.price, min: Math.round(base.min * tier.power * 10) / 10, max: Math.round(base.max * tier.power * 10) / 10 }];
    }),
  ),
);

export interface Skill {
  id: string; name: string; text: string; kind: 'active' | 'passive'; signature?: boolean;
  /** Pour les compétences actives. */
  cooldown?: number; stamina?: number; range?: number; windup?: number;
  condition: string;
}
const skill = (s: Skill) => s;
export const SKILLS: Record<string, Skill> = {
  parade_centurion: skill({ id: 'parade_centurion', name: 'Parade du Centurion', text: 'Pendant 1,8 s, pare tout. Le premier attaquant paré est frappé et étourdi.', kind: 'active', signature: true, cooldown: 11000, stamina: 12, range: 3.2, windup: 150, condition: 'Adversaire à portée' }),
  filet: skill({ id: 'filet', name: 'Filet entravant', text: 'Lance le filet : 2,4 s sans pouvoir bouger ni esquiver, et des attaques plus lentes.', kind: 'active', signature: true, cooldown: 12000, stamina: 14, range: 4.5, windup: 450, condition: 'Adversaire à moins de 4,5 pas' }),
  charge: skill({ id: 'charge', name: 'Charge au casque', text: 'Se rue sur l’adversaire, le frappe et l’étourdit brièvement.', kind: 'active', signature: true, cooldown: 11000, stamina: 16, range: 6, windup: 450, condition: 'Adversaire à moins de 6 pas' }),
  danse: skill({ id: 'danse', name: 'Danse des lames', text: 'Quatre coups enchaînés, chacun à 48 % des dégâts.', kind: 'active', signature: true, cooldown: 10000, stamina: 24, range: 1.6, windup: 300, condition: 'Au contact' }),

  colosse: skill({ id: 'colosse', name: 'Frappe du Colosse', text: 'Un coup à 250 % des dégâts qui traverse les gardes et repousse.', kind: 'active', cooldown: 12000, stamina: 26, range: 1.6, windup: 750, condition: 'Au contact' }),
  cri: skill({ id: 'cri', name: 'Cri de guerre', text: '+30 % de dégâts pendant 6 s et l’adversaire perd 18 de souffle.', kind: 'active', cooldown: 16000, stamina: 6, range: 5, windup: 400, condition: 'Adversaire à moins de 5 pas' }),
  ombre: skill({ id: 'ombre', name: 'Pas de l’Ombre', text: 'Esquive à coup sûr la prochaine attaque, puis frappe 40 % plus fort.', kind: 'active', cooldown: 11000, stamina: 10, range: 3, windup: 200, condition: 'Adversaire à portée' }),
  rage: skill({ id: 'rage', name: 'Rage du Minotaure', text: 'Sous 35 % de vie : +25 % de dégâts et +10 % de vitesse.', kind: 'passive', condition: 'Moins de 35 % de vie' }),
  riposte: skill({ id: 'riposte', name: 'Riposte sanglante', text: 'Après une esquive ou un blocage, 30 % de chances de contre-attaquer et de faire saigner.', kind: 'passive', condition: 'Après une esquive ou un blocage' }),
  dernier_souffle: skill({ id: 'dernier_souffle', name: 'Dernier souffle', text: 'Une fois par combat, survit à un coup fatal et récupère 10 % de vie.', kind: 'passive', condition: 'Coup fatal, une fois' }),
  grace: skill({ id: 'grace', name: 'Coup de grâce', text: '+35 % de dégâts contre un adversaire sous 35 % de vie.', kind: 'passive', condition: 'Adversaire sous 35 % de vie' }),
  bronze: skill({ id: 'bronze', name: 'Peau de bronze', text: 'Réduit de 10 % tous les dégâts reçus.', kind: 'passive', condition: 'Permanent' }),
  poumons: skill({ id: 'poumons', name: 'Souffle de forge', text: 'Le souffle revient 60 % plus vite et chaque pause rend un peu de vie.', kind: 'passive', condition: 'Permanent' }),
};
export const CHOICE_SKILLS = Object.values(SKILLS).filter((s) => !s.signature).map((s) => s.id);

export const ARENAS: Record<ArenaId, { name: string; text: string }> = {
  amphitheatre: { name: 'Grand amphithéâtre', text: 'Quarante rangs de gradins et pas une place à l’ombre.' },
  port: { name: 'Arène du vieux port', text: 'On se bat sur le quai. Les mouettes parient.' },
  volcan: { name: 'Fosse du volcan', text: 'Le sol tremble un peu. C’est normal, paraît-il.' },
};

export const TITLES = ['Sans-nom', 'Mange-sable', 'Pied ferme', 'Lame connue', 'Favori des gradins', 'Fléau du quartier', 'Voix de la foule', 'Bras de légende', 'Terreur des paris', 'Couronne en vue'] as const;
export const titleFor = (level: number) => TITLES[Math.min(TITLES.length, Math.max(1, level)) - 1]!;

export const BOT_NAMES = ['Varro le Borgne', 'Nysa', 'Tullus Trois-Doigts', 'Kallias', 'Drusa la Rousse', 'Okeanos', 'Petra de Leptis', 'Brennos', 'Livia Sans-Peur', 'Thamos', 'Gorga', 'Ismène', 'Publius Bras-Court', 'Azra', 'Corvin', 'Melita', 'Hanno', 'Sextia la Douce', 'Rufio', 'Eudoxia', 'Baltus', 'Némée', 'Cassia Vif-Argent', 'Orso', 'Zénon le Têtu', 'Ravenna', 'Tigellus', 'Xantha', 'Marcellin', 'Ourania', 'Bato des Quais', 'Philoé'];
