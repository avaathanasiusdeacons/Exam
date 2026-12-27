// قايمة الامتحانات المنشورة للطلبة
const { db, enc, handler, nameKey } = require('./_lib');

module.exports = handler(async ({ name }) => {
  const exams = await db('exams?status=eq.published&select=id,title,minutes,opens_at&order=position.asc,id.desc');
  if (!exams.length) return { exams: [], serverNow: Date.now() };
  const ids = exams.map(e => e.id).join(',');
  const key = name ? nameKey(name) : '';
  const [qs, back] = await Promise.all([
    db('questions?active=eq.true&select=exam_id&exam_id=in.(' + ids + ')'),
    // امتحانات المدرس رجّع فيها الطالب ده (بيدخلها لوحده أول ما يفتح الصفحة)
    key ? db('sessions?exam_id=in.(' + ids + ')&name_key=eq.' + enc(key) + '&reclaim=is.true&submitted_at=is.null&select=exam_id') : []
  ]);
  return {
    serverNow: Date.now(),
    exams: exams.map(e => ({ id: e.id, title: e.title, minutes: e.minutes, count: qs.filter(q => q.exam_id === e.id).length,
                             opensAt: e.opens_at ? new Date(e.opens_at).getTime() : null,
                             reopened: back.some(b => b.exam_id === e.id) }))
  };
});
