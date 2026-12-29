import { COMBAT, STYLE_BALANCE } from './balance';
import { CATEGORIES, WEAPONS } from './content';
import type { FighterSpec } from './types';

export interface Derived {
  maxHp: number; dmgMin: number; dmgMax: number; crit: number; dodge: number; attackSpeed: number; moveSpeed: number;
  armor: number; block: number; guardReduction: number; regen: number; reach: number;
}

/** Statistiques secondaires. Même calcul pour l'écran de profil et pour le combat. */
export function derive(f: Pick<FighterSpec, 'level' | 'style' | 'stats' | 'weapon' | 'skills'>): Derived {
  const style = STYLE_BALANCE[f.style];
  const weapon = WEAPONS[f.weapon]!;
  const cat = CATEGORIES[weapon.category];
  const { force, endurance, agilite } = f.stats;
  const mult = style.damage * (1 + force * COMBAT.damagePerForce);
  return {
    maxHp: Math.round((COMBAT.baseHp + endurance * COMBAT.hpPerEndurance + (f.level - 1) * COMBAT.hpPerLevel) * style.hp),
    dmgMin: weapon.min * mult,
    dmgMax: weapon.max * mult,
    crit: COMBAT.critBase + (COMBAT.critMax * agilite) / (agilite + COMBAT.critHalf) + (cat.trait === 'critique' ? 0.06 : 0),
    dodge: Math.max(0, COMBAT.dodgeBase + style.dodge + (COMBAT.dodgeMax * agilite) / (agilite + COMBAT.dodgeHalf)),
    attackSpeed: style.speed * cat.speed * (1 + agilite * COMBAT.attackSpeedPerAgility),
    moveSpeed: (COMBAT.moveSpeed + agilite * COMBAT.moveSpeedPerAgility) * style.move,
    armor: style.armor + (f.skills.includes('bronze') ? 0.1 : 0),
    block: style.block,
    guardReduction: COMBAT.guard.reduction + style.guardReduction,
    regen: (COMBAT.staminaRegenPerSecond + endurance * COMBAT.staminaRegenPerEndurance) * (f.skills.includes('poumons') ? 1.6 : 1),
    reach: cat.reach,
  };
}
