// =====================================================================
//  MURO DE ESCUDOS – Configuración
//  Todas las estadísticas del juego viven aquí. Para añadir una unidad
//  nueva basta con crear su entrada (y, si tiene un comportamiento
//  nuevo, un nuevo "kind" en defenders.js / enemies.js).
// =====================================================================

export const CONFIG = {
  canvas: { width: 1280, height: 720 },

  // Tablero: 5 carriles x 9 columnas
  grid: { rows: 5, cols: 9, cell: 100, x: 180, y: 150 },

  // Límites horizontales (en píxeles lógicos)
  hallX: 70,          // si un enemigo pasa de aquí, ha entrado en el salón
  ravenTriggerX: 158, // aquí despierta el cuervo de Odín del carril
  spawnX: 1320,       // los enemigos aparecen fuera de la pantalla, a la derecha

  economy: {
    startEmbers: 50,
    skyInterval: 8,     // cada cuántos segundos cae una brasa del cielo
    skyFirstDelay: 4,
    skyValue: 25,
    skyFallSpeed: 95,   // px/s
    emberLifetime: 8,   // segundos que dura una brasa en el suelo
  },

  cold: {
    range: 2,           // casillas de alcance de una hoguera (en su carril y los vecinos)
    riseRate: 3,        // % por segundo sin hoguera cerca
    fallRate: 10,       // % por segundo con hoguera cerca
    slowThreshold: 50,  // por encima de esto ataca a la mitad de velocidad
    unfreezeAt: 60,     // tras congelarse, vuelve a funcionar al bajar de este valor
  },

  combat: {
    enemyBiteInterval: 0.5, // los enemigos golpean en mordiscos (dps * intervalo)
    hitFlash: 0.12,
    deathFade: 0.7,
  },

  raven: { speed: 950, bossDamage: 1000 },

  maxSelectedCards: 6,
  startingUnlocks: ['hoguera', 'arquero'],

  // ------------------------------------------------------------------
  //  DEFENSORES
  //  kind: producer | shooter | wall | bomb | charger | aura | platform
  // ------------------------------------------------------------------
  defenders: {
    hoguera: {
      name: 'Hoguera', kind: 'producer', cost: 50, cooldown: 5, hp: 300,
      color: '#e8742a', produceInterval: 10, firstProduce: 6, produceValue: 25,
      coldImmune: true,
      desc: 'Genera una brasa cada 10 s y aleja la escarcha de los defensores cercanos.',
      upgrade: {
        cost: 75, name: 'Hoguera rúnica', hp: 400, produceCount: 2, heatRange: 3,
        desc: 'Llama azul: suelta 2 brasas cada 10 s y calienta hasta 3 casillas.',
      },
    },
    arquero: {
      name: 'Arquero', kind: 'shooter', cost: 100, cooldown: 7, hp: 300,
      color: '#7a4b2a', attackInterval: 1.5, damage: 20, projectile: 'arrow',
      desc: 'Dispara una flecha cada 1,5 s a los enemigos de su carril.',
      upgrade: {
        cost: 150, name: 'Arquero de élite', hp: 400, damage: 25, projectile: 'firearrow', pierce: 2,
        desc: 'Flechas de fuego de 25 de daño que atraviesan a 2 enemigos.',
      },
    },
    muro: {
      name: 'Muro de escudos', kind: 'wall', cost: 50, cooldown: 20, hp: 400,
      color: '#8a8f99',
      desc: 'Resistente muralla de escudos. No ataca, pero frena el avance.',
      upgrade: {
        cost: 100, name: 'Muro de hierro', hp: 1000, thorns: 5,
        desc: '1000 de vida y devuelve 5 de daño por cada golpe que recibe.',
      },
    },
    lanzador: {
      name: 'Lanzador de hachas', kind: 'shooter', cost: 175, cooldown: 7, hp: 300,
      color: '#a0522d', attackInterval: 1.5, damage: 20, projectile: 'axe',
      burst: 2, burstDelay: 0.22,
      desc: 'Lanza dos hachas seguidas cada 1,5 s.',
      upgrade: {
        cost: 250, name: 'Berserker', hp: 400, burst: 3, attackInterval: 1.3,
        desc: 'Lanza 3 hachas seguidas cada 1,3 s.',
      },
    },
    volva: {
      name: 'Völva', kind: 'shooter', cost: 175, cooldown: 7, hp: 300,
      color: '#6c5aa8', attackInterval: 1.5, damage: 20, projectile: 'frost',
      slow: 0.5, slowDuration: 3,
      desc: 'Chamana que dispara escarcha: daña y ralentiza un 50 % durante 3 s.',
      upgrade: {
        cost: 250, name: 'Völva de la ventisca', hp: 400, damage: 25, slowDuration: 4, splash: 120,
        desc: 'Escarcha de 25 de daño que ralentiza 4 s al objetivo y a los enemigos cercanos.',
      },
    },
    barril: {
      name: 'Barril de hidromiel', kind: 'bomb', cost: 150, cooldown: 35, hp: 2000,
      color: '#8a5a2b', fuse: 1, damage: 300, radius: 1, coldImmune: true,
      desc: 'Explota al segundo de colocarlo: 300 de daño en un área de 3x3. No se puede mejorar.',
    },
    reno: {
      name: 'Reno de guerra', kind: 'charger', cost: 125, cooldown: 20, hp: 300,
      color: '#8b6b4a', triggerRange: 1, chargeSpeed: 480, damage: 150,
      desc: 'Cuando un enemigo se acerca, embiste todo el carril (150 de daño a cada uno).',
      upgrade: {
        cost: 200, name: 'Reno de Odín', hp: 400, damage: 250, knockback: 70, stun: 1.5,
        desc: 'Embestida de 250 de daño que empuja y aturde 1,5 s.',
      },
    },
    piedra: {
      name: 'Piedra rúnica', kind: 'aura', cost: 125, cooldown: 15, hp: 300,
      color: '#6f7782', damageBonus: 0.25,
      desc: 'Los defensores de las 8 casillas vecinas hacen un 25 % más de daño.',
      upgrade: {
        cost: 200, name: 'Piedra de Odín', hp: 450, damageBonus: 0.5, heal: 6,
        desc: '+50 % de daño a los vecinos y los cura 6 PV por segundo.',
      },
    },
    drakkar: {
      name: 'Drakkar', kind: 'platform', cost: 25, cooldown: 5, hp: 300,
      color: '#7a5230', waterOnly: true, coldImmune: true,
      desc: 'Plataforma flotante. En el agua, los defensores deben ir sobre un drakkar.',
      upgrade: {
        cost: 50, name: 'Drakkar de guerra', hp: 700, rateBonus: 1.25,
        desc: '700 de vida y el defensor que lleva encima ataca un 25 % más rápido.',
      },
    },
  },

  // ------------------------------------------------------------------
  //  ENEMIGOS  (speed en px/s; una casilla = 100 px)
  // ------------------------------------------------------------------
  enemies: {
    // --- Trolls ---------------------------------------------------------
    skogstroll: {
      name: 'Troll del bosque', hp: 100, speed: 16, dps: 10, width: 50, drawSize: 115,
      color: '#7f9a5a',
      desc: 'Troll pequeño y testarudo. Muerde todo lo que encuentra.',
    },
    trollEscudo: {
      name: 'Troll con escudo', hp: 250, speed: 16, dps: 10, width: 54, drawSize: 115,
      color: '#7f9a5a', shieldBelow: 100,
      desc: 'Se protege con un escudo de corteza. Al romperlo sigue como un troll normal.',
    },
    bergtroll: {
      name: 'Troll de montaña', hp: 600, speed: 8, dps: 40, width: 80, drawSize: 150,
      color: '#7d7f86', shakeOnHit: 2,
      desc: 'Enorme, lento y de piedra. Golpea muy fuerte.',
    },
    // --- Bestias ---------------------------------------------------------
    lobo: {
      name: 'Lobo de Fenrir', hp: 70, speed: 32, dps: 10, width: 60, drawSize: 110,
      color: '#4a4f5a',
      desc: 'Corre el doble de rápido.',
    },
    lindorm: {
      name: 'Lindorm', hp: 350, speed: 20, dps: 20, width: 70, drawSize: 130,
      color: '#5f8a3a', burrow: true, surfaceCol: 2.5,
      desc: 'Serpiente-dragón que avanza bajo tierra (inmune a proyectiles) hasta toparse con un defensor.',
    },
    // --- Espíritus -------------------------------------------------------
    nisse: {
      name: 'Nisse', hp: 70, speed: 26, dps: 8, width: 40, drawSize: 100,
      color: '#c4342a', jumps: 1,
      desc: 'Duendecillo travieso: salta por encima del primer defensor que encuentra.',
    },
    huldra: {
      name: 'Huldra', hp: 160, speed: 16, dps: 10, width: 50, drawSize: 120,
      color: '#5f8a4a', holdCol: 5.5, charmInterval: 9, charmDuration: 5, charmRange: 480,
      desc: 'Se queda a media distancia y hechiza a tus defensores, que se duermen 5 s.',
    },
    fossegrim: {
      name: 'Fossegrim', hp: 150, speed: 15, dps: 10, width: 50, drawSize: 115,
      color: '#4aa0c8', auraRange: 170, auraSpeed: 1.4,
      desc: 'Toca el violín: los enemigos cercanos van y muerden un 40 % más rápido.',
    },
    mara: {
      name: 'Mara', hp: 90, speed: 22, dps: 0, width: 46, drawSize: 115,
      color: '#3a3f6a', flying: true,
      desc: 'Espíritu de las pesadillas: vuela por encima de los defensores.',
    },
    nokk: {
      name: 'Nøkk', hp: 180, speed: 17, dps: 15, width: 54, drawSize: 115,
      color: '#3fa3a8', water: true,
      desc: 'Espíritu del agua. Solo aparece en los carriles de agua.',
    },
    // --- Jefe ------------------------------------------------------------
    gigante: {
      name: 'Gigante de hielo', hp: 5000, speed: 5, dps: 50, width: 120, drawSize: 270,
      color: '#9fd3f0', boss: true, biteInterval: 1,
      freezeInterval: 15, summonInterval: 20, summonCount: 3, summonType: 'skogstroll',
      enrageAt: 0.5, enrageMult: 1.6,
      desc: 'Jotun de Jotunheim. Congela carriles, llama a los trolls y entra en furia al 50 %.',
    },
  },


  projectiles: {
    arrow: { speed: 620, sfx: 'arrow' },
    axe: { speed: 520, sfx: 'axe' },
    frost: { speed: 560, sfx: 'frost' },
    firearrow: { speed: 680, sfx: 'arrow' },
  },

  // ------------------------------------------------------------------
  //  ZONAS DE LA CAMPAÑA (aspecto + modificadores)
  // ------------------------------------------------------------------
  zones: {
    aldea: {
      name: 'Aldea', coldMult: 1, skyMult: 1, waterLanes: [],
      sky: ['#081226', '#1d3560', '#3d5f8f'],
      mountains: ['#4a5f82', '#2c3d5c'],
      ground: ['#e3edf7', '#d3e2f0'], groundEdge: '#c2d3e4', outside: '#cfdeec',
      fog: 0, darkness: 0,
    },
    bosque: {
      name: 'Bosque oscuro', coldMult: 1, skyMult: 1, waterLanes: [],
      sky: ['#04070f', '#101a2c', '#1f2c40'],
      mountains: ['#1e2a3a', '#121b27'],
      ground: ['#a9b8c6', '#9cacbb'], groundEdge: '#8797a8', outside: '#94a4b4',
      fog: 0.5, darkness: 0.18, trees: true,
    },
    fiordo: {
      name: 'Fiordo', coldMult: 1, skyMult: 1, waterLanes: [1, 3],
      sky: ['#071430', '#173a66', '#3c6c9c'],
      mountains: ['#3d566f', '#253a52'],
      ground: ['#dde8f2', '#cddcea'], groundEdge: '#b9cbdc', outside: '#c7d7e6',
      water: ['#1f5a86', '#2a6f9e'], fog: 0.15, darkness: 0,
    },
    glaciar: {
      name: 'Glaciar', coldMult: 2, skyMult: 1.6, waterLanes: [],
      sky: ['#0a1a33', '#2a4f7a', '#77a6c9'],
      mountains: ['#8fb5d2', '#5f86a8'],
      ground: ['#d6f0fb', '#c3e5f5'], groundEdge: '#a7d2e8', outside: '#bfe1f2',
      fog: 0.1, darkness: 0, ice: true,
    },
    jotunheim: {
      name: 'Jotunheim', coldMult: 1.5, skyMult: 1.3, waterLanes: [],
      sky: ['#05030f', '#1c1238', '#3b2a5e'],
      mountains: ['#2d2a4a', '#18152e'],
      ground: ['#b8c3d9', '#a8b4cc'], groundEdge: '#8e9ab5', outside: '#9fa9c2',
      fog: 0.2, darkness: 0.12, ice: true,
    },
  },

  // ------------------------------------------------------------------
  //  AUDIO: nombre interno -> archivo (sin extensión) en /assets/sfx o /assets/music
  // ------------------------------------------------------------------
  audio: {
    extensions: ['ogg', 'mp3'],
    sfx: {
      arrow: 'flecha', axe: 'hacha', frost: 'escarcha', explosion: 'explosion',
      horn: 'cuerno', enemyDeath: 'muerte_enemigo', ember: 'brasa',
      place: 'colocar', shieldBreak: 'escudo_roto', raven: 'cuervo',
      charge: 'embestida', freeze: 'congelar', click: 'clic', upgrade: 'mejora', charm: 'hechizo', jump: 'salto', burrow: 'excavar', fiddle: 'violin',
      victory: 'victoria', defeat: 'derrota', bossRoar: 'rugido_gigante',
    },
    music: { menu: 'menu', batalla: 'batalla', jefe: 'jefe' },
  },
};
