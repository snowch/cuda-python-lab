import {variant} from './guided-experiments.mjs';

export function transferCounts(n, launches, copies) {
  const bytes = n * 4;
  return {bytes, upload:2 * bytes * copies, download:bytes * copies, total:3 * bytes * copies,
    reads:2 * n * launches, writes:n * launches};
}

// Both programs allocate each device buffer once. The loop uses the same
// inputs and overwrites every output on every launch.
function repeatedProgram(starter, launches, policy) {
  const [before, rest] = starter.split(/(?=    kernel\[)/);
  const [launch, copy] = rest.split('\n');
  const loop = [`    for launch_index in range(${launches}):`];
  if (policy === 'every') {
    loop.push('        if launch_index > 0:', '            x.copy_to_device(x_host)',
      '            y.copy_to_device(y_host)', '            upload_bytes += x_host.nbytes + y_host.nbytes');
  }
  loop.push('    ' + launch);
  if (policy === 'every') loop.push('    ' + copy, '        download_bytes += result.nbytes');
  else loop.push(copy, '    download_bytes += result.nbytes');
  return before + '    upload_bytes = x_host.nbytes + y_host.nbytes\n    download_bytes = 0\n' +
    rest.replace(launch + '\n' + copy,loop.join('\n'))
      .replace('    return result','    print("logical bytes =", upload_bytes, download_bytes)\n    return result');
}

export function supportedTransfers(starter, fixture) {
  const programs = new Map();
  const n = fixture.scalars.n;
  function add(source, launches, policy, format) {
    programs.set(source,{source,n,launches,policy,format,counts:transferCounts(n,launches,policy==='every'?launches:1)});
  }
  add(starter,1,'resident','array');
  add(variant(starter,['bytes']),1,'resident','sizes');
  for (const launches of [1,2,3]) {
    for (const policy of ['resident','every']) add(repeatedProgram(starter,launches,policy),launches,policy,'counts');
  }
  return programs;
}

export function transferObservation(program, stdout, fixture) {
  const [array, counters, ...extra] = stdout.trim().split('\n');
  let values;
  try { values = JSON.parse(array.replace(/^out = /,'')); } catch { /* Report the disagreement below. */ }
  const {bytes,upload,download,total,reads,writes} = program.counts;
  const expected = fixture.buffers.x.values.map((x,i)=>Math.fround(fixture.scalars.alpha*x+fixture.buffers.y.values[i]));
  const matches = Array.isArray(values) && values.length===expected.length &&
    values.every((value,i)=>value===expected[i]);
  const printMatches = program.format==='counts' ? counters===`logical bytes = ${upload} ${download}`
    : program.format==='sizes' ? counters===`${bytes} ${bytes} ${bytes}` : counters===undefined;
  if (!array.startsWith('out = ') || !matches || !printMatches || extra.length) {
    return 'This run differs from the expected final array or printed counts for the prepared source. Compare the exact Console lines with the prediction before interpreting the result.';
  }
  const counts = program.format==='counts' ? 'The program counted' : program.format==='sizes' ?
    'The printed array sizes account for' : 'The source requests';
  return `The final array matches the affine calculation. ${counts} ${upload} logical bytes host to device and ${download} device to host (${total} total). ${program.launches===1?'One launch requests':program.launches+' launches request'} ${reads} source-level reads and ${writes} writes.`;
}
