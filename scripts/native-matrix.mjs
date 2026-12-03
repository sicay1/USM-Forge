// Run inside Linux with the workspace mounted at /work.
import {mkdir,mkdtemp,readFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {run,encode,probe} from '../lib/media.mjs';
import {inspectUsm} from '../lib/usm.mjs';
await mkdir('test-output/native-matrix',{recursive:true});
const root=await mkdtemp('test-output/native-matrix/run-');
for(const fps of [24,25,30,50,60]) {
  const dir=path.resolve(root,String(fps));await mkdir(dir,{recursive:true});
  await run('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i',`testsrc2=size=320x180:rate=${fps}`,'-t','1','-c:v','ffv1','-pix_fmt','yuv420p',path.join(dir,'master.mkv')]);
  const cues=[{name:'A',id:1,frame:0},{name:'B',id:2,frame:fps}];
  const snapshot={settings:{width:320,height:180,fps,bitrate:fps===60?40000000:1000000,audio:false},meta:{audio:false},duration:1,totalFrames:fps,cues,loop:{a:0,b:fps},name:'matrix'};
  const out=path.join(dir,'export');const result=await encode(dir,out,snapshot,()=>{});
  assert.equal(result.frames,fps);assert.equal(result.backend,'native');
  const report=inspectUsm(await readFile(path.join(out,'video.usm')));assert.deepEqual(report.cues,[{name:'start',time:0,id:0},{name:'loop_point',time:0,id:0},{name:'loop_start',time:1000,id:0},{name:'end',time:1000,id:0}]);
  const decoded=await probe(path.join(out,'video.usm'),true);assert.equal(Number(decoded.streams[0].nb_read_frames),fps);
  console.log(`PASS: ${fps} fps, ${snapshot.settings.bitrate/1000000} Mbps, ${report.cues.length} cues, ${result.seekEntries} seek entries`);
}
console.log(`Native matrix saved at ${root}`);
