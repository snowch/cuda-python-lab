// Presentation hierarchy only. Lesson identities and execution data stay in their catalogues.
const groups = [
  ['programming', 'CUDA programming', 'Write complete kernels, reason about ownership and correctness, then solve independent practice tasks.', 6],
  ['architecture-performance', 'GPU architecture and performance', 'Explain eligible work, reuse, precision, resource constraints and measurement models.', 2],
  ['advanced-ai', 'Advanced GPU and AI engineering', 'Connect matrix operations and AI workloads to dependencies, memory, inference accounting and design constraints.', 3],
  ['embedded', 'Embedded GPU computing', 'Evaluate shared-memory systems, energy and edge-inference assumptions with calculated models.', 1],
  ['distributed', 'Distributed GPU computing', 'Reason about partition ownership, communication, collectives and scaling with calculated models.', 1],
];
const topicIds = ['foundations','memory-execution','parallel-patterns','reuse-probabilities','design-debug-tune','mastery','architecture','performance','ai','advanced','inference','jetson','distributed'];
export function courseStructure(modules, lessons) {
  if (modules.length !== topicIds.length) throw Error('Unexpected course topic count');
  let offset = 0;
  const parts = groups.map(([id,title,description,count], index) => {
    const topics = modules.slice(offset,offset+count).map((module,i)=>({
      ...module, id:topicIds[offset+i], sectionId:'section-'+(offset+i),
      title: module.title.replace(/^Part [1-5] — /,''),
    }));
    offset += count;
    const slugs=topics.flatMap(topic=>topic.lessons);
    return {id:'part-'+id,title,description,number:index+1,topics,lessons:slugs};
  });
  const order=parts.flatMap(part=>part.lessons);
  if (order.length !== Object.keys(lessons).length || new Set(order).size !== order.length ||
      order.some(slug=>!Object.hasOwn(lessons,slug))) throw Error('Every lesson must appear once in the course');
  for (const [i,slug] of order.entries()) {
    for (const prerequisite of lessons[slug].prerequisites ?? []) {
      if (!order.slice(0,i).includes(prerequisite)) throw Error('Invalid prerequisite for '+slug+': '+prerequisite);
    }
  }
  return {parts,order};
}
export function courseProgress(order, completed) {
  const count=order.filter(slug=>completed[slug]).length;
  return {count, next:order.find(slug=>!completed[slug]), label:count===0?'Start learning':count===order.length?'Review contents':'Continue learning'};
}
