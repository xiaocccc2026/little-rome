# Caesar III data standards — Julius / Augustus extraction

> Numbers only, no original graphics/sound/text assets. Sources (accessed 2026-12-12):
> Julius `bvschaik/julius` @ `6b38d8b` (AGPL-3.0, vanilla logic; requires original assets to run, none used here),
> Augustus `Keriew/augustus` @ `765c1ad` (AGPL-3.0 fork; building/house model defaults in `src/building/properties.c`).
> Julius reads building/house numbers from the original `c3_model.txt` at runtime, so costs below are Augustus' embedded
> defaults for the same model (vanilla values unless an Augustus-only building). Treat as reference standards, not assets.

## 1. Time & movement core (Julius)

- 1 year = 12 months; 1 month = 16 days; 1 day = 50 ticks → 800 ticks/month, 9600 ticks/year.
- **1 tile = 15 progress steps** (`progress_on_tile` 0–15, `src/figure/movement.c`). A walker advancing
  `n` ticks per game tick moves at `n/15` tiles/tick.
- Speed multiplier `n=1` (most walkers): 1 tile / 15 ticks = 3.33 tiles/day = **53.3 tiles/month**.
- Real-time pacing (`src/game/speed.c`, ms per tick by speed setting 0–100% in 10% steps):
  702, 502, 352, 242, 162, 112, 82, 57, 37, 22, 16. At 100% (16 ms/tick) an n=1 walker crosses
  a tile in 240 ms; at 80% (37 ms) in 555 ms. Hyper speeds: 16/8/5/3/2 ms per tick.
- Directions: 8 (0=top … 7=top-left, clockwise); road roaming uses even directions (N/E/S/W in grid terms),
  destination walkers may cut corners diagonally. Sprite index = base + direction + 8 × frame.
- Cross-country coordinates are in 1/15-tile units, same speed scale.

### Walker speeds by type (multiplier n; tiles/month = 53.3×n)

| n | Types |
|---|---|
| 1 | immigrant, emigrant, homeless, cart pusher, warehouseman, labor seeker, tax collector, engineer, prefect, worker, market trader (seller), market buyer, delivery boy, priest, teacher, librarian, barber, bathhouse worker, doctor/surgeon, missionary, patrician, actor, gladiator, lion tamer, trade caravan + donkey, native trader, indigenous native, trade ship, fishing boat, docker, tower sentry, protester/criminal/rioter, legionary, standard bearer, sheep, most enemies (spear/sword/camel/elephant/axe/gladiator/Caesar legionary) |
| 2 | school child, charioteer, javelin soldier, wolf, zebra, fast-sword enemy (49), spear enemy (51) |
| 3 | mounted soldier (cavalry), chariot enemy, mounted-archer enemy, hippodrome horse (3–4, cross-country) |
| 4 | hippodrome horse (fast phase); missiles (arrow/javelin/bolt/ballista cross-country step 4, cloud speed table varies) |
| 1/4 eff. | seagulls: cross-country step only every 4th frame tick |

Key lesson for our pipeline: original does **not** give each job its own walk speed — almost everyone shares
n=1; speed differences signal role (children/cavalry/chariots/wolves faster). Variety comes from route length,
not velocity.

### Roam (random-walk) lengths before returning home (ticks; tiles ≈ ticks/15)

| Walker | max_roam_length | ≈ tiles |
|---|---:|---:|
| school child | 96 | 6.4 |
| patrician | 128 | 8.5 |
| missionary | 192 | 12.8 |
| priest/teacher/librarian/barber/bath/doctor, labor seeker, market trader, worker | 384 | 25.6 |
| rioter | 480 | 32 |
| actor/gladiator/lion tamer/charioteer (entertainer), tax collector | 512 | 34.1 |
| engineer, prefect | 640 | 42.7 |
| market buyer, tower sentry, indigenous native | 800 | 53.3 |

Roaming starts toward a point 8 tiles N/E/S/W of home (rotating), then random turns at intersections,
no U-turn except dead end, gatehouses block roamers. Service coverage is granted per tile entered.

## 2. Animation frame counts (Julius)

- **People/animals walking: 12 frames × 8 directions = 96 sprites** per figure type
  (`figure_image_increase_offset(f, 12)`; frame advances 1 per game tick, so a 12-frame cycle spans
  12 ticks while crossing 15/15 of a tile — i.e. 0.8 walk cycles per tile at n=1).
  Applies to: all service/market/migrant/cart/trader/docker/soldier/enemy/native/crime walkers, wolf, zebra.
- Exceptions: sheep 6 frames; hippodrome horse 8; seagulls 54/72-frame sequences; fishing boat/trade ship 12;
  flotsam 12/24; shipwreck 128; explosion/crime special states 32/64; entertainer attack 32; enemy gladiator 16;
  fort standard 16; corpse: 8 poses (offsets 0–7) held over 128 ticks, sprite base +96.
- Cart image offset by direction (px): x {13,18,12,0,-13,-18,-13,0}, y {-7,-1,7,11,6,-1,-7,-12}.
- Building animation: frame count/speed come from the original image metadata (`num_animation_sprites`,
  `animation_speed_id` 0–50, timer delay = speed_id × 20 ms, ping-pong if `animation_can_reverse`) — not in
  open source, so exact per-building counts cannot be extracted legally from Julius. Behaviour rules are:
  fountain/reservoir animate only with water (+workers for fountain); workshops only with raw material + workers;
  market/prefecture/engineer/granary/warehouse need workers (granary/warehouse: full staff); dock animates
  only with a ship present; wine workshop has a 13-frame progress-linked sequence (frames 0–3 start,
  4–8 loop while pressing, 9–12 finish).
- Farm crops: 5 growth stages per crop in image group; progress 0–200 drives stage.

Pipeline standard derived: **12 frames/direction, 8 directions, frame tied to distance (12 frames per
0.8 tile ⇒ 15 frames/tile at n=1 cadence), anchor = foot point.** Our 4-frame module is 1/3 of original density.

## 3. Building costs / size / labor / desirability (Augustus defaults, denarii)

Size = footprint edge (size×size). Laborers = employees needed. Desirability = initial value at building.
Augustus-only buildings (grand temples, monuments, gold/stone/sand/brick/concrete, depot, shrines, etc.)
are included and marked by name; vanilla core values match c3_model.txt.

| building | size | cost | labor | desirability |
|---|---:|---:|---:|---:|
| clear_land | - | 2 | 0 | 0 |
| repair_land | - | 3 | 0 | 0 |
| road | 1 | 4 | 0 | 0 |
| wall | 1 | 12 | 0 | 0 |
| draggable_reservoir | 1 | 30 | 0 | -6 |
| aqueduct | 1 | 8 | 0 | -2 |
| house_small_tent | 1 | 10 | 0 | -3 |
| house_large_tent | 1 | 0 | 0 | -3 |
| house_small_shack | 1 | 0 | 0 | -2 |
| house_large_shack | 1 | 0 | 0 | -2 |
| house_small_hovel | 1 | 0 | 0 | -2 |
| house_large_hovel | 1 | 0 | 0 | -2 |
| house_small_casa | 1 | 0 | 0 | -1 |
| house_large_casa | 1 | 0 | 0 | -1 |
| house_small_insula | 1 | 0 | 0 | 0 |
| house_medium_insula | 1 | 0 | 0 | 0 |
| house_large_insula | 2 | 0 | 0 | 0 |
| house_grand_insula | 2 | 0 | 0 | 0 |
| house_small_villa | 2 | 0 | 0 | 1 |
| house_medium_villa | 2 | 0 | 0 | 1 |
| house_large_villa | 3 | 0 | 0 | 2 |
| house_grand_villa | 3 | 0 | 0 | 2 |
| house_small_palace | 3 | 0 | 0 | 3 |
| house_medium_palace | 3 | 0 | 0 | 3 |
| house_large_palace | 4 | 0 | 0 | 4 |
| house_luxury_palace | 4 | 0 | 0 | 4 |
| amphitheater | 3 | 100 | 12 | 4 |
| theater | 2 | 50 | 8 | 2 |
| hippodrome | 5 | 3500 | 150 | -3 |
| colosseum | 5 | 1500 | 100 | -3 |
| gladiator_school | 3 | 75 | 8 | -3 |
| lion_house | 3 | 75 | 8 | -3 |
| actor_colony | 3 | 50 | 5 | 2 |
| chariot_maker | 3 | 75 | 10 | -3 |
| plaza | 1 | 15 | 0 | 4 |
| gardens | 1 | 12 | 0 | 3 |
| fort_legionaries | 3 | 1000 | 0 | -20 |
| fort_javelin | 3 | 1000 | 0 | -20 |
| fort_mounted | 3 | 1000 | 0 | -20 |
| fort_archers | 3 | 1000 | 0 | -20 |
| fort_auxilia_infantry | 3 | 1000 | 0 | -20 |
| small_statue | 1 | 12 | 0 | 3 |
| medium_statue | 2 | 60 | 0 | 10 |
| large_statue | 3 | 150 | 0 | 14 |
| doctor | 1 | 30 | 5 | 0 |
| hospital | 3 | 300 | 30 | -2 |
| bathhouse | 2 | 50 | 10 | 4 |
| barber | 1 | 25 | 2 | 2 |
| school | 2 | 50 | 10 | -2 |
| academy | 3 | 100 | 30 | 4 |
| library | 2 | 75 | 20 | 4 |
| prefecture | 1 | 30 | 6 | -2 |
| triumphal_arch | 3 | 0 | 0 | 18 |
| gatehouse | 2 | 100 | 0 | -4 |
| tower | 2 | 150 | 6 | -8 |
| small_temple_ceres | 2 | 50 | 2 | 4 |
| small_temple_neptune | 2 | 50 | 2 | 4 |
| small_temple_mercury | 2 | 50 | 2 | 4 |
| small_temple_mars | 2 | 50 | 2 | 4 |
| small_temple_venus | 2 | 50 | 2 | 4 |
| large_temple_ceres | 3 | 150 | 5 | 14 |
| large_temple_neptune | 3 | 150 | 5 | 14 |
| large_temple_mercury | 3 | 150 | 5 | 14 |
| large_temple_mars | 3 | 150 | 5 | 14 |
| large_temple_venus | 3 | 150 | 5 | 14 |
| market | 2 | 40 | 5 | -2 |
| granary | 3 | 100 | 6 | -4 |
| warehouse | 3 | 70 | 6 | -5 |
| shipyard | 2 | 100 | 10 | -8 |
| dock | 3 | 100 | 12 | -8 |
| wharf | 2 | 60 | 6 | -8 |
| governors_house | 3 | 150 | 0 | 12 |
| governors_villa | 4 | 400 | 0 | 20 |
| governors_palace | 5 | 750 | 0 | 28 |
| mission_post | 2 | 100 | 20 | -3 |
| engineers_post | 1 | 30 | 5 | 0 |
| low_bridge | 1 | 40 | 0 | 0 |
| ship_bridge | 1 | 100 | 0 | 0 |
| senate | 5 | 400 | 30 | 8 |
| forum | 2 | 75 | 6 | 3 |
| native_hut | 1 | 50 | 0 | 0 |
| native_meeting | 2 | 50 | 0 | 0 |
| reservoir | 3 | 80 | 0 | -6 |
| fountain | 1 | 15 | 4 | 0 |
| well | 1 | 5 | 0 | -1 |
| native_crops | 1 | 0 | 0 | 0 |
| military_academy | 3 | 1000 | 20 | -3 |
| barracks | 3 | 150 | 10 | -6 |
| oracle | 2 | 200 | 0 | 8 |
| burning_ruin | 1 | 0 | 0 | -1 |
| wheat_farm | 3 | 40 | 10 | -2 |
| vegetable_farm | 3 | 40 | 10 | -2 |
| fruit_farm | 3 | 40 | 10 | 2 |
| olive_farm | 3 | 40 | 10 | 2 |
| vines_farm | 3 | 40 | 10 | 2 |
| pig_farm | 3 | 40 | 10 | -2 |
| marble_quarry | 2 | 50 | 10 | -6 |
| iron_mine | 2 | 50 | 10 | -6 |
| timber_yard | 2 | 40 | 10 | -4 |
| clay_pit | 2 | 40 | 10 | -3 |
| wine_workshop | 2 | 45 | 10 | -1 |
| oil_workshop | 2 | 50 | 10 | -4 |
| weapons_workshop | 2 | 50 | 10 | -4 |
| furniture_workshop | 2 | 40 | 10 | -4 |
| pottery_workshop | 2 | 40 | 10 | -4 |
| roadblock | 1 | 12 | 0 | 0 |
| workcamp | 3 | 150 | 20 | -10 |
| grand_temple_ceres | 7 | 2500 | 50 | 20 |
| grand_temple_neptune | 7 | 2500 | 50 | 20 |
| grand_temple_mercury | 7 | 2500 | 50 | 20 |
| grand_temple_mars | 7 | 2500 | 50 | 20 |
| grand_temple_venus | 7 | 2500 | 50 | 20 |
| small_pond | 2 | 60 | 0 | 10 |
| large_pond | 3 | 150 | 0 | 14 |
| pine_tree | 1 | 12 | 0 | 3 |
| fir_tree | 1 | 12 | 0 | 3 |
| oak_tree | 1 | 12 | 0 | 3 |
| elm_tree | 1 | 12 | 0 | 3 |
| fig_tree | 1 | 12 | 0 | 3 |
| plum_tree | 1 | 12 | 0 | 3 |
| palm_tree | 1 | 12 | 0 | 3 |
| date_tree | 1 | 12 | 0 | 3 |
| pine_path | 1 | 12 | 0 | 3 |
| fir_path | 1 | 12 | 0 | 3 |
| oak_path | 1 | 12 | 0 | 3 |
| elm_path | 1 | 12 | 0 | 3 |
| fig_path | 1 | 12 | 0 | 3 |
| plum_path | 1 | 12 | 0 | 3 |
| palm_path | 1 | 12 | 0 | 3 |
| date_path | 1 | 12 | 0 | 3 |
| pavilion_blue | 1 | 12 | 0 | 3 |
| pavilion_red | 1 | 12 | 0 | 3 |
| pavilion_orange | 1 | 12 | 0 | 3 |
| pavilion_yellow | 1 | 12 | 0 | 3 |
| pavilion_green | 1 | 12 | 0 | 3 |
| goddess_statue | 1 | 12 | 0 | 3 |
| senator_statue | 1 | 12 | 0 | 3 |
| obelisk | 2 | 60 | 0 | 10 |
| pantheon | 7 | 3500 | 50 | 20 |
| architect_guild | 2 | 200 | 12 | -8 |
| mess_hall | 3 | 100 | 10 | -8 |
| lighthouse | 3 | 1000 | 20 | 6 |
| tavern | 2 | 40 | 8 | -2 |
| grand_garden | 2 | 400 | 0 | 0 |
| arena | 3 | 500 | 25 | -3 |
| horse_statue | 3 | 150 | 0 | 14 |
| dolphin_fountain | 2 | 60 | 0 | 10 |
| hedge_dark | 1 | 12 | 0 | 3 |
| hedge_light | 1 | 12 | 0 | 3 |
| looped_garden_wall | 1 | 12 | 0 | 3 |
| legion_statue | 2 | 60 | 0 | 10 |
| decorative_column | 1 | 12 | 0 | 3 |
| colonnade | 1 | 12 | 0 | 3 |
| garden_path | 1 | 12 | 0 | 3 |
| lararium | 1 | 45 | 0 | 4 |
| nymphaeum | 3 | 400 | 0 | 12 |
| small_mausoleum | 2 | 250 | 0 | -8 |
| large_mausoleum | 3 | 500 | 0 | -10 |
| watchtower | 2 | 100 | 8 | -6 |
| caravanserai | 4 | 500 | 20 | -10 |
| roofed_garden_wall | 1 | 12 | 0 | 3 |
| roofed_garden_wall_gate | 1 | 12 | 0 | 0 |
| palisade | 1 | 6 | 0 | 0 |
| hedge_gate_dark | 1 | 12 | 0 | 0 |
| hedge_gate_light | 1 | 12 | 0 | 0 |
| palisade_gate | 1 | 12 | 0 | 0 |
| gladiator_statue | 1 | 12 | 0 | 3 |
| highway | 2 | 100 | 0 | -4 |
| gold_mine | 2 | 100 | 30 | -6 |
| stone_quarry | 2 | 60 | 10 | -6 |
| sand_pit | 2 | 40 | 10 | -6 |
| brickworks | 2 | 80 | 10 | -3 |
| concrete_maker | 2 | 60 | 10 | -3 |
| city_mint | 3 | 250 | 40 | -3 |
| depot | 2 | 100 | 15 | -3 |
| looped_garden_gate | 1 | 12 | 0 | 0 |
| panelled_garden_gate | 1 | 12 | 0 | 0 |
| panelled_garden_wall | 1 | 12 | 0 | 3 |
| shrine_ceres | 1 | 45 | 0 | 4 |
| shrine_mars | 1 | 45 | 0 | 4 |
| shrine_mercury | 1 | 45 | 0 | 4 |
| shrine_neptune | 1 | 45 | 0 | 4 |
| shrine_venus | 1 | 45 | 0 | 4 |
| overgrown_gardens | 1 | 12 | 0 | 3 |
| armoury | 2 | 50 | 6 | -5 |
| latrines | 1 | 15 | 2 | 0 |
| native_hut_alt | 1 | 50 | 0 | 0 |
| native_decoration | 1 | 0 | 0 | 6 |
| native_monument | 4 | 0 | 0 | 15 |
| native_watchtower | 1 | 0 | 0 | -10 |
| highway_station | 3 | 200 | 12 | -2 |
| willow_tree | 1 | 12 | 0 | 3 |
| native_well | 1 | 0 | 0 | 0 |
| native_large_hut_alt | 2 | 50 | 0 | 0 |
| native_hut_alt_2 | 1 | 50 | 0 | 0 |
| native_large_hut_alt_2 | 2 | 50 | 0 | 0 |
| native_palisade | 1 | 0 | 0 | 0 |

## 4. Housing levels (20; Augustus house model)

Columns: size, devolve/evolve desirability thresholds, entertainment points needed, water
(0 none, 1 well-or-fountain, 2 fountain, 3 fountain+bathhouse-tier in Augustus data), gods, education
(0 none, 1 school-or-library, 2 both, 3 +academy), barber, bathhouse, health (0/1 doctor-or-hospital/2 both),
food types, pottery, oil, furniture, wine types, prosperity cap, max people (per building at listed size;
1×1 houses merge to 2×2), tax multiplier. Houses cost 10 dn per vacant lot; upgrades are free (resident-built).
Patrician levels (small villa+) provide no labor.

| level | size | devolve | evolve | entert. | water | gods | educ. | barber | bath | health | foods | pottery | oil | furn. | wine | prosper. | max pop | tax× |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 small_tent | 1 | -101 | -10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 1 |
| 2 large_tent | 1 | -12 | -5 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 7 | 1 |
| 3 small_shack | 1 | -7 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 15 | 9 | 1 |
| 4 large_shack | 1 | -2 | 4 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 20 | 11 | 1 |
| 5 small_hovel | 1 | 2 | 8 | 0 | 2 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 25 | 13 | 2 |
| 6 large_hovel | 1 | 6 | 12 | 10 | 2 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 30 | 15 | 2 |
| 7 small_casa | 1 | 10 | 16 | 10 | 2 | 1 | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 35 | 17 | 2 |
| 8 large_casa | 1 | 14 | 20 | 10 | 3 | 1 | 1 | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 0 | 45 | 19 | 2 |
| 9 small_insula | 1 | 18 | 25 | 25 | 3 | 1 | 1 | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 0 | 50 | 19 | 3 |
| 10 medium_insula | 1 | 22 | 32 | 25 | 3 | 1 | 1 | 0 | 1 | 1 | 1 | 1 | 0 | 1 | 0 | 58 | 20 | 3 |
| 11 large_insula | 2 | 29 | 40 | 25 | 3 | 1 | 2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 65 | 84 | 3 |
| 12 grand_insula | 2 | 37 | 48 | 35 | 3 | 1 | 2 | 1 | 1 | 1 | 2 | 1 | 1 | 1 | 0 | 80 | 84 | 4 |
| 13 small_villa | 2 | 45 | 53 | 35 | 3 | 2 | 2 | 1 | 1 | 1 | 2 | 1 | 1 | 1 | 1 | 150 | 40 | 9 |
| 14 medium_villa | 2 | 50 | 58 | 40 | 3 | 2 | 2 | 1 | 1 | 2 | 2 | 1 | 1 | 1 | 1 | 180 | 42 | 10 |
| 15 large_villa | 3 | 55 | 63 | 45 | 3 | 2 | 3 | 1 | 1 | 2 | 2 | 1 | 1 | 1 | 1 | 400 | 90 | 11 |
| 16 grand_villa | 3 | 60 | 68 | 50 | 3 | 3 | 3 | 1 | 1 | 2 | 3 | 1 | 1 | 1 | 1 | 600 | 100 | 11 |
| 17 small_palace | 3 | 65 | 74 | 55 | 3 | 3 | 3 | 1 | 1 | 2 | 3 | 1 | 1 | 1 | 2 | 700 | 106 | 12 |
| 18 medium_palace | 3 | 70 | 80 | 60 | 3 | 4 | 3 | 1 | 1 | 2 | 3 | 1 | 1 | 1 | 2 | 900 | 112 | 12 |
| 19 large_palace | 4 | 76 | 90 | 70 | 3 | 4 | 3 | 1 | 1 | 2 | 3 | 1 | 1 | 1 | 2 | 1500 | 190 | 15 |
| 20 luxury_palace | 4 | 85 | 100 | 80 | 3 | 4 | 3 | 1 | 1 | 2 | 3 | 1 | 1 | 1 | 2 | 1750 | 200 | 16 |

## 5. Supply chain (Julius)

Resources: wheat, vegetables, fruit, olives, vines, meat (foods incl. wine for storage), wine, oil, iron,
timber, clay, marble, weapons, furniture, pottery (+ denarii, troops).
Workshop conversions (1 load raw → 1 load finished): olives→oil, vines→wine, iron→weapons,
timber→furniture, clay→pottery. Workshop holds ≤2 raw loads; accepts raw only if <2 stored.

Production (per day tick update, full staff = 10 workers):
- Farm / raw-material building: progress += workers/day, cap 200 → 1 load (100 units) per 20 days at full
  staff = **9.6 loads/year**. Marble quarry: progress += workers/2 → 4.8 loads/year.
- Wheat farm: double progress except northern climate (extra update) → **19.2 loads/year** (central/southern).
- Workshop: progress += workers/day, cap 400 → 1 load per 40 days = **4.8 loads/year**, consumes 1 raw load.
- Ceres blessing: farms +workers progress (double) for 16 days / instant-complete on bless; curse: 4 or 48 days halted.
- Cart pusher must deliver before next load completes: keep farm→granary ≤ ~16 tiles (wheat, south) /
  ~33 tiles (other farms) to avoid idle time at n=1 speed (1 tile/15 ticks, 800 ticks/month).

Storage & distribution:
- **Granary** (3×3, 100 dn, 6 workers): food only, capacity **2400 units = 24 loads** mixed types.
  Getting-granary deliveryman carries up to 800 units (8 loads).
- **Warehouse** (3×3 = 9 spaces, 70 dn, 6 workers): goods (and food if set), each space ≤4 loads → **32 loads**
  usable (8 spaces) + centre. One load = 100 units for food, 1 cartload for goods.
- **Market** (2×2, 40 dn, 5 workers): buyer fetches from granary/warehouse, trader roams 384 ticks selling.
  Houses stock food + pottery/oil/furniture/wine.
- **Dock** (3×3, 100 dn, 12 workers): transfer point only, no storage; dockers carry warehouse↔ship.
  Trade ship / caravan: 1 load per trip segment, prices below.
- Barracks takes weapons from warehouse (≤4 loads); fort = 16 soldiers (legionary/javelin/mounted).

Consumption:
- Food: **0.5 units per resident per month**, split across required food types.
- Goods: pottery/furniture/oil/wine consumed = model amount (1, wine 2 at palace) **twice per month**
  (days 0 and 7) per house, regardless of population → 2/month (palace wine 4/month).

Trade prices (buy/sell dn per load, Julius defaults):

| resource | buy | sell | | resource | buy | sell |
|---|---:|---:|---|---|---:|---:|
| wheat | 28 | 22 | | oil | 180 | 140 |
| vegetables | 38 | 30 | | iron | 60 | 40 |
| fruit | 38 | 30 | | timber | 50 | 35 |
| olives | 42 | 34 | | clay | 40 | 30 |
| vines | 44 | 36 | | marble | 200 | 140 |
| meat | 44 | 36 | | weapons | 250 | 180 |
| wine | 215 | 160 | | furniture | 200 | 150 |
|  |  |  | | pottery | 180 | 140 |

## 6. How to apply in Little Rome pipeline

1. One base walk speed for all workers (n=1); reserve 2× for children/chariot/javelin/wolf, 3× cavalry.
2. 12-frame cycles, 8 directions, foot-anchor locked; frame advance ∝ distance (15 frames/tile equivalent).
3. Service radius = roam length table above (prefect/engineer longest, school child shortest).
4. Budget: housing lots ~free, public/industry 25–150 dn, monuments 1000–3500 dn; labor 2–30 per building.
5. Supply: farm 9.6 loads/yr (wheat 19.2), workshop 4.8/yr, granary 24 loads, warehouse 32 loads,
   food 0.5/person/month, goods 2/house/month. Granary=food, warehouse=goods, dock=transfer only.

## 7. Where Little Rome differs (#57)

The numbers that set the pace are in `src/balance.js`. Building prices and staff follow the tables above. These do not:

- Vegetable farms are 4x4, not 3x3, so both farms share placement and picture size.
- A farm or workshop employs 10 people, and a person eats half a ration a month.
- Newcomers: a household every 4 days, 3 once the north gate stands, 2 around a big festival, and half as many while more than 15% have no work.
- The districts (4,000 and 7,000) and the triumphal arch (20,500 and 30 marble) are ours.
