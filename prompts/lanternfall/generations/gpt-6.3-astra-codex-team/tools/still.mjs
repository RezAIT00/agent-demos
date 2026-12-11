import {args,config,withPage,snap,save} from './capture.mjs';
const opt=args(),[s,file]=opt._;
if(!file)throw Error('node tools/still.mjs <seconds> <out.png> [--module <role>] [--camera <preset>] [--object <name>] [--final]');
const cfg=config(opt);
const shot=await withPage(cfg,page=>snap(page,cfg,Number(s),opt.camera));
await save(shot,file);