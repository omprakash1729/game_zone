import { sampleData } from './sampler.js';

// Runs the dot sampling for one image and hands the typed arrays back without copying.
self.onmessage = ({ data: m }) => {
  const shape = sampleData(m.data, m.cw, m.ch, m.count, m.seed);
  self.postMessage({ id: m.id, shape }, [shape.pos.buffer, shape.col.buffer]);
};
