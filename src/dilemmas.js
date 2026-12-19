// Consequential Frontier Dilemmas for Almond Valley.
// Pure ES module (no DOM/Three.js) triggered by live simulation pressure so every crisis
// puts a sharp, meaningful trade-off in front of the player instead of silent log lines.

export const DILEMMAS = [
  {
    id: 'dry_well_surge',
    title: 'Reserve Basins Dropping',
    speakerRole: 'Heartwell Crew',
    when: (sim) => sim.day() >= 2 && (sim.S.res.water / Math.max(1, sim.C.waterCap) < 0.34 || sim.aqLevel() < 0.60),
    desc: (sim) => `The reserve basins are down to ${Math.round(sim.S.res.water)} units and demand is pulling hard (${Math.round(sim.hwRates.demand || 0)}/day). The drill crew wants orders before the raw basins open.`,
    choices: [
      {
        id: 'overdrive',
        label: 'Overdrive the Drill & Pumps',
        tag: '+240 water · −20% drill & pump condition · Overdrive ON',
        apply(sim) {
          sim.add('water', 240);
          sim.S.hw.cond.drill = Math.max(15, sim.S.hw.cond.drill - 20);
          sim.S.hw.cond.pump = Math.max(15, sim.S.hw.cond.pump - 20);
          sim.S.hw.overdrive = true;
          sim.log('Heartwell pushed into Overdrive to refill the basins. Watch component wear.', 'warn');
        },
      },
      {
        id: 'cisterns',
        label: 'Patch & Tap Sealed Cisterns',
        tag: '−10 parts, −35 scrip · +300 water · +4 morale',
        cost: { parts: 10, scrip: 35 },
        apply(sim) {
          sim.pay({ parts: 10, scrip: 35 });
          sim.add('water', 300);
          sim.S.morale = Math.min(100, sim.S.morale + 4);
          sim.log('Crew tapped the sealed frontier cisterns (+300 water).', 'good');
        },
      },
      {
        id: 'ration',
        label: 'Enforce Emergency Rationing',
        tag: 'Water Rationing ON · −6 morale · spares machinery',
        apply(sim) {
          sim.S.policies.ration = true;
          sim.S.morale = Math.max(0, sim.S.morale - 6);
          sim.log('Emergency water rationing enacted to hold the basins.', 'warn');
        },
      },
    ],
  },
  {
    id: 'hungry_week',
    title: 'Ration Stores Running Thin',
    speakerRole: 'Merchant',
    when: (sim) => sim.day() >= 2 && sim.S.res.food / Math.max(1, sim.S.pop) < 2.2,
    desc: (sim) => `Only ${Math.round(sim.S.res.food)} rations remain for ${sim.S.pop} people—barely two days of food. People are already queuing early at the Market.`,
    choices: [
      {
        id: 'buy_crates',
        label: 'Buy Emergency Rail Crates',
        tag: '−55 scrip · +135 rations · +3 morale',
        cost: { scrip: 55 },
        apply(sim) {
          sim.pay({ scrip: 55 });
          sim.add('food', 135);
          sim.S.morale = Math.min(100, sim.S.morale + 3);
          sim.log('Emergency rail crates bought off a passing tender (+135 rations).', 'good');
        },
      },
      {
        id: 'forage',
        label: 'Send Forced Rim Foraging',
        tag: '+105 rations · 2 workers fall ill · −5 morale',
        apply(sim) {
          sim.add('food', 105);
          sim.S.sick = Math.min(sim.S.pop, sim.S.sick + 2);
          sim.S.morale = Math.max(0, sim.S.morale - 5);
          sim.log('Forced foraging party returned with 105 rations, but two collapsed from heat exhaustion.', 'warn');
        },
      },
      {
        id: 'tighten',
        label: 'Tighten Belts & Hold Scrip',
        tag: '−9 morale · saves scrip & crew health',
        apply(sim) {
          sim.S.morale = Math.max(0, sim.S.morale - 9);
          sim.log('Rations stretched thin. Morale dropped across the valley.', 'warn');
        },
      },
    ],
  },
  {
    id: 'turbine_knock',
    title: 'Heartwell Turbine Bearing Knock',
    speakerRole: 'Machinist',
    when: (sim) => sim.day() >= 3 && Object.values(sim.S.hw.cond).some(v => v < 64),
    desc: () => 'A heavy metallic knock is echoing out of the Heartwell turbine casing. Left unchecked, it will shear a shaft and cut power to the entire valley.',
    choices: [
      {
        id: 'rebuild',
        label: 'Strip Parts for Immediate Rebuild',
        tag: '−8 parts · +35% condition to worst Heartwell parts',
        cost: { parts: 8 },
        apply(sim) {
          sim.pay({ parts: 8 });
          for (const k of ['turA', 'turB', 'drill', 'pump', 'silo']) {
            if (sim.S.hw.cond[k] < 75) {
              sim.S.hw.cond[k] = Math.min(100, sim.S.hw.cond[k] + 35);
              delete sim.S.hw.broken[k];
            }
          }
          sim.log('Machinists rebuilt the worn Heartwell bearings before failure.', 'good');
        },
      },
      {
        id: 'push',
        label: 'Push Through the Shift',
        tag: '+110 water & +40 wood surge · −22% turbine condition',
        apply(sim) {
          sim.add('water', 110);
          sim.add('wood', 40);
          sim.S.hw.cond.turA = Math.max(5, sim.S.hw.cond.turA - 22);
          sim.log('Turbines pushed hard through the knock—bearings took heavy damage.', 'warn');
        },
      },
    ],
  },
  {
    id: 'stranded_caravan',
    title: 'Stranded Rim Caravan',
    speakerRole: 'Hunter',
    when: (sim) => sim.day() >= 4 && sim.day() <= 14,
    desc: () => 'A broken-down salvage caravan is signaling from the east rim. Their water skins are dry, and they are hauling crates of machined parts and aether cells.',
    choices: [
      {
        id: 'aid',
        label: 'Share Water & Rations',
        tag: '−130 water, −40 rations · +16 parts, +12 aether, +70 scrip, +5 morale',
        cost: { water: 130, food: 40 },
        apply(sim) {
          sim.pay({ water: 130, food: 40 });
          sim.add('parts', 16);
          sim.add('aether', 12);
          sim.add('scrip', 70);
          sim.S.morale = Math.min(100, sim.S.morale + 5);
          sim.log('Aided the stranded caravan. They repaid the valley with parts, aether, and scrip.', 'good');
        },
      },
      {
        id: 'toll',
        label: 'Sell Water at Frontier Rate',
        tag: '−70 water · +75 scrip · −3 morale',
        cost: { water: 70 },
        apply(sim) {
          sim.pay({ water: 70 });
          sim.add('scrip', 75);
          sim.S.morale = Math.max(0, sim.S.morale - 3);
          sim.log('Sold 70 water to the rim caravan for 75 scrip.', 'info');
        },
      },
      {
        id: 'turn_away',
        label: 'Turn Them Away',
        tag: 'Keep all reserves · −5 morale',
        apply(sim) {
          sim.S.morale = Math.max(0, sim.S.morale - 5);
          sim.log('Turned the rim caravan away to guard the valley\'s reserves.', 'warn');
        },
      },
    ],
  },
  {
    id: 'deep_vein_gamble',
    title: 'Collapsed Rail Tunnel Vein',
    speakerRole: 'Quarryman',
    when: (sim) => sim.day() >= 6 && sim.S.res.metal < 85,
    desc: () => 'Quarry crews broke into a collapsed pre-rail supply tunnel loaded with iron rails and intact gears—but the shoring is unstable.',
    choices: [
      {
        id: 'excavate',
        label: 'Shore & Strip the Full Tunnel',
        tag: '−35 timber, −4 parts · +95 iron, +14 parts · 2 injured',
        cost: { wood: 35, parts: 4 },
        apply(sim) {
          sim.pay({ wood: 35, parts: 4 });
          sim.add('metal', 95);
          sim.add('parts', 14);
          sim.S.sick = Math.min(sim.S.pop, sim.S.sick + 2);
          sim.log('Stripped the collapsed tunnel (+95 iron, +14 parts), but rockfall injured two workers.', 'warn');
        },
      },
      {
        id: 'mouth',
        label: 'Salvage Only the Safe Mouth',
        tag: '+42 iron · zero injuries',
        apply(sim) {
          sim.add('metal', 42);
          sim.log('Safely salvaged 42 iron from the tunnel mouth.', 'good');
        },
      },
    ],
  },
  {
    id: 'double_noon_ultimatum',
    title: 'Twin Suns Overhead — Crew Petition',
    speakerRole: 'Teacher',
    when: (sim) => sim.seasonName() === 'Double Noon' || sim.T >= 39,
    desc: (sim) => `The canyon floor just hit ${Math.round(sim.T)}°C. Outdoor crews are demanding relief before heat sickness tears through the valley.`,
    choices: [
      {
        id: 'night_shift',
        label: 'Order Night Shifts & Misting',
        tag: 'Night Shift ON · −90 water · +5 morale',
        cost: { water: 90 },
        apply(sim) {
          sim.pay({ water: 90 });
          sim.S.policies.nightshift = true;
          sim.S.morale = Math.min(100, sim.S.morale + 5);
          sim.log('Outdoor crews shifted to cool night hours with emergency misting.', 'good');
        },
      },
      {
        id: 'push_day',
        label: 'Hold Full Daylight Shifts',
        tag: '+55 timber, +40 stone, +10 parts · −11 morale · +3 sick',
        apply(sim) {
          sim.add('wood', 55);
          sim.add('stone', 40);
          sim.add('parts', 10);
          sim.S.sick = Math.min(sim.S.pop, sim.S.sick + 3);
          sim.S.morale = Math.max(0, sim.S.morale - 11);
          sim.log('Held full daylight shifts through the heatwave. Output surged, but three workers collapsed.', 'crit');
        },
      },
      {
        id: 'feast',
        label: 'Hold Cool-Evening Rations Feast',
        tag: '−45 rations, −45 scrip · +14 morale',
        cost: { food: 45, scrip: 45 },
        apply(sim) {
          sim.pay({ food: 45, scrip: 45 });
          sim.S.morale = Math.min(100, sim.S.morale + 14);
          sim.log('Evening rations feast lifted spirits across the sweltering valley (+14 morale).', 'good');
        },
      },
    ],
  },
];

export function checkDilemmas(sim, dt) {
  const S = sim.S;
  if (!S.dilemmas) S.dilemmas = { seen: {}, active: null, cooldown: 28 };
  const D = S.dilemmas;
  if (D.active) return;
  D.cooldown = Math.max(0, (D.cooldown || 0) - dt);
  if (D.cooldown > 0) return;

  for (const d of DILEMMAS) {
    if (D.seen[d.id]) continue;
    if (!d.when(sim)) continue;
    D.active = d.id;
    D.seen[d.id] = sim.day() + 1;
    D.cooldown = 44; // at least ~1.8 days between dilemmas
    sim.events.push({ type: 'dilemma', id: d.id });
    return;
  }
}

export function getDilemmaView(sim) {
  const id = sim.S.dilemmas && sim.S.dilemmas.active;
  if (!id) return null;
  const d = DILEMMAS.find(x => x.id === id);
  if (!d) return null;
  return {
    id: d.id,
    title: d.title,
    speakerRole: d.speakerRole,
    desc: d.desc(sim),
    choices: d.choices.map(c => ({
      id: c.id,
      label: c.label,
      tag: c.tag,
      canAfford: !c.cost || sim.canAfford(c.cost),
    })),
  };
}

export function resolveDilemma(sim, choiceId) {
  const D = sim.S.dilemmas;
  if (!D || !D.active) return { ok: false, reason: 'No active dilemma' };
  const d = DILEMMAS.find(x => x.id === D.active);
  if (!d) { D.active = null; return { ok: false, reason: 'Unknown dilemma' }; }
  const c = d.choices.find(x => x.id === choiceId);
  if (!c) return { ok: false, reason: 'Invalid choice' };
  if (c.cost && !sim.canAfford(c.cost)) return { ok: false, reason: 'Not enough resources' };
  D.active = null;
  c.apply(sim);
  sim.society.witness(d,c);
  return { ok: true, id: d.id, choice: c.id };
}
