// Keep the exact 90-step initialization off the flight's animation thread.
// This import-free Zig module keeps all simulation state in its linear memory.
self.onmessage=({data:{module,params,steps}})=>{
  const ex=new WebAssembly.Instance(module).exports;
  if(!ex.init(...params))throw Error('Invalid field dimensions');
  ex.step(steps);
  const state=ex.memory.buffer.slice(0);
  self.postMessage(state,[state]);
};
