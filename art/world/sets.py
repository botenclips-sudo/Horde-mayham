"""Which pictures share an atlas. `street` and `blood` are loaded for every map, the rest only with theirs."""
STREET = ['crate_a', 'crate_b', 'barrel', 'coin', 'gem', 'gem_big', 'medkit', 'lootbox', 'lamp_head', 'lamp_base', 'rubble_a', 'rubble_b', 'brick_h', 'brick_v',
          'barrier_h', 'fluo', 'frost', 'paper_a', 'paper_b', 'carton', 'can', 'tuft_a', 'tuft_b', 'gravel_a', 'glass_a', 'leaves_a', 'leaves_b',
          'edge_dirt', 'burn', 'crack_a', 'crack_b', 'crack_c', 'crack_d', 'puddle_a', 'puddle_b', 'puddle_c', 'oil_a', 'oil_b']
BLOOD = ['blood_%d' % i for i in range(1, 9)]
LOT = ['car_red', 'car_blue', 'car_green', 'car_silver', 'taxi_v', 'police', 'car_burnt', 'barrier_v', 'cone_up', 'cone_down',
       'tyre', 'tyres', 'bags', 'manhole', 'drain', 'skid', 'pothole_a', 'pothole_b']
EVAC = ['scorch', 'drag', 'shells', 'sos', 'suitcase', 'suitcase_open', 'backpack', 'teddy', 'cart', 'pallet', 'sawhorse', 'sign',
        'marker_1', 'marker_2', 'marker_3', 'spikes', 'flare', 'chute', 'tarp', 'stretcher', 'bodybag']
GAS = ['pump', 'island', 'dumpster', 'shelf_a', 'shelf_b', 'fuel', 'nogas', 'nozzle']
SUBWAY = ['pillar', 'wagon', 'metro', 'track', 'barrier_s', 'tiled_h', 'tiled_v']
GRAVEYARD = ['crypt', 'crypt_b', 'angel', 'grave_0', 'grave_1', 'grave_2', 'mound', 'mound_f', 'pit', 'tree', 'lantern', 'candles',
             'stone_h', 'stone_v', 'clump_a', 'clump_b']
REFINERY = ['tank', 'pipes_h', 'pipes_v', 'cabinet', 'vent', 'channel', 'steel_h', 'steel_v']
OUTPOST = ['hut', 'snowbank_h', 'snowbank_v', 'crate_snow', 'drum_snow', 'pine', 'pine_b', 'snow_h', 'snow_v',
           'drift_a', 'drift_b', 'snow_edge', 'prints', 'tread']
LAB = ['glass_h', 'glass_v', 'tube_a', 'tube_b', 'bench_h', 'bench_v', 'bench_s', 'console', 'drainage', 'panel_h', 'panel_v', 'biohazard']
SETS = {'street': STREET, 'blood': BLOOD, 'lot': LOT, 'evac': EVAC, 'gas': GAS, 'subway': SUBWAY, 'graveyard': GRAVEYARD,
        'refinery': REFINERY, 'outpost': OUTPOST, 'lab': LAB}
