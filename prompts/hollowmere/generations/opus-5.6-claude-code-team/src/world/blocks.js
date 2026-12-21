// Block registry: IDs are fixed (saved in worlds). OWNER: agent A (IDs by lead; do not renumber). Agent C reads it.
export const B = { air:0, turf:1, forest_floor:2, dirt:3, stone:4, mossy_stone:5, limestone:6, granite:7, red_sandstone:8, banded_sandstone:9, red_sand:10, sand:11, gravel:12, river_stones:13, clay:14, snow:15, snowy_turf:16, ice:17,
  oak_log:18, birch_log:19, pine_log:20, oak_leaves:21, birch_leaves:22, pine_leaves:23, maple_leaves:24, oak_planks:25, birch_planks:26, cobble:27, stone_brick:28, clay_brick:29, glass:30, water:31, lava:32,
  coal_ore:33, copper_ore:34, iron_ore:35, lumen_ore:36, quartz:37, lamp:38, torch:39, lantern:40, workbench:41, furnace:42, furnace_lit:43, chest:44, autumn_turf:47, basalt:48, chalk:49, thatch:50, pine_planks:51, iron_block:52, copper_block:53, bedroll:54, mud:55, berry_bush:56, mushroom:57, waterfall:58, bedrock:59,
  door_x_closed_lo:60, door_x_closed_hi:61, door_x_open_lo:62, door_x_open_hi:63, door_z_closed_lo:64, door_z_closed_hi:65, door_z_open_lo:66, door_z_open_hi:67 };
export const NAME = []; for (const k in B) NAME[B[k]] = k;
export const FLAG = { SOLID:1 /*opaque full cube*/, LEAF:2, TRANSLUCENT:4 /*water glass ice*/, SPECIAL:8 /*non-cube model*/, EMISSIVE:16, TURF:32 /*grows grass*/, METAL:64, FLUID:128, ORE:256, COLLIDE:512 /*player collides*/ };
