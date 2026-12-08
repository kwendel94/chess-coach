// usage: const {analyse} = require('./sf'); await analyse(fen,{depth,multipv})
const load = require('stockfish');
let eng, queue = Promise.resolve();
function get(){ if(!eng){ eng = load(); eng.listeners=[]; eng.onmessage = l=>{ eng.listeners.forEach(f=>f(typeof l==='string'?l:l.data)); }; eng.postMessage('uci'); } return eng; }
function analyse(fen, opts={}){ const {depth=16,multipv=1,searchmoves}=opts;
  const job = () => new Promise(res=>{
    const e = get(); const lines = {};
    const f = l => {
      if(l.startsWith('info') && l.includes(' pv ')){
        const m = l.match(/multipv (\d+)/); const k = m?+m[1]:1;
        const sc = l.match(/score (cp|mate) (-?\d+)/); const pv = l.split(" pv ")[1].split(" ").filter(x=>/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(x));
        lines[k] = {type:sc[1], v:+sc[2], pv};
      }
      if(l.startsWith('bestmove')){ e.listeners = e.listeners.filter(x=>x!==f); res({best:l.split(' ')[1], lines:Object.keys(lines).sort().map(k=>lines[k])}); }
    };
    e.listeners.push(f);
    e.postMessage('setoption name MultiPV value '+multipv);
    e.postMessage('position fen '+fen); e.postMessage('go depth '+depth+(searchmoves?' searchmoves '+searchmoves:''));
  });
  const p = queue.then(job); queue = p.catch(()=>{}); return p;
}
module.exports = {analyse, quit:()=>process.exit(0)};
