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
  //  kind: producer | shooter | wall | bomb | charger | aura | platform | trap | lobber
  //
  //  variants: mejoras a elegir en la partida (cursor sobre el defensor).
  //  Lo que ponga la variante sobrescribe a la base. Efectos disponibles
  //  para cualquier unidad o variante:
  //    heal (PV/s a vecinos) · zap {every, damage} · emberEvery/emberValue
  //    scorch {dps, radius} · lull {every, stun} · rateAura (velocidad a vecinos)
  //    thorns · biteSlow · pierce · splash · burn {dps, time} · curse {mult, time}
  //    stunChance/stunTime · knockback · lanes3 · antiAir · homing
  // ------------------------------------------------------------------
  defenders: {
    hoguera: {
      name: 'Hoguera', kind: 'producer', cost: 50, cooldown: 5, hp: 300,
      color: '#e8742a', produceInterval: 16, firstProduce: 7, produceValue: 25,
      coldImmune: true,
      desc: 'Genera una brasa cada 16 s y aleja la escarcha de los defensores cercanos.',
      variants: {
        runica: {
          name: 'Hoguera rúnica', cost: 75, hp: 400, produceCount: 2, heatRange: 3,
          desc: 'Da 2 brasas cada vez y calienta hasta 3 casillas.',
        },
        infernal: {
          name: 'Fuego de Muspel', cost: 100, hp: 500, scorch: { dps: 18, radius: 170 },
          desc: 'Quema a los enemigos cercanos (18/s), también en los carriles de al lado.',
        },
        aurora: {
          name: 'Fuego de aurora', cost: 100, hp: 400, heal: 8, heatRange: 3,
          desc: 'Cura 8 de vida por segundo a las casillas vecinas.',
        },
      },
    },
    arquero: {
      name: 'Arquero', kind: 'shooter', cost: 100, cooldown: 7, hp: 300,
      color: '#7a4b2a', attackInterval: 1.5, damage: 20, projectile: 'arrow',
      desc: 'Dispara una flecha cada 1,5 s a los enemigos de su carril.',
      variants: {
        fuego: {
          name: 'Arquero de fuego', cost: 150, hp: 400, damage: 25, projectile: 'firearrow', pierce: 2,
          burn: { dps: 6, time: 3 },
          desc: 'Sus flechas atraviesan a 2 enemigos y los dejan ardiendo 3 s.',
        },
        cazador: {
          name: 'Cazador de Skadi', cost: 150, hp: 400, damage: 65, attackInterval: 2.4, projectile: 'icearrow',
          stunChance: 0.2, stunTime: 1,
          desc: 'Un disparo lento de 65 de daño que a veces deja congelado al enemigo.',
        },
        triple: {
          name: 'Arquero de tres vientos', cost: 175, hp: 400, damage: 20, lanes3: true,
          desc: 'Dispara a la vez en su carril y en los dos de al lado.',
        },
      },
    },
    muro: {
      name: 'Muro de escudos', kind: 'wall', cost: 50, cooldown: 20, hp: 400,
      color: '#8a8f99',
      desc: 'Resistente muralla de escudos. No ataca, pero frena el avance.',
      variants: {
        hierro: {
          name: 'Muro de hierro', cost: 75, hp: 1200,
          desc: 'El triple de vida: 1200.',
        },
        espinas: {
          name: 'Muro de espinas', cost: 100, hp: 650, thorns: 14,
          desc: 'Devuelve 14 de daño con cada mordisco que recibe.',
        },
        hielo: {
          name: 'Muro de hielo', cost: 100, hp: 750, biteSlow: 3, coldImmune: true,
          desc: 'Ralentiza a quien lo muerde y no le afecta el frío.',
        },
      },
    },
    lanzador: {
      name: 'Lanzador de hachas', kind: 'shooter', cost: 175, cooldown: 7, hp: 300,
      color: '#a0522d', attackInterval: 1.5, damage: 20, projectile: 'axe',
      burst: 2, burstDelay: 0.22,
      desc: 'Lanza dos hachas seguidas cada 1,5 s.',
      variants: {
        berserker: {
          name: 'Berserker', cost: 225, hp: 450, burst: 4, attackInterval: 1.5, burstDelay: 0.16,
          desc: 'Se vuelve loco: lanza 4 hachas en cada ráfaga.',
        },
        jarl: {
          name: 'Jarl', cost: 225, hp: 500, damage: 34, knockback: 14,
          desc: 'Hachas pesadas de 34 de daño que empujan hacia atrás.',
        },
        rompecraneos: {
          name: 'Rompecráneos', cost: 200, hp: 400, damage: 23, stunChance: 0.22, stunTime: 1.2,
          desc: 'Cada hacha tiene un 22 % de aturdir 1,2 s.',
        },
      },
    },
    volva: {
      name: 'Völva', kind: 'shooter', cost: 175, cooldown: 7, hp: 300,
      color: '#6c5aa8', attackInterval: 1.5, damage: 20, projectile: 'frost',
      slow: 0.5, slowDuration: 3,
      desc: 'Chamana que dispara escarcha: daña y ralentiza un 50 % durante 3 s.',
      variants: {
        ventisca: {
          name: 'Völva de la ventisca', cost: 200, hp: 400, damage: 25, slowDuration: 4, splash: 120,
          desc: 'La escarcha salpica: ralentiza 4 s a todos los que estén cerca.',
        },
        runas: {
          name: 'Völva de las maldiciones', cost: 200, hp: 400, damage: 22, projectile: 'curse',
          curse: { mult: 1.4, time: 5 },
          desc: 'Maldice al enemigo: recibe un 40 % más de daño durante 5 s.',
        },
        tormenta: {
          name: 'Völva de la tormenta', cost: 225, hp: 400, damage: 26, projectile: 'spark', slow: 0, chain: 3,
          desc: 'Un rayo que salta hasta a 3 enemigos cercanos.',
        },
      },
    },
    barril: {
      name: 'Barril de hidromiel', kind: 'bomb', cost: 150, cooldown: 35, hp: 2000,
      color: '#8a5a2b', fuse: 1, damage: 300, radius: 1, coldImmune: true,
      desc: 'Explota al segundo de colocarlo: 300 de daño en un área de 3x3.',
    },
    reno: {
      name: 'Reno de guerra', kind: 'charger', cost: 125, cooldown: 20, hp: 300,
      color: '#8b6b4a', triggerRange: 1, chargeSpeed: 480, damage: 150,
      desc: 'Cuando un enemigo se acerca, embiste todo el carril (150 de daño a cada uno).',
      variants: {
        odin: {
          name: 'Reno de Odín', cost: 125, hp: 400, damage: 250, knockback: 70, stun: 1.5,
          desc: '250 de daño, y además empuja y aturde 1,5 s.',
        },
        sleipnir: {
          name: 'Sleipnir', cost: 125, hp: 400, damage: 160, returns: true, chargeSpeed: 620,
          desc: 'Embiste, da la vuelta y arrasa el carril otra vez al regresar.',
        },
        brasas: {
          name: 'Reno de brasas', cost: 125, hp: 400, damage: 150, trail: { dps: 30, time: 5 },
          desc: 'Deja un rastro de fuego que quema el carril 5 s.',
        },
      },
    },
    piedra: {
      name: 'Piedra rúnica', kind: 'aura', cost: 125, cooldown: 15, hp: 300,
      color: '#6f7782', damageBonus: 0.25,
      desc: 'Los defensores de las 8 casillas vecinas hacen un 25 % más de daño.',
      variants: {
        odin: {
          name: 'Piedra de Odín', cost: 175, hp: 450, damageBonus: 0.5,
          desc: 'Dobla su poder: los vecinos hacen un 50 % más de daño.',
        },
        thor: {
          name: 'Piedra de Thor', cost: 175, hp: 450, zap: { every: 4, damage: 60 },
          desc: 'Además lanza un rayo de 60 de daño cada 4 s al enemigo más cercano.',
        },
        freyja: {
          name: 'Piedra de Freyja', cost: 175, hp: 450, emberEvery: 11, emberValue: 25, heal: 4,
          desc: 'Además da una brasa cada 11 s y cura 4/s a los vecinos.',
        },
      },
    },
    drakkar: {
      name: 'Drakkar', kind: 'platform', cost: 25, cooldown: 5, hp: 300,
      color: '#7a5230', waterOnly: true, coldImmune: true,
      desc: 'Plataforma flotante. En el agua, los defensores deben ir sobre un drakkar.',
      variants: {
        guerra: {
          name: 'Drakkar de guerra', cost: 50, hp: 700, rateBonus: 1.25,
          desc: 'El defensor que lleva encima ataca un 25 % más rápido.',
        },
        dragon: {
          name: 'Drakkar dragón', cost: 75, hp: 600, scorch: { dps: 16, radius: 150 },
          desc: 'La cabeza de dragón escupe fuego a los enemigos cercanos (16/s).',
        },
      },
    },
    valkiria: {
      name: 'Valkiria', kind: 'shooter', cost: 150, cooldown: 9, hp: 300,
      color: '#e8d9a0', attackInterval: 1.7, damage: 24, projectile: 'spear', antiAir: 3, hunter: true,
      desc: 'Lanza de luz. Persigue a los voladores de cualquier carril y les hace el triple de daño.',
      variants: {
        dorada: {
          name: 'Valkiria del alba', cost: 200, hp: 400, damage: 34, pierce: 3,
          desc: 'Su lanza hace 34 de daño y atraviesa a 3 enemigos.',
        },
        guardiana: {
          name: 'Valkiria guardiana', cost: 175, hp: 600, damage: 26, heal: 10,
          desc: 'Cura 10 de vida por segundo a las casillas vecinas.',
        },
      },
    },
    skald: {
      name: 'Skald', kind: 'aura', cost: 125, cooldown: 15, hp: 300,
      color: '#c4648a', rateAura: 1.25,
      desc: 'Su canto hace que los defensores vecinos ataquen un 25 % más rápido.',
      variants: {
        guerra: {
          name: 'Skald de guerra', cost: 175, hp: 400, rateAura: 1.5,
          desc: 'Tambores de batalla: los vecinos atacan un 50 % más rápido.',
        },
        nana: {
          name: 'Skald de las nanas', cost: 175, hp: 400, lull: { every: 7, stun: 2.5 },
          desc: 'Cada 7 s duerme 2,5 s al enemigo más cercano.',
        },
      },
    },
    trampa: {
      name: 'Trampa para osos', kind: 'trap', cost: 50, cooldown: 16, hp: 300, coldImmune: true,
      color: '#7b8794', damage: 180, stun: 2.5, uses: 1, armTime: 2,
      desc: 'Los enemigos no la ven. Al pisarla reciben 180 de daño y quedan atrapados.',
      variants: {
        reforzada: {
          name: 'Trampa doble', cost: 50, uses: 3, damage: 180,
          desc: 'Se vuelve a cerrar: aguanta 3 usos.',
        },
        helada: {
          name: 'Trampa de escarcha', cost: 50, uses: 1, damage: 180, freezeArea: 160, stun: 4,
          desc: 'Congela 4 s a todos los enemigos de alrededor.',
        },
      },
    },
    catapulta: {
      name: 'Catapulta', kind: 'lobber', cost: 250, cooldown: 12, hp: 300,
      color: '#8a5a34', attackInterval: 3.2, damage: 60, radius: 75,
      desc: 'Lanza rocas por encima de todo: 60 de daño en área, también bajo tierra.',
      variants: {
        titan: {
          name: 'Catapulta titán', cost: 250, hp: 450, damage: 115, radius: 95, stunChance: 1, stunTime: 0.5,
          desc: 'Rocas enormes: 115 de daño y aturden medio segundo.',
        },
        fuego: {
          name: 'Catapulta de brea', cost: 225, hp: 450, damage: 60, pool: { dps: 28, time: 4 },
          desc: 'Deja el suelo ardiendo 4 s donde cae la roca.',
        },
      },
    },
  },

  // ------------------------------------------------------------------
  //  PODERES DE LOS DIOSES (abajo en el centro; se desbloquean al avanzar)
  // ------------------------------------------------------------------
  gods: {
    thor: {
      name: 'Rayo de Thor', cooldown: 60, unlockAfter: '1-3', target: 'lane', damage: 260, color: '#ffe36b',
      desc: 'Elige un carril: 260 de daño a todos sus enemigos.',
    },
    loki: {
      name: 'Fuego de Loki', cooldown: 75, unlockAfter: '2-3', target: 'cell', dps: 45, time: 6, color: '#6bff8a',
      desc: 'Elige una casilla: arde un área de 3x3 durante 6 s.',
    },
    freyja: {
      name: 'Bendición de Freyja', cooldown: 80, unlockAfter: '3-3', target: 'all', heal: 0.6, color: '#ff9ad2',
      desc: 'Cura el 60 % de la vida a todos, los despierta y los descongela.',
    },
  },

  // ------------------------------------------------------------------
  //  EVENTOS DURANTE LA PARTIDA
  // ------------------------------------------------------------------
  events: {
    ventisca: { name: '¡Ventisca!', dur: 18, cold: 2, enemySpeed: 0.75,
      text: 'El frío sube el doble, pero los enemigos avanzan más despacio.' },
    aurora: { name: 'Noche de aurora', dur: 18, ember: 2,
      text: '¡Todas las brasas valen el doble!' },
    avalancha: { name: '¡Avalancha!', dur: 6, warn: 3.5, enemyDamage: 160, defenderDamage: 90,
      text: 'Va a caer nieve sobre un carril: daña a los enemigos y a tus defensores.' },
  },

  // ------------------------------------------------------------------
  //  FORJA DE RUNAS: mejoras permanentes que se compran con estrellas
  //  cost[i] = estrellas del nivel i+1;  per = efecto por nivel
  // ------------------------------------------------------------------
  talents: {
    brasas: { name: 'Leña seca', cost: [1, 2, 3], per: 25, icon: 'hoguera', text: (n) => `Empiezas con +${n * 25} brasas` },
    filo: { name: 'Filo rúnico', cost: [1, 2, 3], per: 0.06, icon: 'lanzador', text: (n) => `+${n * 6} % de daño` },
    roble: { name: 'Roble viejo', cost: [1, 2, 3], per: 0.15, icon: 'muro', text: (n) => `+${n * 15} % de vida de los defensores` },
    manos: { name: 'Manos rápidas', cost: [1, 2, 3], per: 0.08, icon: 'arquero', text: (n) => `Las cartas recargan un ${n * 8} % antes` },
    pieles: { name: 'Pieles de oso', cost: [1, 2], per: 0.2, icon: 'reno', text: (n) => `La escarcha sube un ${n * 20} % más despacio` },
    favor: { name: 'Favor de los dioses', cost: [2, 3], per: 0.15, icon: 'piedra', text: (n) => `Los poderes recargan un ${n * 15} % antes` },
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
    // --- Jefes de zona ----------------------------------------------------
    reyTroll: {
      name: 'Rey Troll', hp: 1800, speed: 7, dps: 50, width: 96, drawSize: 240,
      color: '#6f8f4a', boss: true, biteInterval: 1, bossColor: ['#7aa84e', '#d8f0a0'],
      summonInterval: 16, summonCount: 2, summonType: 'skogstroll',
      stompInterval: 12, stompRange: 330, stompStun: 2.5,
      enrageAt: 0.5, enrageMult: 1.4,
      intro: 'El Rey Troll reclama el bosque', fall: '¡El Rey Troll se ha vuelto de piedra!',
      desc: 'Pisotea el suelo y deja aturdidos a los defensores cercanos. Llama a su corte de trolls.',
    },
    kraken: {
      name: 'Kraken', hp: 2200, speed: 6, dps: 45, width: 110, drawSize: 240,
      color: '#7a3f6a', boss: true, water: true, biteInterval: 1, bossColor: ['#a04a8a', '#ffc0e8'],
      tentacleInterval: 8, tentacleDamage: 170,
      summonInterval: 17, summonCount: 2, summonType: 'nokk',
      enrageAt: 0.5, enrageMult: 1.4,
      intro: 'El Kraken sube del abismo', fall: '¡El Kraken vuelve a las profundidades!',
      desc: 'Sus tentáculos golpean a un defensor al azar, esté donde esté.',
    },
    dragon: {
      name: 'Dragón de hielo', hp: 2800, speed: 9, dps: 45, width: 110, drawSize: 250,
      color: '#7ac0e8', boss: true, holdCol: 6.3, biteInterval: 1, bossColor: ['#5ab8ff', '#e8fbff'],
      breathInterval: 10, breathDamage: 70,
      summonInterval: 19, summonCount: 2, summonType: 'mara',
      enrageAt: 0.5, enrageMult: 1.4,
      intro: 'El dragón de hielo despierta en el glaciar', fall: '¡El dragón de hielo se ha roto en mil pedazos!',
      desc: 'Se queda a distancia y su aliento congela y daña un carril entero.',
    },
    gigante: {
      name: 'Gigante de hielo', hp: 5000, speed: 5, dps: 50, width: 120, drawSize: 270,
      color: '#9fd3f0', boss: true, biteInterval: 1, bossColor: ['#5ab8ff', '#d9f3ff'],
      freezeInterval: 15, summonInterval: 20, summonCount: 3, summonType: 'skogstroll',
      enrageAt: 0.5, enrageMult: 1.6,
      intro: 'El Gigante de hielo despierta', fall: '¡El Gigante de hielo ha caído!',
      desc: 'Jotun de Jotunheim. Congela carriles, llama a los trolls y entra en furia al 50 %.',
    },
  },


  projectiles: {
    arrow: { speed: 620, sfx: 'arrow' },
    axe: { speed: 520, sfx: 'axe' },
    frost: { speed: 560, sfx: 'frost' },
    firearrow: { speed: 680, sfx: 'arrow' },
    icearrow: { speed: 820, sfx: 'arrow' },
    curse: { speed: 520, sfx: 'frost' },
    spark: { speed: 760, sfx: 'zap' },
    spear: { speed: 640, sfx: 'spear' },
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
    // Archivos propios que hayas puesto en assets/sfx o assets/music, p. ej. ['flecha.mp3', 'menu.ogg'].
    // Los que no estén aquí usan el sonido generado por código (synth.js).
    files: [],
    sfx: {
      arrow: 'flecha', axe: 'hacha', frost: 'escarcha', explosion: 'explosion',
      horn: 'cuerno', enemyDeath: 'muerte_enemigo', ember: 'brasa',
      place: 'colocar', shieldBreak: 'escudo_roto', raven: 'cuervo',
      charge: 'embestida', freeze: 'congelar', click: 'clic', zap: 'rayo', spear: 'lanza', lob: 'catapulta', trap: 'trampa', thunder: 'trueno', heal: 'bendicion', rumble: 'avalancha', tentacle: 'tentaculo', upgrade: 'mejora', charm: 'hechizo', jump: 'salto', burrow: 'excavar',
      victory: 'victoria', defeat: 'derrota', bossRoar: 'rugido_gigante',
    },
    music: { menu: 'menu', batalla: 'batalla', jefe: 'jefe' },
  },
};
