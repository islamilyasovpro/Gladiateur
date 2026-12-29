import type { FightEvent } from '../shared/types';

/** Textes de l'interface. Pour ajouter une langue : copier ce fichier et content.ts, puis traduire. */
export const T = {
  title: 'Sable & Laurier',
  tagline: 'Préparez votre gladiateur. L’arène fait le reste.',
  errors: {
    nom_invalide: 'Entre 3 et 20 lettres. Espaces, tirets et apostrophes sont permis.',
    choix_invalide: 'Ce choix n’existe pas.', apparence_invalide: 'Cette apparence n’existe pas.',
    gladiateur_existant: 'Ce compte a déjà un gladiateur.', aucun_gladiateur: 'Il faut d’abord créer un gladiateur.',
    points_insuffisants: 'Il ne reste pas assez de points.', repartition_invalide: 'Cette répartition est impossible.',
    competence_indisponible: 'Cette compétence n’est plus proposée.', rien_a_reinitialiser: 'Aucun point n’a encore été dépensé.',
    or_insuffisant: 'Il manque des deniers.', objet_introuvable: 'Cet objet n’est plus disponible.', objet_equipe: 'Cette arme est en main : changez d’arme avant de la vendre.',
    niveau_insuffisant: 'Niveau trop bas pour cette arme.', inventaire_plein: 'Le râtelier est plein : vendez une arme.',
    adversaire_introuvable: 'Cet adversaire est déjà parti. En voici d’autres.', trop_vite: 'Un instant : l’arène se prépare.',
    combat_introuvable: 'Ce combat est introuvable.', session_absente: 'Votre session a expiré. Rechargez la page.', compte_suspendu: 'Ce compte est suspendu.',
    identifiants_invalides: 'Nom ou mot de passe incorrect.', nom_deja_pris: 'Ce nom de compte est déjà pris.', compte_deja_protege: 'Ce compte est déjà protégé.',
    requete_invalide: 'Vérifiez les champs : nom de 3 à 20 lettres sans accent ou chiffres, mot de passe de 8 caractères au moins.',
    erreur_serveur: 'Le serveur a trébuché. Réessayez.', reseau: 'Connexion perdue. Vérifiez le réseau, puis réessayez.',
  } as Record<string, string>,
  difficulty: { facile: 'Favorable', egal: 'Serré', difficile: 'Périlleux' },
  status: { saignement: 'Saigne', etourdi: 'Étourdi', entrave: 'Entravé', galvanise: 'Galvanisé', ombre: 'Ombre', centurion: 'Parade' },
};

const pick = (i: number, ...lines: string[]) => lines[i % lines.length]!;

/** Commentaire d'un événement, ou null s'il ne mérite pas une ligne. `minor` : affiché seulement s'il y a de la place. */
export function comment(e: FightEvent, names: [string, string], i: number): { text: string; minor?: boolean } | null {
  if (e.k === 'fever') return { text: 'La foule s’impatiente : les coups font de plus en plus mal !' };
  if (e.k === 'end') return { text: e.reason === 'ko' ? `${names[e.winner]} l’emporte !` : `Le temps est écoulé : ${names[e.winner]} gagne aux points.` };
  const me = names[e.s], foe = names[(1 - e.s) as 0 | 1];
  switch (e.k) {
    case 'hit': {
      if (e.atk === 'centurion') return { text: `${me} renvoie le coup : ${e.dmg} !` };
      if (e.atk === 'riposte') return { text: `Riposte de ${me} : ${e.dmg}.` };
      if (e.atk === 'colosse') return { text: `La Frappe du Colosse tombe sur ${foe} : ${e.dmg} !` };
      if (e.atk === 'charge') return { text: `${me} percute ${foe} de plein fouet : ${e.dmg} !` };
      if (e.crit && !e.blocked) return { text: pick(i, `Coup critique de ${me} : ${e.dmg} !`, `${me} trouve la faille : ${e.dmg} !`, `Les gradins se lèvent : ${e.dmg} pour ${me} !`) };
      if (e.blocked) return { text: pick(i, `${foe} amortit le coup : ${e.dmg}.`, `La garde de ${foe} tient bon : ${e.dmg}.`), minor: true };
      if (e.atk === 'puissant') return { text: pick(i, `Coup puissant de ${me} : ${e.dmg}.`, `${me} frappe lourd : ${e.dmg}.`) };
      return { text: pick(i, `${me} touche : ${e.dmg}.`, `${me} place un coup : ${e.dmg}.`), minor: true };
    }
    case 'dodge': return { text: pick(i, `${me} se dérobe au dernier moment.`, `Dans le vide ! ${me} n’est déjà plus là.`, `${me} esquive d’un pas.`), minor: true };
    case 'parry': return { text: `Parade parfaite de ${me} !` };
    case 'break': return { text: `La garde de ${me} vole en éclats !` };
    case 'survive': return { text: `${me} refuse de tomber : Dernier souffle !` };
    case 'skill': return { text: { filet: `${me} lance le filet…`, parade_centurion: `${me} se campe derrière son bouclier.`, charge: `${me} baisse la tête et charge !`, danse: `${me} entame la Danse des lames !`, colosse: `${me} prend un élan immense…`, cri: `${me} pousse un cri de guerre !`, ombre: `${me} se fond dans son ombre.` }[e.id] ?? me };
    case 'status': return e.id === 'entrave' ? { text: `${me} se débat dans le filet !` } : e.id === 'saignement' ? { text: `${me} saigne.`, minor: true } : null;
    case 'rest': return { text: `${me} reprend son souffle.`, minor: true };
    default: return null;
  }
}
