// قايمة الامتحانات المنشورة للطلبة
const { db, handler } = require('./_lib');

module.exports = handler(async () => {
  const exams = await db('exams?status=eq.published&select=id,title,minutes,opens_at&order=position.asc,id.desc');
  if (!exams.length) return { exams: [], serverNow: Date.now() };
  const qs = await db('questions?active=eq.true&select=exam_id&exam_id=in.(' + exams.map(e => e.id).join(',') + ')');
  return {
    serverNow: Date.now(),
    exams: exams.map(e => ({ id: e.id, title: e.title, minutes: e.minutes, count: qs.filter(q => q.exam_id === e.id).length,
                             opensAt: e.opens_at ? new Date(e.opens_at).getTime() : null }))
  };
});
