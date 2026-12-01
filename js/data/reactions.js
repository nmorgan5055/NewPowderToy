// Reactions. Every equation is checked for element and charge balance when the
// game loads (it refuses to start otherwise), and its ΔH° and ΔS° are computed
// from the species data (Hess's law), never typed in. A reaction only runs
// while ΔG = ΔH° − TΔS° + RT·ln Q < 0 at the local temperature and activities.
//
// Notation: phases (s) (l) (g) (aq); ions written like SO4-2(aq), Fe+3(aq).
// O2(g) as a reactant can come from the surrounding air; (aq) species and
// H2O(l) come from a neighbouring water particle.
//
// Kinetics (how fast, once allowed):
//   flux    reaction across the 1 cm² face between two particles:
//           { onset °C, Ea kJ/mol, rate mol/(cm²·s) at onset (default 1e-6), rmax }
//   uni     a particle decomposing on its own: { onset, Ea, tau s at onset (default 60) }
//   homo    between ions inside one water particle: { fast: true } or { k: 1/s }
//   cat     a catalyst that must touch the reactant but is not consumed
// "onset" is the temperature at which the reaction reaches the stated rate —
// it is how the measured ignition/decomposition temperatures enter.

// Combustion in air: fuel + O₂ → products. ignite = autoignition temperature,
// burn = seconds for 1 cm³ to burn from one face once alight (from measured
// burning rates), Ea = activation energy.
export const COMBUSTION = [
  ['2 H2(g) + O2(g) -> 2 H2O(g)', { ignite: 500, burn: 0.005, Ea: 150 }],
  ['CH4(g) + 2 O2(g) -> CO2(g) + 2 H2O(g)', { ignite: 537, burn: 0.02, Ea: 160 }],
  ['C3H8(g) + 5 O2(g) -> 3 CO2(g) + 4 H2O(g)', { ignite: 470, burn: 0.02, Ea: 160 }],
  ['2 C8H18(g) + 25 O2(g) -> 16 CO2(g) + 18 H2O(g)', { ignite: 206, burn: 0.02, Ea: 140 }],
  ['2 C8H18(l) + 25 O2(g) -> 16 CO2(g) + 18 H2O(g)', { ignite: 206, burn: 150, Ea: 140 }],
  ['C2H6O(g) + 3 O2(g) -> 2 CO2(g) + 3 H2O(g)', { ignite: 365, burn: 0.02, Ea: 140 }],
  ['C2H6O(l) + 3 O2(g) -> 2 CO2(g) + 3 H2O(g)', { ignite: 365, burn: 200, Ea: 140 }],
  ['2 CO(g) + O2(g) -> 2 CO2(g)', { ignite: 609, burn: 0.03, Ea: 170 }],
  ['2 H2S(g) + 3 O2(g) -> 2 SO2(g) + 2 H2O(g)', { ignite: 232, burn: 0.03, Ea: 140 }],
  ['4 NH3(g) + 3 O2(g) -> 2 N2(g) + 6 H2O(g)', { ignite: 651, burn: 0.05, Ea: 180 }],
  ['C6H10O5(s) + 6 O2(g) -> 6 CO2(g) + 5 H2O(g)', { ignite: 300, burn: 600, Ea: 120 }],
  ['C12H22O11(s) + 12 O2(g) -> 12 CO2(g) + 11 H2O(g)', { ignite: 400, burn: 400, Ea: 130 }],
  ['C(s) + O2(g) -> CO2(g)', { ignite: 350, burn: 600, Ea: 120 }],
  ['S(s) + O2(g) -> SO2(g)', { ignite: 232, burn: 240, Ea: 100 }],
  ['S(l) + O2(g) -> SO2(g)', { ignite: 232, burn: 240, Ea: 100 }],
  ['4 P(s) + 5 O2(g) -> P4O10(s)', { ignite: 34, burn: 40, Ea: 60 }],
  ['4 P(l) + 5 O2(g) -> P4O10(s)', { ignite: 34, burn: 40, Ea: 60 }],
];

// Metals (and metalloids) burning or tarnishing in air → their oxide. Metals with
// a measured ignition temperature use it; the rest only oxidise slowly when hot.
// Ea is lower for the alkali metals, which tarnish within minutes at room temperature.
export const METAL_OXIDES = {
  Li: ['Li2O', { ignite: 180, burn: 90, Ea: 60 }], Na: ['Na2O', { ignite: 125, burn: 90, Ea: 60 }],
  K: ['K2O', { ignite: 70, burn: 45, Ea: 60 }], Mg: ['MgO', { ignite: 600, burn: 30, Ea: 150 }],
  Ca: ['CaO', { ignite: 790, burn: 60, Ea: 100 }], Sr: ['SrO', { ignite: 700, burn: 60, Ea: 100 }],
  Ba: ['BaO', { ignite: 550, burn: 60, Ea: 100 }], Be: ['BeO', { ignite: 1300, burn: 120, Ea: 200 }],
  Al: ['Al2O3', { ignite: 1500, burn: 60, Ea: 200 }], Ti: ['TiO2', { ignite: 1200, burn: 60, Ea: 200 }],
  Zn: ['ZnO', { ignite: 900, burn: 60, Ea: 180 }], Fe: ['Fe2O3', { ignite: 1300, burn: 120, Ea: 200 }],
  Cu: ['CuO', { ignite: 1000, burn: 1e5, Ea: 150 }], Ni: ['NiO', { ignite: 1000, burn: 1e5, Ea: 180 }],
  Sn: ['SnO2', { ignite: 1000, burn: 1e5, Ea: 180 }], Pb: ['PbO', { ignite: 800, burn: 1e5, Ea: 150 }],
  Cr: ['Cr2O3', { ignite: 1300, burn: 1e5, Ea: 200 }], Mn: ['MnO2', { ignite: 800, burn: 1e5, Ea: 180 }],
  Hg: ['HgO', { ignite: 350, burn: 1e5, Ea: 120 }], Ag: ['Ag2O', { ignite: 200, burn: 1e6, Ea: 120 }],
  U: ['UO2', { ignite: 600, burn: 120, Ea: 150 }], Si: ['SiO2', { ignite: 1400, burn: 1e4, Ea: 250 }],
  B: ['B2O3', { ignite: 700, burn: 60, Ea: 150 }],
};

// Explicit reactions.
export const REACTIONS = [
  // ----- acids, bases and carbonates in solution -----
  ['H+(aq) + OH-(aq) -> H2O(l)', { homo: { fast: true } }],
  ['CO3-2(aq) + H+(aq) -> HCO3-(aq)', { homo: { fast: true } }],
  ['HCO3-(aq) + H+(aq) -> CO2(g) + H2O(l)', { homo: { fast: true } }],
  ['HCO3-(aq) + OH-(aq) -> CO3-2(aq) + H2O(l)', { homo: { fast: true } }],
  ['CO2(aq) + 2 OH-(aq) -> CO3-2(aq) + H2O(l)', { homo: { fast: true } }],
  ['NH4+(aq) + OH-(aq) -> NH3(aq) + H2O(l)', { homo: { fast: true } }],
  ['NH3(aq) + H+(aq) -> NH4+(aq)', { homo: { fast: true } }],
  ['S-2(aq) + 2 H+(aq) -> H2S(g)', { homo: { fast: true } }],
  ['HF(aq) + OH-(aq) -> F-(aq) + H2O(l)', { homo: { fast: true } }],
  ['H3PO4(aq) + 3 OH-(aq) -> PO4-3(aq) + 3 H2O(l)', { homo: { fast: true } }],

  // ----- oxidising acids -----
  ['Cu(s) + 4 H+(aq) + 2 NO3-(aq) -> Cu+2(aq) + 2 NO2(g) + 2 H2O(l)', { flux: { onset: 22, rate: 1e-4, Ea: 40 } }],
  ['Ag(s) + 2 H+(aq) + NO3-(aq) -> Ag+(aq) + NO2(g) + H2O(l)', { flux: { onset: 22, rate: 5e-5, Ea: 40 } }],
  ['Hg(l) + 4 H+(aq) + 2 NO3-(aq) -> Hg+2(aq) + 2 NO2(g) + 2 H2O(l)', { flux: { onset: 22, rate: 5e-5, Ea: 40 } }],
  ['Cu(s) + 2 H2SO4(l) -> CuSO4(s) + SO2(g) + 2 H2O(l)', { flux: { onset: 150, rate: 1e-5, Ea: 60 } }],

  // ----- gases and water -----
  ['2 F2(g) + 2 H2O(l) -> 4 HF(aq) + O2(g)', { flux: { onset: -50, rate: 1e-3, Ea: 20 } }],
  ['Cl2(g) + H2O(l) -> H+(aq) + Cl-(aq) + HClO(aq)', { flux: { onset: 22, rate: 1e-6, Ea: 30 } }],
  ['3 NO2(g) + H2O(l) -> 2 H+(aq) + 2 NO3-(aq) + NO(g)', { flux: { onset: 22, rate: 1e-5, Ea: 30 } }],
  ['2 SO2(g) + O2(g) + 2 H2O(l) -> 4 H+(aq) + 2 SO4-2(aq)', { flux: { onset: 22, rate: 1e-9, Ea: 40 } }],
  ['P4O10(s) + 6 H2O(l) -> 4 H3PO4(aq)', { flux: { onset: 22, rate: 1e-3, Ea: 20 } }],
  ['CuSO4(s) + 5 H2O(l) -> CuSO4·5H2O(s)', { flux: { onset: 22, rate: 1e-4, Ea: 30 } }],

  // ----- gas + gas -----
  ['H2(g) + F2(g) -> 2 HF(g)', { flux: { onset: -200, rate: 1e-3, Ea: 10 } }],
  ['H2(g) + Cl2(g) -> 2 HCl(g)', { flux: { onset: 250, rate: 1e-3, Ea: 120 } }],
  ['H2(g) + Br2(l) -> 2 HBr(g)', { flux: { onset: 300, rate: 1e-4, Ea: 120 } }],
  ['H2(g) + Br2(g) -> 2 HBr(g)', { flux: { onset: 300, rate: 1e-3, Ea: 120 } }],
  ['NH3(g) + HCl(g) -> NH4Cl(s)', { flux: { onset: -50, rate: 1e-3, Ea: 10 } }],

  // ----- fluorine attacks glass -----
  ['SiO2(s) + 2 F2(g) -> SiF4(g) + O2(g)', { flux: { onset: 22, rate: 1e-4, Ea: 30 } }],
  ['SiO2glass(s) + 2 F2(g) -> SiF4(g) + O2(g)', { flux: { onset: 22, rate: 1e-4, Ea: 30 } }],
  ['SiO2(s) + 4 HF(aq) -> SiF4(g) + 2 H2O(l)', { flux: { onset: 22, rate: 1.5e-5, Ea: 30 } }],
  ['SiO2glass(s) + 4 HF(aq) -> SiF4(g) + 2 H2O(l)', { flux: { onset: 22, rate: 1.5e-5, Ea: 30 } }],

  // ----- energetic mixtures -----
  ['4 KNO3(s) + 5 C(s) -> 2 K2CO3(s) + 2 N2(g) + 3 CO2(g)', { flux: { onset: 300, rate: 1e-3, Ea: 120, rmax: 2e-2 } }],
  ['4 KNO3(l) + 5 C(s) -> 2 K2CO3(s) + 2 N2(g) + 3 CO2(g)', { flux: { onset: 300, rate: 1e-3, Ea: 120, rmax: 2e-2 } }],
  ['2 KNO3(s) + S(s) -> K2SO4(s) + 2 NO(g)', { flux: { onset: 280, rate: 1e-3, Ea: 120, rmax: 2e-2 } }],
  ['2 KNO3(s) + S(l) -> K2SO4(s) + 2 NO(g)', { flux: { onset: 280, rate: 1e-3, Ea: 120, rmax: 2e-2 } }],
  ['8 KClO3(s) + C12H22O11(s) -> 8 KCl(s) + 12 CO2(g) + 11 H2O(g)', { flux: { onset: 200, rate: 1e-4, Ea: 120, rmax: 2e-3 } }],
  ['2 Mg(s) + CO2(g) -> 2 MgO(s) + C(s)', { flux: { onset: 700, rate: 1e-5, Ea: 150 } }],

  // ----- metals and sulfur -----
  ['Fe(s) + S(s) -> FeS(s)', { flux: { onset: 300, rate: 1e-4, Ea: 120, rmax: 1e-3 } }],
  ['Fe(s) + S(l) -> FeS(s)', { flux: { onset: 300, rate: 1e-4, Ea: 120, rmax: 1e-3 } }],
  ['Zn(s) + S(s) -> ZnS(s)', { flux: { onset: 420, rate: 1e-4, Ea: 150, rmax: 1e-2 } }],
  ['Zn(s) + S(l) -> ZnS(s)', { flux: { onset: 420, rate: 1e-4, Ea: 150, rmax: 1e-2 } }],
  ['2 Cu(s) + S(s) -> Cu2S(s)', { flux: { onset: 200, rate: 1e-5, Ea: 100 } }],
  ['2 Cu(s) + S(l) -> Cu2S(s)', { flux: { onset: 200, rate: 1e-5, Ea: 100 } }],
  ['Hg(l) + S(s) -> HgS(s)', { flux: { onset: 22, rate: 1e-7, Ea: 50 } }],
  ['2 Ag(s) + S(s) -> Ag2S(s)', { flux: { onset: 150, rate: 1e-7, Ea: 80 } }],
  ['Pb(s) + S(s) -> PbS(s)', { flux: { onset: 300, rate: 1e-5, Ea: 120 } }],
  ['2 Na(s) + S(s) -> Na2S(s)', { flux: { onset: 100, rate: 1e-4, Ea: 80 } }],
  ['2 K(s) + S(s) -> K2S(s)', { flux: { onset: 60, rate: 1e-4, Ea: 80 } }],

  // ----- iron and water / steam -----
  ['4 Fe(s) + 3 O2(g) -> 2 Fe2O3(s)', { wet: { rate: 1.1e-11, Ea: 40, chloride: 4 } }],
  ['3 Fe(s) + 4 H2O(g) -> Fe3O4(s) + 4 H2(g)', { flux: { onset: 600, rate: 1e-6, Ea: 150 } }],
  ['C(s) + H2O(g) -> CO(g) + H2(g)', { flux: { onset: 900, rate: 1e-5, Ea: 200 } }],
  ['CO2(g) + C(s) -> 2 CO(g)', { flux: { onset: 900, rate: 1e-6, Ea: 200 } }],

  // ----- catalysed -----
  ['2 H2O2(l) -> 2 H2O(l) + O2(g)', { uni: { onset: 22, tau: 3e7, Ea: 75 } }],
  ['2 H2O2(l) -> 2 H2O(l) + O2(g)', { cat: 'MnO2', flux: { onset: 22, rate: 1e-4, Ea: 40 } }],
  ['2 KClO3(s) -> 2 KCl(s) + 3 O2(g)', { cat: 'MnO2', flux: { onset: 250, rate: 1e-5, Ea: 100 } }],
  ['C12H22O11(s) -> 12 C(s) + 11 H2O(l)', { cat: 'H2SO4', flux: { onset: 22, rate: 1e-4, Ea: 40 } }],
  ['C6H10O5(s) -> 6 C(s) + 5 H2O(l)', { cat: 'H2SO4', flux: { onset: 22, rate: 2e-5, Ea: 40 } }],

  // ----- thermal decomposition -----
  ['CaCO3(s) -> CaO(s) + CO2(g)', { uni: { onset: 750, Ea: 180, tau: 600 } }],
  ['MgCO3(s) -> MgO(s) + CO2(g)', { uni: { onset: 350, Ea: 150, tau: 600 } }],
  ['CuCO3(s) -> CuO(s) + CO2(g)', { uni: { onset: 290, Ea: 120, tau: 120 } }],
  ['2 NaHCO3(s) -> Na2CO3(s) + H2O(g) + CO2(g)', { uni: { onset: 150, Ea: 100, tau: 120 } }],
  ['2 HgO(s) -> 2 Hg(l) + O2(g)', { uni: { onset: 450, Ea: 150, tau: 120 } }],
  ['2 Ag2O(s) -> 4 Ag(s) + O2(g)', { uni: { onset: 280, Ea: 120, tau: 120 } }],
  ['Cu(OH)2(s) -> CuO(s) + H2O(g)', { uni: { onset: 100, Ea: 90, tau: 60 } }],
  ['Ca(OH)2(s) -> CaO(s) + H2O(g)', { uni: { onset: 512, Ea: 150, tau: 120 } }],
  ['Mg(OH)2(s) -> MgO(s) + H2O(g)', { uni: { onset: 350, Ea: 130, tau: 120 } }],
  ['Zn(OH)2(s) -> ZnO(s) + H2O(g)', { uni: { onset: 125, Ea: 90, tau: 120 } }],
  ['2 Fe(OH)3(s) -> Fe2O3(s) + 3 H2O(g)', { uni: { onset: 200, Ea: 100, tau: 120 } }],
  ['CuSO4·5H2O(s) -> CuSO4(s) + 5 H2O(g)', { uni: { onset: 110, Ea: 90, tau: 120 } }],
  ['2 KNO3(s) -> 2 KNO2(s) + O2(g)', { uni: { onset: 550, Ea: 80, tau: 600 } }],
  ['2 KNO3(l) -> 2 KNO2(s) + O2(g)', { uni: { onset: 550, Ea: 80, tau: 600 } }],
  ['2 KClO3(s) -> 2 KCl(s) + 3 O2(g)', { uni: { onset: 400, Ea: 180, tau: 120 } }],
  ['2 KClO3(l) -> 2 KCl(s) + 3 O2(g)', { uni: { onset: 400, Ea: 180, tau: 120 } }],
  ['NH4Cl(s) -> NH3(g) + HCl(g)', { uni: { onset: 300, Ea: 120, tau: 60 } }],
  ['NH4NO3(s) -> N2O(g) + 2 H2O(g)', { uni: { onset: 220, Ea: 160, tau: 300 } }],
  ['NH4NO3(l) -> N2O(g) + 2 H2O(g)', { uni: { onset: 220, Ea: 160, tau: 300 } }],
  ['2 Pb(NO3)2(s) -> 2 PbO(s) + 4 NO2(g) + O2(g)', { uni: { onset: 470, Ea: 150, tau: 120 } }],
  ['2 AgNO3(s) -> 2 Ag(s) + 2 NO2(g) + O2(g)', { uni: { onset: 440, Ea: 150, tau: 120 } }],
  ['2 AgNO3(l) -> 2 Ag(s) + 2 NO2(g) + O2(g)', { uni: { onset: 440, Ea: 150, tau: 120 } }],
  ['C6H10O5(s) -> 6 C(s) + 5 H2O(g)', { uni: { onset: 350, Ea: 150, tau: 300 } }],
  ['C12H22O11(s) -> 12 C(s) + 11 H2O(g)', { uni: { onset: 190, Ea: 130, tau: 300 } }],
  ['2 H2O2(l) -> 2 H2O(g) + O2(g)', { uni: { onset: 150, Ea: 75, tau: 60 } }],

  // ----- fine powder mixtures: react within each particle once hot enough -----
  ['Thermite(s) -> Al2O3(s) + 2 Fe(l)', { uni: { onset: 950, Ea: 150, tau: 0.3 } }],
  ['Gunpowder(s) -> 2 K2CO3(s) + 3 K2SO4(s) + 6 CO2(g) + 5 N2(g)', { uni: { onset: 330, Ea: 150, tau: 0.2 } }],
  ['Flashpowder(s) -> 3 KCl(s) + 4 Al2O3(s)', { uni: { onset: 400, Ea: 150, tau: 0.01 }, explosive: true }],

  // ----- explosives: unimolecular decomposition (thermal runaway emerges) -----
  ['2 C7H5N3O6(s) -> 3 N2(g) + 5 H2O(g) + 7 CO(g) + 7 C(s)', { uni: { onset: 240, Ea: 145, tau: 10 }, explosive: true }],
  ['2 C7H5N3O6(l) -> 3 N2(g) + 5 H2O(g) + 7 CO(g) + 7 C(s)', { uni: { onset: 240, Ea: 145, tau: 10 }, explosive: true }],
  ['4 C3H5N3O9(l) -> 12 CO2(g) + 10 H2O(g) + 6 N2(g) + O2(g)', { uni: { onset: 200, Ea: 150, tau: 10 }, explosive: true }],
  ['4 C3H5N3O9(s) -> 12 CO2(g) + 10 H2O(g) + 6 N2(g) + O2(g)', { uni: { onset: 200, Ea: 150, tau: 10 }, explosive: true }],
  ['2 NH4NO3(s) -> 2 N2(g) + O2(g) + 4 H2O(g)', { uni: { onset: 300, Ea: 170, tau: 10 }, explosive: true }],
  ['2 NH4NO3(l) -> 2 N2(g) + O2(g) + 4 H2O(g)', { uni: { onset: 300, Ea: 170, tau: 10 }, explosive: true }],
];
