"""Which pictures share an atlas. `street` is loaded for every map."""
STREET = ['crate_a', 'crate_b', 'barrel', 'coin', 'gem', 'gem_big', 'medkit', 'lootbox', 'lamp_head', 'lamp_base', 'rubble_a', 'rubble_b', 'brick_h', 'brick_v',
          'paper_a', 'paper_b', 'carton', 'can', 'tuft_a', 'tuft_b', 'gravel_a', 'glass_a', 'leaves_a', 'leaves_b',
          'edge_dirt', 'crack_a', 'crack_b', 'crack_c', 'crack_d', 'puddle_a', 'puddle_b', 'puddle_c', 'oil_a', 'oil_b']
BLOOD = ['blood_%d' % i for i in range(1, 9)]
LOT = ['car_red', 'car_blue', 'car_green', 'taxi_v', 'police', 'car_burnt', 'barrier_h', 'barrier_v', 'cone_up', 'cone_down',
       'tyre', 'tyres', 'bags', 'manhole', 'drain', 'patch_a', 'patch_b', 'skid']
SETS = {'street': STREET, 'blood': BLOOD, 'lot': LOT}
